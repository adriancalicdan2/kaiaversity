"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { collection, doc, onSnapshot, query, setDoc, where, deleteDoc } from "firebase/firestore";
import { getFirebaseFirestore } from "@/lib/firebase";
import { PlayerData, VoiceSignal } from "./types";

interface UseVoiceChatProps {
  roomCode: string;
  userId: string;
  players: PlayerData[];
  isAlive: boolean;
}

export function useVoiceChat({ roomCode, userId, players, isAlive }: UseVoiceChatProps) {
  const [micEnabled, setMicEnabled] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const localStream = useRef<MediaStream | null>(null);
  const audioContext = useRef<AudioContext | null>(null);
  const analyser = useRef<AnalyserNode | null>(null);
  const animationFrame = useRef<number | null>(null);

  const peers = useRef<Map<string, RTCPeerConnection>>(new Map());
  const queuedCandidates = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const remoteAudios = useRef<Map<string, HTMLAudioElement>>(new Map());

  // Detect local speaking activity via AnalyserNode
  const monitorVolume = useCallback((stream: MediaStream) => {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioContext.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const anal = ctx.createAnalyser();
      anal.fftSize = 256;
      source.connect(anal);
      analyser.current = anal;

      const buffer = new Uint8Array(anal.frequencyBinCount);

      const checkAudio = () => {
        if (!analyser.current) return;
        analyser.current.getByteFrequencyData(buffer);
        let sum = 0;
        for (let i = 0; i < buffer.length; i++) {
          sum += buffer[i];
        }
        const average = sum / buffer.length;
        setIsSpeaking(average > 25);
        animationFrame.current = requestAnimationFrame(checkAudio);
      };

      checkAudio();
    } catch {
      // ignore
    }
  }, []);

  const stopLocalStream = useCallback(() => {
    if (animationFrame.current) cancelAnimationFrame(animationFrame.current);
    if (audioContext.current) {
      void audioContext.current.close().catch(() => undefined);
      audioContext.current = null;
    }
    analyser.current = null;
    setIsSpeaking(false);

    if (localStream.current) {
      localStream.current.getTracks().forEach((track) => track.stop());
      localStream.current = null;
    }
  }, []);

  // Cleanup peer
  const closePeer = useCallback((peerId: string) => {
    const peer = peers.current.get(peerId);
    if (peer) {
      peer.close();
      peers.current.delete(peerId);
    }
    const audio = remoteAudios.current.get(peerId);
    if (audio) {
      audio.pause();
      audio.srcObject = null;
      remoteAudios.current.delete(peerId);
    }
  }, []);

  // Toggle Mic on/off
  const toggleMic = async () => {
    setVoiceError(null);
    if (micEnabled) {
      stopLocalStream();
      setMicEnabled(false);
      // Close all peers
      peers.current.forEach((_, peerId) => closePeer(peerId));
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        localStream.current = stream;
        monitorVolume(stream);
        setMicEnabled(true);
      } catch {
        setVoiceError("Microphone permission denied or device unavailable.");
      }
    }
  };

  // Firestore WebRTC signaling mesh
  useEffect(() => {
    if (!roomCode) return;
    const db = getFirebaseFirestore();

    const makePeer = (peerId: string) => {
      const existing = peers.current.get(peerId);
      if (existing) return existing;

      const peer = new RTCPeerConnection({
        iceServers: [
          { urls: "stun:stun.l.google.com:19302" },
          { urls: "stun:stun1.l.google.com:19302" },
        ],
      });
      peers.current.set(peerId, peer);

      // Add local audio track if enabled
      if (localStream.current) {
        localStream.current.getTracks().forEach((track) => peer.addTrack(track, localStream.current!));
      }

      peer.ontrack = ({ streams }) => {
        let audio = remoteAudios.current.get(peerId);
        if (!audio) {
          audio = new Audio();
          audio.autoplay = true;
          remoteAudios.current.set(peerId, audio);
        }
        audio.srcObject = streams[0];

        // Ghost rule: If the current player is alive and remote peer is dead, mute their voice to avoid spoilers
        const remotePlayer = players.find((p) => p.id === peerId);
        if (isAlive && remotePlayer && !remotePlayer.isAlive) {
          audio.muted = true;
        } else {
          audio.muted = false;
        }

        void audio.play().catch(() => undefined);
      };

      peer.onicecandidate = ({ candidate }) => {
        if (candidate) {
          const signalId = `${userId}_${peerId}_cand_${crypto.randomUUID().slice(0, 8)}`;
          void setDoc(doc(db, "undercover-rooms", roomCode, "voice-signals", signalId), {
            from: userId,
            to: peerId,
            type: "candidate",
            candidate: candidate.toJSON(),
            timestamp: Date.now(),
          });
        }
      };

      peer.onconnectionstatechange = () => {
        if (["failed", "closed", "disconnected"].includes(peer.connectionState)) {
          peers.current.delete(peerId);
        }
      };

      // Process queued candidates if any
      const queued = queuedCandidates.current.get(peerId) ?? [];
      queued.forEach((cand) => void peer.addIceCandidate(cand));
      queuedCandidates.current.delete(peerId);

      return peer;
    };

    // Listen for incoming voice signals addressed to current user
    const q = query(
      collection(db, "undercover-rooms", roomCode, "voice-signals"),
      where("to", "==", userId)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      snapshot.docChanges().forEach((change) => {
        if (change.type === "added") {
          const signal = change.doc.data() as VoiceSignal;
          if (signal.from === userId) return;

          void (async () => {
            try {
              if (signal.type === "offer" && signal.sdp) {
                const peer = makePeer(signal.from);
                await peer.setRemoteDescription(new RTCSessionDescription(signal.sdp));
                const answer = await peer.createAnswer();
                await peer.setLocalDescription(answer);

                const answerId = `${userId}_${signal.from}_ans`;
                await setDoc(doc(db, "undercover-rooms", roomCode, "voice-signals", answerId), {
                  from: userId,
                  to: signal.from,
                  type: "answer",
                  sdp: { type: answer.type, sdp: answer.sdp },
                  timestamp: Date.now(),
                });
              } else if (signal.type === "answer" && signal.sdp) {
                const peer = peers.current.get(signal.from);
                if (peer && peer.signalingState !== "stable") {
                  await peer.setRemoteDescription(new RTCSessionDescription(signal.sdp));
                }
              } else if (signal.candidate) {
                const peer = peers.current.get(signal.from);
                if (peer && peer.remoteDescription) {
                  await peer.addIceCandidate(new RTCIceCandidate(signal.candidate));
                } else {
                  const queue = queuedCandidates.current.get(signal.from) ?? [];
                  queuedCandidates.current.set(signal.from, [...queue, signal.candidate]);
                }
              }
              // Clean up received signal doc
              await deleteDoc(change.doc.ref);
            } catch {
              // ignore transient WebRTC signaling glitches
            }
          })();
        }
      });
    });

    // Close peers for players who turned off their mic or left
    players.forEach((p) => {
      if (p.id !== userId && !p.mic) {
        closePeer(p.id);
      }
    });

    // If local mic is on, initiate offers to other players who have mics on
    // Use alphabetical tie-breaker (userId < otherId) to avoid dual offers
    if (micEnabled) {
      players.forEach((p) => {
        if (p.id !== userId && p.mic && userId < p.id && !peers.current.has(p.id)) {
          const peer = makePeer(p.id);
          void (async () => {
            try {
              const offer = await peer.createOffer();
              await peer.setLocalDescription(offer);
              const offerId = `${userId}_${p.id}_off`;
              await setDoc(doc(db, "undercover-rooms", roomCode, "voice-signals", offerId), {
                from: userId,
                to: p.id,
                type: "offer",
                sdp: { type: offer.type, sdp: offer.sdp },
                timestamp: Date.now(),
              });
            } catch {
              // ignore
            }
          })();
        }
      });
    }

    return () => {
      unsubscribe();
    };
  }, [roomCode, userId, micEnabled, players, isAlive, closePeer]);

  // Adjust muting dynamically when players die / get ejected
  useEffect(() => {
    remoteAudios.current.forEach((audio, peerId) => {
      const remotePlayer = players.find((p) => p.id === peerId);
      if (isAlive && remotePlayer && !remotePlayer.isAlive) {
        audio.muted = true;
      } else {
        audio.muted = false;
      }
    });
  }, [players, isAlive]);

  // Cleanup on unmount
  useEffect(() => {
    const activePeers = peers.current;
    const activeAudios = remoteAudios.current;
    return () => {
      stopLocalStream();
      activePeers.forEach((peer) => peer.close());
      activePeers.clear();
      activeAudios.forEach((audio) => {
        audio.pause();
        audio.srcObject = null;
      });
      activeAudios.clear();
    };
  }, [stopLocalStream]);

  return {
    micEnabled,
    isSpeaking,
    voiceError,
    toggleMic,
  };
}
