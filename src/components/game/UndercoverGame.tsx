"use client";

import { useEffect, useState, useMemo, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  setDoc,
  updateDoc,
  writeBatch,
} from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import {
  getFirebaseAuth,
  getFirebaseFirestore,
  isFirebaseConfigured,
} from "@/lib/firebase";
import {
  Gamepad2,
  Users,
  Copy,
  Check,
  Mic,
  MicOff,
  CheckCircle2,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
  ShieldAlert,
  Flame,
  Siren,
} from "lucide-react";
import {
  CAMPUS_TASKS,
  PlayerData,
  Role,
  RoomData,
  TaskDefinition,
} from "./types";
import { sfx } from "./audio-fx";
import { useVoiceChat } from "./useVoiceChat";
import IdScanTask from "./tasks/IdScanTask";
import FrequencyTask from "./tasks/FrequencyTask";
import PowerGridTask from "./tasks/PowerGridTask";
import VotingPhase from "./VotingPhase";
import RoleRevealModal from "./RoleRevealModal";
import EjectionScreen from "./EjectionScreen";

function firestoreErrorMessage(error: unknown, fallback: string) {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "permission-denied"
  ) {
    return "Realtime game access was denied. Please sign out and sign in again, then make sure the Firestore rules in this project have been deployed.";
  }

  return fallback;
}

interface UndercoverGameProps {
  userName: string;
}

export default function UndercoverGame({ userName }: UndercoverGameProps) {
  const [code, setCode] = useState("");
  const [inputCode, setInputCode] = useState("");
  const [room, setRoom] = useState<RoomData | null>(null);
  const [players, setPlayers] = useState<PlayerData[]>([]);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeTask, setActiveTask] = useState<TaskDefinition | null>(null);
  const [dismissedReveal, setDismissedReveal] = useState(false);
  const [firebaseUserId, setFirebaseUserId] = useState<string | null | undefined>(undefined);

  const firebaseReady = isFirebaseConfigured();
  const firebaseAuthenticated = Boolean(firebaseUserId);
  const playerId = firebaseUserId ?? "";
  const self = useMemo(() => players.find((p) => p.id === playerId), [players, playerId]);
  const isHost = room?.hostId === playerId;
  const isAlive = self?.isAlive ?? true;

  // Firestore rules authorize Firebase Auth UIDs. The Auth.js account ID can be
  // different (for example, for seeded users), so all room/player IDs must use
  // the UID from the active Firebase client session.
  useEffect(() => {
    if (!firebaseReady) return;

    return onAuthStateChanged(getFirebaseAuth(), (firebaseUser) => {
      setFirebaseUserId(firebaseUser?.uid ?? null);
    });
  }, [firebaseReady]);

  // WebRTC P2P Voice Chat Hook
  const { micEnabled, isSpeaking, voiceError, toggleMic } = useVoiceChat({
    roomCode: firebaseAuthenticated ? code : "",
    userId: playerId,
    players,
    isAlive,
  });

  // Sync mic state to Firestore
  useEffect(() => {
    if (!code || !self || !firebaseAuthenticated) return;
    const db = getFirebaseFirestore();
    void updateDoc(doc(db, "undercover-rooms", code, "players", playerId), {
      mic: micEnabled,
      isSpeaking,
    });
  }, [code, self, playerId, firebaseAuthenticated, micEnabled, isSpeaking]);

  // Subscribe to Room and Players
  useEffect(() => {
    if (!code || !firebaseReady || !firebaseAuthenticated) return;
    const db = getFirebaseFirestore();

    const unsubRoom = onSnapshot(
      doc(db, "undercover-rooms", code),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as RoomData;
          setRoom(data);
        } else {
          setRoom(null);
        }
      },
      (snapshotError) => {
        console.error("Undercover room subscription failed:", snapshotError);
        setError(firestoreErrorMessage(snapshotError, "Unable to load this room."));
      }
    );

    const unsubPlayers = onSnapshot(
      collection(db, "undercover-rooms", code, "players"),
      (snap) => {
        const list: PlayerData[] = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<PlayerData, "id">),
        }));
        setPlayers(list);
      },
      (snapshotError) => {
        console.error("Undercover player subscription failed:", snapshotError);
        setError(firestoreErrorMessage(snapshotError, "Unable to load room players."));
      }
    );

    return () => {
      unsubRoom();
      unsubPlayers();
    };
  }, [code, firebaseReady, firebaseAuthenticated]);

  // Show role reveal when status is REVEAL and not yet dismissed
  const showRoleReveal = room?.status === "REVEAL" && !dismissedReveal;

  // Add current user to room
  const joinRoomPlayers = async (roomCode: string) => {
    const db = getFirebaseFirestore();
    await setDoc(
      doc(db, "undercover-rooms", roomCode, "players", playerId),
      {
        name: userName.slice(0, 30),
        mic: false,
        isAlive: true,
        completedTasks: [],
        emergencyMeetingsLeft: 1,
        joinedAt: Date.now(),
      },
      { merge: true }
    );
    setCode(roomCode);
    setError(null);
  };

  // Create Room
  const handleCreateRoom = async () => {
    if (!firebaseAuthenticated) return;
    setError(null);
    const roomCode = Math.random().toString(36).substring(2, 8).toUpperCase();
    try {
      const db = getFirebaseFirestore();
      await setDoc(doc(db, "undercover-rooms", roomCode), {
        hostId: playerId,
        status: "LOBBY",
        createdAt: Date.now(),
        votes: {},
        totalTasksDone: 0,
        totalTasksRequired: 0,
      });
      await joinRoomPlayers(roomCode);
    } catch (err) {
      console.error(err);
      setError(firestoreErrorMessage(err, "Failed to create room. Please try again."));
    }
  };

  // Join Room
  const handleJoinRoom = async () => {
    if (!firebaseAuthenticated) return;
    setError(null);
    const targetCode = inputCode.trim().toUpperCase();
    if (targetCode.length < 6) return;

    try {
      const db = getFirebaseFirestore();
      const roomSnap = await getDoc(doc(db, "undercover-rooms", targetCode));
      if (!roomSnap.exists()) {
        setError("Room not found. Check the 6-character room code.");
        return;
      }
      const data = roomSnap.data() as RoomData;
      if (data.status !== "LOBBY") {
        setError("This mission has already started.");
        return;
      }
      await joinRoomPlayers(targetCode);
    } catch (err) {
      console.error(err);
      setError(firestoreErrorMessage(err, "Unable to join room. Please check your network connection."));
    }
  };

  // Start Game (Host only)
  const handleStartGame = async () => {
    if (!room || !isHost || players.length < 2) return;
    const db = getFirebaseFirestore();

    // Assign roles: 1 Mafia for 2-5 players, 2 Mafia for 6+ players
    const shuffled = [...players].sort(() => Math.random() - 0.5);
    const mafiaCount = players.length >= 6 ? 2 : 1;

    const batch = writeBatch(db);
    let totalTasksRequired = 0;

    shuffled.forEach((p, idx) => {
      const role: Role = idx < mafiaCount ? "MAFIA" : "AGENT";
      const assignedTasks = CAMPUS_TASKS.map((t) => t.id);
      if (role === "AGENT") {
        totalTasksRequired += assignedTasks.length;
      }

      batch.update(doc(db, "undercover-rooms", code, "players", p.id), {
        role,
        isAlive: true,
        taskIds: assignedTasks,
        completedTasks: [],
        emergencyMeetingsLeft: 1,
      });
    });

    batch.update(doc(db, "undercover-rooms", code), {
      status: "REVEAL",
      totalTasksRequired,
      totalTasksDone: 0,
      votes: {},
      winner: null,
      winReason: null,
    });

    await batch.commit();
  };

  // Trigger Emergency Meeting
  const handleCallEmergency = async () => {
    if (!room || !self?.isAlive || (self.emergencyMeetingsLeft ?? 0) <= 0) return;
    const db = getFirebaseFirestore();

    const meetingEndTime = Date.now() + 60 * 1000; // 60s discussion/voting timer

    await updateDoc(doc(db, "undercover-rooms", code), {
      status: "MEETING",
      meetingCallerId: playerId,
      meetingCallerName: userName,
      meetingEndTime,
      votes: {},
    });

    await updateDoc(doc(db, "undercover-rooms", code, "players", playerId), {
      emergencyMeetingsLeft: (self.emergencyMeetingsLeft ?? 1) - 1,
    });
  };

  // Cast Vote
  const handleCastVote = async (targetId: string) => {
    if (!room || !code) return;
    const db = getFirebaseFirestore();

    const currentVotes = { ...(room.votes || {}), [playerId]: targetId };
    await updateDoc(doc(db, "undercover-rooms", code), {
      votes: currentVotes,
    });

    // If all alive players have voted, evaluate results immediately
    const alivePlayers = players.filter((p) => p.isAlive);
    const allAliveVoted = alivePlayers.every((p) => Boolean(currentVotes[p.id]));

    if (allAliveVoted) {
      await evaluateVotes(currentVotes);
    }
  };

  // Evaluate Votes and calculate Ejection
  const evaluateVotes = async (votes: Record<string, string>) => {
    if (!code) return;
    const db = getFirebaseFirestore();

    const tally: Record<string, number> = {};
    Object.values(votes).forEach((target) => {
      tally[target] = (tally[target] || 0) + 1;
    });

    let highestVoteCount = 0;
    let ejectedCandidate: string | null = null;
    let isTie = false;

    Object.entries(tally).forEach(([target, count]) => {
      if (target === "SKIP") return;
      if (count > highestVoteCount) {
        highestVoteCount = count;
        ejectedCandidate = target;
        isTie = false;
      } else if (count === highestVoteCount) {
        isTie = true;
      }
    });

    const candidatePlayer = ejectedCandidate && !isTie
      ? players.find((p) => p.id === ejectedCandidate)
      : null;

    if (candidatePlayer) {
      // Eject candidate
      await updateDoc(doc(db, "undercover-rooms", code, "players", candidatePlayer.id), {
        isAlive: false,
      });

      // Check win conditions
      const remainingPlayers = players.map((p) =>
        p.id === candidatePlayer.id ? { ...p, isAlive: false } : p
      );
      const aliveMafia = remainingPlayers.filter((p) => p.isAlive && p.role === "MAFIA");
      const aliveAgents = remainingPlayers.filter((p) => p.isAlive && p.role === "AGENT");

      if (aliveMafia.length === 0) {
        // AGENTS WIN: All Mafia eliminated
        await updateDoc(doc(db, "undercover-rooms", code), {
          status: "GAME_OVER",
          winner: "AGENTS",
          winReason: "All Campus Infiltrators were discovered and ejected!",
          ejectedPlayerName: candidatePlayer.name,
          ejectedPlayerRole: candidatePlayer.role,
        });
        sfx.playVictory();
        return;
      } else if (aliveMafia.length >= aliveAgents.length) {
        // MAFIA WINS: Parity achieved
        await updateDoc(doc(db, "undercover-rooms", code), {
          status: "GAME_OVER",
          winner: "MAFIA",
          winReason: "Infiltrators have overpowered the campus guard!",
          ejectedPlayerName: candidatePlayer.name,
          ejectedPlayerRole: candidatePlayer.role,
        });
        return;
      }

      await updateDoc(doc(db, "undercover-rooms", code), {
        status: "EJECTED",
        ejectedPlayerId: candidatePlayer.id,
        ejectedPlayerName: candidatePlayer.name,
        ejectedPlayerRole: candidatePlayer.role,
      });
    } else {
      // Skipped or Tie
      await updateDoc(doc(db, "undercover-rooms", code), {
        status: "EJECTED",
        ejectedPlayerId: null,
        ejectedPlayerName: null,
        ejectedPlayerRole: null,
      });
    }
  };

  // Complete a Task
  const handleTaskFinished = async (taskId: string) => {
    if (!code || !self) return;
    const db = getFirebaseFirestore();

    const updatedCompleted = [...(self.completedTasks || []), taskId];
    await updateDoc(doc(db, "undercover-rooms", code, "players", playerId), {
      completedTasks: updatedCompleted,
    });

    if (self.role === "AGENT") {
      const newTotalDone = (room?.totalTasksDone || 0) + 1;
      const targetRequired = room?.totalTasksRequired || 1;

      if (newTotalDone >= targetRequired) {
        // AGENTS WIN: All Tasks Finished!
        await updateDoc(doc(db, "undercover-rooms", code), {
          totalTasksDone: newTotalDone,
          status: "GAME_OVER",
          winner: "AGENTS",
          winReason: "All campus security and maintenance tasks completed!",
        });
        sfx.playVictory();
      } else {
        await updateDoc(doc(db, "undercover-rooms", code), {
          totalTasksDone: newTotalDone,
        });
      }
    }

    setActiveTask(null);
  };

  // Mafia Sabotage Trigger (with 60s cooldown)
  const SABOTAGE_COOLDOWN_MS = 60 * 1000;
  const sabotageOnCooldown = room?.lastSabotageAt
    ? Date.now() - room.lastSabotageAt < SABOTAGE_COOLDOWN_MS
    : false;
  const sabotageCooldownRemaining = room?.lastSabotageAt
    ? Math.max(0, Math.ceil((room.lastSabotageAt + SABOTAGE_COOLDOWN_MS - Date.now()) / 1000))
    : 0;

  const handleTriggerSabotage = async (type: "COMMUNICATIONS" | "POWER_OUTAGE") => {
    if (!code || self?.role !== "MAFIA" || sabotageOnCooldown) return;
    if (room?.sabotage?.active) return; // Can't stack sabotages
    const db = getFirebaseFirestore();
    const deadline = Date.now() + 45 * 1000; // 45 seconds

    sfx.playAlarm();
    await updateDoc(doc(db, "undercover-rooms", code), {
      sabotage: {
        active: true,
        type,
        deadline,
        resolvedBy: [],
      },
      lastSabotageAt: Date.now(),
    });
  };

  // Agent Sabotage Resolution
  const aliveAgentsCount = players.filter((p) => p.isAlive && p.role === "AGENT").length;
  const sabotageResolveThreshold = Math.min(2, Math.max(1, aliveAgentsCount));
  const handleResolveSabotage = async () => {
    if (!code || !room?.sabotage?.active || !isAlive) return;
    const db = getFirebaseFirestore();
    const currentResolvers = room.sabotage.resolvedBy || [];
    if (currentResolvers.includes(playerId)) return; // Already helped

    const updatedResolvers = [...currentResolvers, playerId];

    if (updatedResolvers.length >= sabotageResolveThreshold) {
      // Sabotage resolved!
      sfx.playSabotageResolve();
      await updateDoc(doc(db, "undercover-rooms", code), {
        sabotage: null,
      });
    } else {
      sfx.playTaskSuccess();
      await updateDoc(doc(db, "undercover-rooms", code), {
        sabotage: { ...room.sabotage, resolvedBy: updatedResolvers },
      });
    }
  };

  // Sabotage Expiry Checker — Mafia wins if deadline passes unresolved
  const sabotageCheckRef = useRef(false);
  useEffect(() => {
    if (!code || !room?.sabotage?.active || !isHost) return;
    sabotageCheckRef.current = false;

    const interval = setInterval(async () => {
      if (sabotageCheckRef.current) return;
      const now = Date.now();
      if (now >= room.sabotage!.deadline) {
        sabotageCheckRef.current = true;
        clearInterval(interval);
        const db = getFirebaseFirestore();
        await updateDoc(doc(db, "undercover-rooms", code), {
          status: "GAME_OVER",
          winner: "MAFIA",
          winReason: `Critical ${room.sabotage!.type === "COMMUNICATIONS" ? "communications" : "power"} sabotage was not resolved in time!`,
          sabotage: { ...room.sabotage!, active: false },
        });
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [code, room?.sabotage?.active, room?.sabotage?.deadline, isHost]);

  // Meeting Timer Auto-Evaluation — when 60s expires, host auto-evaluates
  const meetingAutoEvalRef = useRef(false);
  useEffect(() => {
    if (!code || !isHost || !room?.meetingEndTime) return;
    if (room.status !== "MEETING" && room.status !== "VOTING") return;
    meetingAutoEvalRef.current = false;

    const interval = setInterval(async () => {
      if (meetingAutoEvalRef.current) return;
      const now = Date.now();
      if (now >= room.meetingEndTime!) {
        meetingAutoEvalRef.current = true;
        clearInterval(interval);
        await evaluateVotes(room.votes || {});
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [code, isHost, room?.meetingEndTime, room?.status]);

  // Copy Room Code
  const copyCode = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Return to Lobby / Play Again
  const handleResetToLobby = async () => {
    if (!code || !isHost) return;
    const db = getFirebaseFirestore();
    const batch = writeBatch(db);

    players.forEach((p) => {
      batch.update(doc(db, "undercover-rooms", code, "players", p.id), {
        isAlive: true,
        completedTasks: [],
        taskIds: [],
        role: undefined,
        emergencyMeetingsLeft: 1,
      });
    });

    batch.update(doc(db, "undercover-rooms", code), {
      status: "LOBBY",
      votes: {},
      winner: null,
      winReason: null,
      ejectedPlayerName: null,
      ejectedPlayerRole: null,
      totalTasksDone: 0,
      totalTasksRequired: 0,
      sabotage: null,
      lastSabotageAt: null,
    });

    await batch.commit();
  };

  // Check if Firebase is not ready
  if (!firebaseReady) {
    return (
      <div className="max-w-xl mx-auto my-12 p-8 rounded-3xl border border-pink-500/20 bg-black/60 backdrop-blur-xl text-center">
        <ShieldAlert className="w-12 h-12 text-pink-400 mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-white mb-2">Firebase Configuration Needed</h2>
        <p className="text-sm text-slate-400">
          Please add your Firebase keys in <code className="text-pink-400">.env.local</code> to enable real-time multiplayer and P2P voice signaling.
        </p>
      </div>
    );
  }

  if (firebaseUserId === undefined) {
    return (
      <div className="max-w-xl mx-auto my-12 p-8 rounded-3xl border border-pink-500/20 bg-black/60 backdrop-blur-xl text-center">
        <ShieldAlert className="w-12 h-12 text-pink-400 mx-auto mb-4 animate-pulse" />
        <h2 className="text-2xl font-bold text-white mb-2">Connecting to Realtime Services</h2>
        <p className="text-sm text-slate-400">Checking your Firebase game session…</p>
      </div>
    );
  }

  if (!firebaseAuthenticated) {
    return (
      <div className="max-w-xl mx-auto my-12 p-8 rounded-3xl border border-pink-500/20 bg-black/60 backdrop-blur-xl text-center">
        <ShieldAlert className="w-12 h-12 text-pink-400 mx-auto mb-4" />
        <h2 className="text-2xl font-bold text-white mb-2">Realtime Sign-in Required</h2>
        <p className="text-sm text-slate-400 mb-6">
          Your KAIAVERSITY session is active, but this browser is not connected to Firebase yet. Sign in once more to reconnect multiplayer and voice chat.
        </p>
        <a
          href="/admissions"
          className="inline-flex items-center justify-center px-5 py-3 rounded-xl bg-gradient-to-r from-pink-500 to-violet-600 text-white font-bold text-sm hover:brightness-110 transition"
        >
          Open Sign In
        </a>
      </div>
    );
  }

  // SCREEN 1: ROOM SELECTION (Create / Join)
  if (!code) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8 md:py-12 animate-in fade-in duration-300">
        <div className="text-center max-w-2xl mx-auto mb-10">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-pink-500/30 bg-pink-500/10 text-pink-400 text-xs font-mono font-semibold uppercase tracking-wider mb-4 shadow-[0_0_20px_rgba(244,63,94,0.2)]">
            <Gamepad2 className="w-4 h-4" /> P2P Multiplayer & Voice Mission
          </div>
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-white mb-3">
            UNDERCOVER: <span className="gradient-text">KAIA CAMPUS</span>
          </h1>
          <p className="text-sm md:text-base text-slate-400 leading-relaxed">
            An Among Us-style social deduction game for 2–8 ZAIAs. Complete university tasks, open your mic to debate, and catch the campus infiltrator!
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl mx-auto">
          {/* Host Card */}
          <div className="rounded-3xl border border-white/10 bg-[#0c0c16]/80 backdrop-blur-xl p-6 md:p-8 flex flex-col justify-between shadow-xl hover:border-pink-500/30 transition">
            <div>
              <div className="w-12 h-12 rounded-2xl bg-pink-500/10 border border-pink-500/20 text-pink-400 flex items-center justify-center mb-4">
                <Sparkles className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">Host Mission</h3>
              <p className="text-xs text-slate-400 leading-relaxed mb-6">
                Create a new private lobby and invite your fellow ZAIAs using a 6-character room code.
              </p>
            </div>
            <button
              onClick={handleCreateRoom}
              className="w-full btn-glow flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-sm tracking-wide"
            >
              <Play className="w-4 h-4 fill-white" /> Create New Room
            </button>
          </div>

          {/* Join Card */}
          <div className="rounded-3xl border border-white/10 bg-[#0c0c16]/80 backdrop-blur-xl p-6 md:p-8 flex flex-col justify-between shadow-xl hover:border-cyan-500/30 transition">
            <div>
              <div className="w-12 h-12 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan-400 flex items-center justify-center mb-4">
                <Users className="w-6 h-6" />
              </div>
              <h3 className="text-xl font-bold text-white mb-2">Join Mission</h3>
              <p className="text-xs text-slate-400 leading-relaxed mb-4">
                Enter the 6-character code shared by your room host to enter the mission lobby.
              </p>
              <input
                type="text"
                maxLength={6}
                value={inputCode}
                onChange={(e) => setInputCode(e.target.value.toUpperCase())}
                placeholder="ENTER CODE (e.g. ABC123)"
                className="w-full px-4 py-3 rounded-xl bg-black/60 border border-white/10 text-white font-mono text-center tracking-widest uppercase placeholder:text-slate-600 focus:outline-none focus:border-cyan-400 mb-4"
              />
            </div>
            <button
              disabled={inputCode.trim().length < 6}
              onClick={handleJoinRoom}
              className="w-full py-3 rounded-xl font-bold text-sm tracking-wide bg-gradient-to-r from-cyan-500 to-blue-600 text-black disabled:opacity-40 disabled:cursor-not-allowed hover:brightness-110 transition shadow-lg"
            >
              Join Room
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-6 max-w-md mx-auto p-4 rounded-xl border border-rose-500/30 bg-rose-950/40 text-rose-300 text-xs font-mono text-center">
            {error}
          </div>
        )}
      </div>
    );
  }

  // SCREEN 2: GAME OVER / VICTORY
  if (room?.status === "GAME_OVER") {
    const isWinner =
      (room.winner === "AGENTS" && self?.role === "AGENT") ||
      (room.winner === "MAFIA" && self?.role === "MAFIA");

    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 220, damping: 20 }}
        className="max-w-2xl mx-auto my-10 p-8 rounded-3xl border border-white/10 bg-black/80 backdrop-blur-2xl text-center shadow-2xl"
      >
        <motion.div
          initial={{ scale: 0, rotate: -20 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ delay: 0.15, type: "spring", stiffness: 260 }}
          className="mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-tr from-purple-900/60 to-pink-900/60 border border-white/20 shadow-[0_0_40px_rgba(236,72,153,0.3)]"
        >
          <Trophy className="h-12 w-12 text-amber-400" />
        </motion.div>

        <span className="text-xs font-mono uppercase tracking-widest text-slate-400">
          MISSION COMPLETED // FINAL VERDICT
        </span>

        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className={`text-4xl md:text-5xl font-black uppercase tracking-wide mt-2 mb-3 ${
            room.winner === "AGENTS" ? "text-cyan-300" : "text-rose-400"
          }`}
        >
          {room.winner === "AGENTS" ? "CAMPUS AGENTS VICTORIOUS!" : "MAFIA INFILTRATORS WON!"}
        </motion.h1>

        <p className="text-sm md:text-base text-slate-300 max-w-md mx-auto mb-6">
          {room.winReason}
        </p>

        <div className="inline-block px-5 py-2.5 rounded-2xl bg-white/5 border border-white/10 text-xs font-mono text-slate-300 mb-8">
          {isWinner ? (
            <span className="text-emerald-400 font-bold">★ VICTORY BONUS +150 ZAIA CAMPUS POINTS</span>
          ) : (
            <span className="text-slate-400">PARTICIPATION REWARD +50 ZAIA CAMPUS POINTS</span>
          )}
        </div>

        {/* Players role recap */}
        <div className="rounded-2xl border border-white/10 bg-white/5 p-4 mb-8 text-left">
          <h4 className="text-xs font-mono uppercase text-slate-400 mb-3 tracking-wider">
            Identity Reveal
          </h4>
          <div className="grid grid-cols-2 gap-2">
            {players.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between p-2 rounded-lg bg-black/40 text-xs"
              >
                <span className="text-white font-medium truncate">{p.name}</span>
                <span
                  className={`font-mono text-[10px] px-2 py-0.5 rounded font-bold ${
                    p.role === "MAFIA"
                      ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                      : "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
                  }`}
                >
                  {p.role}
                </span>
              </div>
            ))}
          </div>
        </div>

        {isHost ? (
          <button
            onClick={handleResetToLobby}
            className="btn-glow py-3 px-8 rounded-xl font-bold text-sm tracking-wider uppercase inline-flex items-center gap-2"
          >
            <RotateCcw className="w-4 h-4" /> Play Again
          </button>
        ) : (
          <p className="text-xs font-mono text-slate-400">
            Waiting for the host to start a new mission...
          </p>
        )}
      </motion.div>
    );
  }

  // SCREEN 3: ROLE REVEAL MODAL
  if (showRoleReveal && self?.role) {
    return (
      <RoleRevealModal
        role={self.role}
        onDismiss={async () => {
          setDismissedReveal(true);
          if (isHost && room?.status === "REVEAL") {
            const db = getFirebaseFirestore();
            await updateDoc(doc(db, "undercover-rooms", code), {
              status: "PLAYING",
            });
          }
        }}
      />
    );
  }

  // SCREEN 4: EMERGENCY MEETING & VOTING
  if (room?.status === "MEETING" || room?.status === "VOTING") {
    return (
      <VotingPhase
        room={room}
        players={players}
        userId={playerId}
        onCastVote={handleCastVote}
        micEnabled={micEnabled}
        isSpeaking={isSpeaking}
        onToggleMic={toggleMic}
        onTimerExpired={() => {
          if (isHost && (room?.status === "MEETING" || room?.status === "VOTING")) {
            void evaluateVotes(room.votes || {});
          }
        }}
      />
    );
  }

  // SCREEN 5: EJECTION RESULTS
  if (room?.status === "EJECTED") {
    const aliveMafia = players.filter((p) => p.isAlive && p.role === "MAFIA").length;

    return (
      <EjectionScreen
        ejectedPlayerName={room.ejectedPlayerName}
        ejectedPlayerRole={room.ejectedPlayerRole}
        mafiaRemainingCount={aliveMafia}
        onDismiss={async () => {
          if (isHost) {
            const db = getFirebaseFirestore();
            await updateDoc(doc(db, "undercover-rooms", code), {
              status: "PLAYING",
              votes: {},
              ejectedPlayerName: null,
              ejectedPlayerRole: null,
            });
          }
        }}
      />
    );
  }

  // Calculations for Playing / Lobby
  const completedTaskSet = new Set(self?.completedTasks || []);
  const taskProgressPercent = room?.totalTasksRequired
    ? Math.min(100, Math.round(((room.totalTasksDone || 0) / room.totalTasksRequired) * 100))
    : 0;

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 md:py-8 animate-in fade-in duration-300">
      {/* Top Bar: Room Code, Task Progress & Voice Mic Toggle */}
      <div className="rounded-2xl border border-white/10 bg-[#0a0a12]/90 backdrop-blur-xl p-4 md:p-6 mb-6 shadow-xl flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Room Code */}
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-purple-500/10 border border-purple-500/20 text-purple-400">
            <Gamepad2 className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[10px] font-mono tracking-wider text-slate-400 uppercase">
              ROOM CODE
            </span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-2xl font-black tracking-widest text-white">
                {code}
              </span>
              <button
                onClick={copyCode}
                className="p-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-slate-300 transition"
                title="Copy Code"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>

        {/* Global Task Progress Bar (During PLAYING phase) */}
        {room?.status === "PLAYING" && (
          <div className="w-full md:w-80">
            <div className="flex justify-between items-center text-xs font-mono mb-1.5">
              <span className="text-slate-400">CAMPUS TASKS OVERALL</span>
              <span className="text-emerald-400 font-bold">{taskProgressPercent}%</span>
            </div>
            <div className="h-3 w-full rounded-full bg-slate-800/80 border border-white/5 overflow-hidden p-0.5">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-400 to-cyan-400 transition-all duration-500 shadow-[0_0_12px_#34d399]"
                style={{ width: `${taskProgressPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* Mic Control */}
        <div className="flex items-center gap-3">
          <button
            onClick={toggleMic}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition ${
              micEnabled
                ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/30 shadow-[0_0_15px_rgba(16,185,129,0.2)]"
                : "bg-slate-800 border-white/10 text-slate-400 hover:text-white"
            }`}
          >
            {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            <span>{micEnabled ? "Open Mic (Active)" : "Microphone Muted"}</span>
          </button>
        </div>
      </div>

      {voiceError && (
        <div className="mb-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-mono">
          {voiceError}
        </div>
      )}

      {/* Main Grid: Game Console (Left) + Player Voice Roster (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LEFT 2 COLS: Console or Tasks */}
        <div className="lg:col-span-2 space-y-6">
          {room?.status === "LOBBY" ? (
            <div className="rounded-3xl border border-white/10 bg-[#0c0c16]/90 backdrop-blur-xl p-6 md:p-8 shadow-xl text-center">
              <div className="w-16 h-16 rounded-2xl bg-pink-500/10 border border-pink-500/20 text-pink-400 flex items-center justify-center mx-auto mb-4">
                <Users className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">Pre-Mission Assembly Lobby</h2>
              <p className="text-sm text-slate-400 max-w-md mx-auto mb-6">
                Share room code <strong className="text-pink-400 font-mono">{code}</strong> with other ZAIAs. Need at least 2 players to initiate mission.
              </p>

              <div className="flex items-center justify-center gap-2 text-xs font-mono text-slate-400 mb-8">
                <span>PLAYERS ASSEMBLED:</span>
                <span className="px-2.5 py-1 rounded-full bg-white/10 text-white font-bold">
                  {players.length} / 8
                </span>
              </div>

              {isHost ? (
                <button
                  disabled={players.length < 2}
                  onClick={handleStartGame}
                  className="btn-glow py-3.5 px-8 rounded-xl font-bold text-sm tracking-wider uppercase inline-flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Play className="w-4 h-4 fill-white" /> Start Mission
                </button>
              ) : (
                <p className="text-xs font-mono text-slate-500 animate-pulse">
                  Waiting for room host to start mission...
                </p>
              )}
            </div>
          ) : (
            <>
              {/* Secret Role Badge */}
              <div
                className={`rounded-2xl border p-5 flex items-center justify-between shadow-lg ${
                  self?.role === "MAFIA"
                    ? "border-rose-500/40 bg-rose-950/25 text-rose-300 shadow-[0_0_30px_rgba(244,63,94,0.15)]"
                    : "border-cyan-500/40 bg-cyan-950/25 text-cyan-300 shadow-[0_0_30px_rgba(6,182,212,0.15)]"
                }`}
              >
                <div>
                  <span className="text-[10px] font-mono uppercase tracking-widest text-slate-400">
                    YOUR SECRET ROLE
                  </span>
                  <h3 className="text-xl font-black tracking-wide text-white">
                    {self?.role === "MAFIA" ? "🔪 INFILTRATOR (MAFIA)" : "🛡️ ZAIA AGENT (STUDENT)"}
                  </h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    {self?.role === "MAFIA"
                      ? "Disrupt campus operations, sabotage, and blend in with agents."
                      : "Complete all campus tasks and identify any suspicious behavior."}
                  </p>
                </div>

                {/* Emergency Button */}
                {isAlive && (
                  <button
                    disabled={(self?.emergencyMeetingsLeft ?? 0) <= 0}
                    onClick={handleCallEmergency}
                    className="flex flex-col items-center justify-center h-16 w-16 rounded-2xl bg-rose-600 hover:bg-rose-500 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed text-white shadow-[0_0_20px_rgba(244,63,94,0.4)] transition"
                    title="Call Emergency Meeting"
                  >
                    <Siren className="w-6 h-6 animate-bounce" />
                    <span className="text-[8px] font-mono font-bold mt-1 uppercase">EMERGENCY</span>
                  </button>
                )}
              </div>

              {/* Active Sabotage Alert Banner */}
              <AnimatePresence>
                {room?.sabotage?.active && (
                  <motion.div
                    initial={{ opacity: 0, scaleY: 0.8 }}
                    animate={{ opacity: 1, scaleY: 1 }}
                    exit={{ opacity: 0, scaleY: 0.8 }}
                    className="rounded-2xl border-2 border-rose-500/60 bg-rose-950/40 p-5 shadow-[0_0_40px_rgba(244,63,94,0.25)]"
                  >
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <Siren className="w-5 h-5 text-rose-400 animate-bounce" />
                        <h4 className="text-sm font-bold text-rose-300 uppercase tracking-wider">
                          🚨 SABOTAGE ACTIVE — {room.sabotage.type === "COMMUNICATIONS" ? "COMMS JAMMED" : "POWER OUTAGE"}
                        </h4>
                      </div>
                      <SabotageCountdown deadline={room.sabotage.deadline} />
                    </div>
                    <p className="text-xs text-rose-200/80 mb-3">
                      {self?.role === "AGENT"
                        ? `Agents must resolve this sabotage! ${sabotageResolveThreshold - (room.sabotage.resolvedBy?.length || 0)} more agent(s) needed.`
                        : "Sabotage is active. If agents fail to resolve it in time, you win!"}
                    </p>
                    {self?.role === "AGENT" && isAlive && !room.sabotage.resolvedBy?.includes(playerId) && (
                      <button
                        onClick={handleResolveSabotage}
                        className="w-full py-2.5 rounded-xl font-bold text-sm bg-emerald-500/20 hover:bg-emerald-500 hover:text-black border border-emerald-500/40 text-emerald-300 transition shadow-lg flex items-center justify-center gap-2"
                      >
                        🔧 Fix Sabotage ({room.sabotage.resolvedBy?.length || 0}/{sabotageResolveThreshold} resolving)
                      </button>
                    )}
                    {room.sabotage.resolvedBy?.includes(playerId) && self?.role === "AGENT" && (
                      <p className="text-xs text-emerald-400 font-mono font-bold text-center">
                        ✓ You are helping resolve — waiting for more agents...
                      </p>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Mafia Sabotage Panel */}
              {self?.role === "MAFIA" && isAlive && (
                <div className="rounded-2xl border border-rose-500/30 bg-rose-950/20 p-5">
                  <div className="flex items-center gap-2 mb-3">
                    <Flame className="w-4 h-4 text-rose-400" />
                    <h4 className="text-xs font-mono uppercase font-bold text-rose-300 tracking-wider">
                      Mafia Sabotage Controls
                    </h4>
                  </div>
                  {sabotageOnCooldown && (
                    <p className="text-xs text-amber-400 font-mono mb-3">
                      ⏳ Cooldown: {sabotageCooldownRemaining}s remaining
                    </p>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    <button
                      onClick={() => handleTriggerSabotage("COMMUNICATIONS")}
                      disabled={sabotageOnCooldown || room?.sabotage?.active}
                      className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-200 text-xs font-bold text-left transition disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      📡 Jam Radio Communications
                    </button>
                    <button
                      onClick={() => handleTriggerSabotage("POWER_OUTAGE")}
                      disabled={sabotageOnCooldown || room?.sabotage?.active}
                      className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 hover:bg-rose-500/20 text-rose-200 text-xs font-bold text-left transition disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      ⚡ Trigger Campus Blackout
                    </button>
                  </div>
                </div>
              )}

              {/* Tasks List */}
              <div className="rounded-2xl border border-white/10 bg-[#0c0c16]/80 p-5 md:p-6 shadow-xl">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="font-bold text-white text-base">Your Assigned Tasks</h3>
                  <span className="text-xs font-mono text-slate-400">
                    {self?.completedTasks?.length || 0} / {CAMPUS_TASKS.length} Done
                  </span>
                </div>

                <div className="space-y-3">
                  {CAMPUS_TASKS.map((taskDef) => {
                    const isDone = completedTaskSet.has(taskDef.id);

                    return (
                      <div
                        key={taskDef.id}
                        className={`p-4 rounded-xl border transition flex items-center justify-between ${
                          isDone
                            ? "border-emerald-500/30 bg-emerald-950/20 text-emerald-300"
                            : "border-white/10 bg-black/40 hover:border-pink-500/40 hover:bg-white/5"
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm text-white">{taskDef.name}</span>
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/5 text-slate-400">
                              {taskDef.location}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 mt-1">{taskDef.description}</p>
                        </div>

                        {isDone ? (
                          <div className="flex items-center gap-1 text-emerald-400 font-mono text-xs font-bold">
                            <CheckCircle2 className="w-5 h-5" /> COMPLETED
                          </div>
                        ) : (
                          <button
                            onClick={() => setActiveTask(taskDef)}
                            className="px-4 py-2 rounded-xl text-xs font-bold bg-pink-500/20 hover:bg-pink-500 hover:text-white border border-pink-500/40 text-pink-300 transition"
                          >
                            Open Task
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>

        {/* RIGHT COL: Player Voice Roster & Mic Indicator */}
        <div className="rounded-3xl border border-white/10 bg-[#0c0c16]/90 backdrop-blur-xl p-5 shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-4">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-pink-400" />
                <h3 className="font-bold text-white text-sm">Campus Mesh Voice</h3>
              </div>
              <span className="text-xs font-mono text-slate-400">{players.length} Connected</span>
            </div>

            <p className="text-xs text-slate-400 mb-4 leading-relaxed">
              When microphone is open, audio flows peer-to-peer directly between players.
            </p>

            {/* Players List */}
            <div className="space-y-2.5">
              {players.map((p) => {
                const isSelf = p.id === playerId;
                const speaking = isSelf ? isSpeaking : p.isSpeaking;

                return (
                  <div
                    key={p.id}
                    className={`p-3 rounded-xl border flex items-center justify-between transition ${
                      !p.isAlive
                        ? "border-slate-800/40 bg-slate-950/30 opacity-40"
                        : speaking
                        ? "border-emerald-500/40 bg-emerald-950/20"
                        : "border-white/5 bg-black/40"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      {/* Avatar */}
                      <div
                        className={`relative h-9 w-9 rounded-xl font-bold text-xs text-white flex items-center justify-center transition-all ${
                          speaking
                            ? "ring-2 ring-emerald-400 shadow-[0_0_12px_#34d399] bg-emerald-900"
                            : "bg-gradient-to-tr from-purple-900 to-pink-900 border border-white/10"
                        }`}
                      >
                        {p.name.slice(0, 2).toUpperCase()}
                      </div>

                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-xs text-white truncate max-w-[120px]">
                            {p.name}
                          </span>
                          {isSelf && (
                            <span className="text-[9px] font-mono text-pink-400">(You)</span>
                          )}
                        </div>
                        <span
                          className={`text-[9px] font-mono ${
                            p.isAlive ? "text-emerald-400" : "text-slate-500 line-through"
                          }`}
                        >
                          {p.isAlive ? "Active" : "Eliminated"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {p.mic ? (
                        <div className="p-1 rounded bg-emerald-500/10 text-emerald-400" title="Mic On">
                          <Mic className="w-3.5 h-3.5" />
                        </div>
                      ) : (
                        <div className="p-1 rounded bg-slate-800 text-slate-500" title="Muted">
                          <MicOff className="w-3.5 h-3.5" />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-white/10 mt-6 text-center">
            <span className="text-[10px] font-mono text-slate-500">
              WebRTC P2P Audio Mesh // STUN: Google
            </span>
          </div>
        </div>
      </div>

      {/* Task Modals */}
      {activeTask?.type === "id_scan" && (
        <IdScanTask
          userName={userName}
          onComplete={() => handleTaskFinished(activeTask.id)}
          onClose={() => setActiveTask(null)}
        />
      )}

      {activeTask?.type === "frequency" && (
        <FrequencyTask
          onComplete={() => handleTaskFinished(activeTask.id)}
          onClose={() => setActiveTask(null)}
        />
      )}

      {activeTask?.type === "power_grid" && (
        <PowerGridTask
          onComplete={() => handleTaskFinished(activeTask.id)}
          onClose={() => setActiveTask(null)}
        />
      )}

      {/* Sabotage Visual Overlays */}
      <AnimatePresence>
        {room?.sabotage?.active && room.sabotage.type === "POWER_OUTAGE" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: [0.3, 0.7, 0.4, 0.8, 0.35, 0.65] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 1.8, repeat: Infinity, ease: "easeInOut" }}
            className="fixed inset-0 z-40 bg-black/80 pointer-events-none backdrop-brightness-50"
          />
        )}
        {room?.sabotage?.active && room.sabotage.type === "COMMUNICATIONS" && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: [0.05, 0.15, 0.08, 0.2, 0.05] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.8, repeat: Infinity, ease: "easeInOut" }}
            className="fixed inset-0 z-40 pointer-events-none bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-amber-500/10 via-rose-500/10 to-transparent"
          />
        )}
      </AnimatePresence>
    </div>
  );
}

// Sabotage Countdown Timer sub-component
function SabotageCountdown({ deadline }: { deadline: number }) {
  const [secondsLeft, setSecondsLeft] = useState(() =>
    Math.max(0, Math.ceil((deadline - Date.now()) / 1000))
  );

  useEffect(() => {
    const interval = setInterval(() => {
      setSecondsLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    }, 500);
    return () => clearInterval(interval);
  }, [deadline]);

  return (
    <div className="px-3 py-1.5 rounded-lg bg-black/50 border border-rose-500/40 font-mono text-sm font-bold text-rose-400">
      {secondsLeft}s
    </div>
  );
}
