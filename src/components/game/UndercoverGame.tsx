"use client";

import { useEffect, useEffectEvent, useState, useMemo, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  collection,
  deleteField,
  doc,
  getDoc,
  onSnapshot,
  runTransaction,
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
import { castMeetingVote, finishMeeting, isMeeting } from "./meeting";
import { useCountdown } from "./useCountdown";
import { useVoiceChat } from "./useVoiceChat";
import IdScanTask from "./tasks/IdScanTask";
import FrequencyTask from "./tasks/FrequencyTask";
import PowerGridTask from "./tasks/PowerGridTask";
import VotingPhase from "./VotingPhase";
import RoleRevealModal from "./RoleRevealModal";
import EjectionScreen from "./EjectionScreen";
import Game3D from "./game3d/Game3D";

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
  const [viewMode, setViewMode] = useState<"3D" | "2D">("3D");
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

  const selfId = self?.id;

  // Sync mic state to Firestore
  useEffect(() => {
    if (!code || !selfId) return;
    const db = getFirebaseFirestore();
    void updateDoc(doc(db, "undercover-rooms", code, "players", selfId), {
      mic: micEnabled,
      isSpeaking,
    });
  }, [code, selfId, micEnabled, isSpeaking]);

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
          if (data.status === "LOBBY") {
            setDismissedReveal(false);
            setActiveTask(null);
          }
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

      // Spread players symmetrically around the Central Hall meeting table (radius 3.5m)
      const angle = (idx * 2 * Math.PI) / Math.max(1, shuffled.length);
      const spawnX = Math.round(Math.cos(angle) * 3.5 * 100) / 100;
      const spawnZ = Math.round(Math.sin(angle) * 3.5 * 100) / 100;
      const facingRot = angle + Math.PI;

      batch.update(doc(db, "undercover-rooms", code, "players", p.id), {
        role,
        isAlive: true,
        taskIds: assignedTasks,
        completedTasks: [],
        emergencyMeetingsLeft: 1,
        x: spawnX,
        z: spawnZ,
        rotationY: facingRot,
        currentRoom: "Central Hall",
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
      reportedBodyId: null,
      reportedBodyName: null,
      meetingEndTime,
      votes: {},
    });

    await updateDoc(doc(db, "undercover-rooms", code, "players", playerId), {
      emergencyMeetingsLeft: (self.emergencyMeetingsLeft ?? 1) - 1,
    });
  };

  const handleCastVote = async (targetId: string) => {
    if (!code || !room || !self?.isAlive || !isMeeting(room.status)) return;
    const roomRef = doc(getFirebaseFirestore(), "undercover-rooms", code);
    await castMeetingVote(roomRef, room.meetingEndTime, playerId, targetId);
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

  // Open task from 3D station interaction
  const handleOpenTask = useCallback((taskId: string) => {
    const taskDef = CAMPUS_TASKS.find((t) => t.id === taskId);
    if (taskDef) {
      setActiveTask(taskDef);
    }
  }, []);

  // Report a discovered body — triggers an emergency meeting (Phase 4)
  const handleReportBody = useCallback(
    async (bodyPlayerId: string, bodyPlayerName: string) => {
      if (!room || !code || !self?.isAlive) return;
      const db = getFirebaseFirestore();

      const meetingEndTime = Date.now() + 60 * 1000; // 60s discussion/voting timer

      await updateDoc(doc(db, "undercover-rooms", code), {
        status: "MEETING",
        meetingCallerId: playerId,
        meetingCallerName: userName,
        meetingEndTime,
        votes: {},
        reportedBodyId: bodyPlayerId,
        reportedBodyName: bodyPlayerName,
      });
    },
    [room, code, self?.isAlive, playerId, userName]
  );

  // Global ESC key listener to close active task modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && activeTask) {
        setActiveTask(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [activeTask]);

  // Mafia Sabotage Trigger (with 60s cooldown)
  const cooldownDeadline = self?.role === "MAFIA" && room?.lastSabotageAt
    ? room.lastSabotageAt + 60_000
    : undefined;
  const sabotageCooldownRemaining = useCountdown(cooldownDeadline);
  const sabotageOnCooldown = sabotageCooldownRemaining > 0;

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
  const sabotageDeadline = room?.sabotage?.active ? room.sabotage.deadline : undefined;
  const gameOver = room?.status === "GAME_OVER";
  useEffect(() => {
    if (!code || !isHost || !sabotageDeadline || gameOver) return;
    const roomRef = doc(getFirebaseFirestore(), "undercover-rooms", code);
    let cancelled = false;
    const delay = Math.max(0, sabotageDeadline - Date.now());
    let timer = window.setTimeout(expireSabotage, delay);
    async function expireSabotage() {
      try {
        await runTransaction(roomRef.firestore, async (tx) => {
          const current = (await tx.get(roomRef)).data() as RoomData | undefined;
          const sabotage = current?.sabotage;
          if (!sabotage?.active || sabotage.deadline !== sabotageDeadline || current?.status === "GAME_OVER") return;
          const system = sabotage.type === "COMMUNICATIONS" ? "communications" : "power";
          tx.update(roomRef, {
            status: "GAME_OVER",
            winner: "MAFIA",
            winReason: `Critical ${system} sabotage was not resolved in time!`,
            "sabotage.active": false,
          });
        });
      } catch (error) {
        console.error("Unable to finish sabotage:", error);
        if (!cancelled) timer = window.setTimeout(expireSabotage, 2000);
      }
    }
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [code, isHost, sabotageDeadline, gameOver]);

  const meetingActive = isMeeting(room?.status);
  const meetingEndTime = room?.meetingEndTime;
  const hasLivingPlayers = players.some((player) => player.isAlive);
  const allVoted = hasLivingPlayers && players.every((player) => !player.isAlive || room?.votes?.[player.id]);
  const closeMeeting = useEffectEvent(async () => {
    const roomRef = doc(getFirebaseFirestore(), "undercover-rooms", code);
    const winner = await finishMeeting(roomRef, meetingEndTime, players);
    if (winner === "AGENTS") sfx.playVictory();
  });

  useEffect(() => {
    if (!isHost || !meetingActive || !hasLivingPlayers || (!allVoted && !meetingEndTime)) return;
    const delay = allVoted ? 0 : Math.max(0, meetingEndTime! - Date.now());
    let cancelled = false;
    let timer = window.setTimeout(attemptClose, delay);
    async function attemptClose() {
      try {
        await closeMeeting();
      } catch (error) {
        console.error("Unable to finish meeting:", error);
        if (!cancelled) timer = window.setTimeout(attemptClose, 2000);
      }
    }
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [code, isHost, meetingActive, meetingEndTime, hasLivingPlayers, allVoted]);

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
        role: deleteField(),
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
      meetingCallerId: null,
      meetingCallerName: null,
      reportedBodyId: null,
      reportedBodyName: null,
    });

    await batch.commit();
  };

  // 3D Multiplayer Position Synchronization (Phase 2)
  const lastSyncedPos = useRef<{ x: number; z: number; rot: number; room: string } | null>(null);
  const handlePositionChange = useCallback(
    async (x: number, z: number, rotationY: number, roomName: string) => {
      if (!code || !playerId || !firebaseReady || !firebaseAuthenticated) return;

      const roundedX = Number(x.toFixed(2));
      const roundedZ = Number(z.toFixed(2));
      const roundedRot = Number(rotationY.toFixed(2));

      // Skip redundant writes if position and room haven't meaningfully changed
      if (
        lastSyncedPos.current &&
        Math.abs(lastSyncedPos.current.x - roundedX) < 0.05 &&
        Math.abs(lastSyncedPos.current.z - roundedZ) < 0.05 &&
        Math.abs(lastSyncedPos.current.rot - roundedRot) < 0.05 &&
        lastSyncedPos.current.room === roomName
      ) {
        return;
      }

      lastSyncedPos.current = { x: roundedX, z: roundedZ, rot: roundedRot, room: roomName };

      try {
        const db = getFirebaseFirestore();
        await updateDoc(doc(db, "undercover-rooms", code, "players", playerId), {
          x: roundedX,
          z: roundedZ,
          rotationY: roundedRot,
          currentRoom: roomName,
        });
      } catch (err) {
        // Silently catch transient network / permission drops to prevent interrupting 60fps loop
        console.debug("3D position sync:", err);
      }
    },
    [code, playerId, firebaseReady, firebaseAuthenticated]
  );

  // Check if Firebase is not ready
  if (!firebaseReady) {
    return (
      <div className="max-w-xl mx-auto my-12 p-8 rounded-3xl border-2 border-pink-500/40 bg-gradient-to-b from-[#24133b]/90 via-[#18102e]/90 to-[#0e0c21]/95 backdrop-blur-xl text-center shadow-[0_0_40px_rgba(236,72,153,0.2)]">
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
      <div className="max-w-xl mx-auto my-12 p-8 rounded-3xl border-2 border-pink-500/40 bg-gradient-to-b from-[#24133b]/90 via-[#18102e]/90 to-[#0e0c21]/95 backdrop-blur-xl text-center shadow-[0_0_40px_rgba(236,72,153,0.2)]">
        <ShieldAlert className="w-12 h-12 text-pink-400 mx-auto mb-4 animate-pulse" />
        <h2 className="text-2xl font-bold text-white mb-2">Connecting to Realtime Services</h2>
        <p className="text-sm text-slate-400">Checking your Firebase game session…</p>
      </div>
    );
  }

  if (!firebaseAuthenticated) {
    return (
      <div className="max-w-xl mx-auto my-12 p-8 rounded-3xl border-2 border-pink-500/40 bg-gradient-to-b from-[#24133b]/90 via-[#18102e]/90 to-[#0e0c21]/95 backdrop-blur-xl text-center shadow-[0_0_40px_rgba(236,72,153,0.2)]">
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
      <div className="relative max-w-4xl mx-auto px-4 py-8 md:py-12 animate-in fade-in duration-300">
        {/* Colorful Ambient Glow Orbs */}
        <div className="absolute top-10 left-1/4 w-96 h-96 rounded-full bg-pink-500/15 blur-3xl pointer-events-none -z-10 animate-pulse" style={{ animationDuration: "6s" }} />
        <div className="absolute bottom-10 right-1/4 w-96 h-96 rounded-full bg-cyan-500/15 blur-3xl pointer-events-none -z-10 animate-pulse" style={{ animationDuration: "8s" }} />

        <div className="text-center max-w-2xl mx-auto mb-10">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full border border-pink-400/40 bg-gradient-to-r from-pink-500/20 via-purple-500/20 to-cyan-500/20 text-pink-300 text-xs font-mono font-semibold uppercase tracking-wider mb-4 shadow-[0_0_25px_rgba(244,63,94,0.3)]">
            <Gamepad2 className="w-4 h-4 text-cyan-300" /> P2P Multiplayer & Voice Mission
          </div>
          <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-white mb-3">
            UNDERCOVER: <span className="bg-gradient-to-r from-pink-400 via-purple-300 to-cyan-400 bg-clip-text text-transparent drop-shadow-[0_0_25px_rgba(236,72,153,0.4)]">KAIA CAMPUS</span>
          </h1>
          <p className="text-sm md:text-base text-slate-300 leading-relaxed">
            An Among Us-style social deduction game for 2–8 ZAIAs. Complete university tasks, open your mic to debate, and catch the campus infiltrator!
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-2xl mx-auto">
          {/* Host Card */}
          <div className="rounded-3xl border-2 border-pink-500/40 bg-gradient-to-b from-[#24133b]/90 via-[#18102e]/90 to-[#0e0c21]/95 backdrop-blur-xl p-6 md:p-8 flex flex-col justify-between shadow-[0_0_40px_rgba(236,72,153,0.2)] hover:border-pink-400 hover:shadow-[0_0_50px_rgba(236,72,153,0.35)] transition-all">
            <div>
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-pink-500/30 to-purple-600/30 border border-pink-400/50 text-pink-300 flex items-center justify-center mb-5 shadow-[0_0_20px_rgba(236,72,153,0.3)]">
                <Sparkles className="w-7 h-7 text-pink-300" />
              </div>
              <h3 className="text-2xl font-bold text-white mb-2">Host Mission</h3>
              <p className="text-xs text-slate-300 leading-relaxed mb-6">
                Create a new private lobby and invite your fellow ZAIAs using a 6-character room code.
              </p>
            </div>
            <button
              onClick={handleCreateRoom}
              className="w-full btn-glow flex items-center justify-center gap-2 py-3.5 rounded-xl font-bold text-sm tracking-wide shadow-[0_0_25px_rgba(236,72,153,0.4)] hover:brightness-110 active:scale-[0.98] transition"
            >
              <Play className="w-4 h-4 fill-white" /> Create New Room
            </button>
          </div>

          {/* Join Card */}
          <div className="rounded-3xl border-2 border-cyan-500/40 bg-gradient-to-b from-[#0e2647]/90 via-[#0c1c38]/90 to-[#071124]/95 backdrop-blur-xl p-6 md:p-8 flex flex-col justify-between shadow-[0_0_40px_rgba(6,182,212,0.2)] hover:border-cyan-400 hover:shadow-[0_0_50px_rgba(6,182,212,0.35)] transition-all">
            <div>
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-cyan-500/30 to-blue-600/30 border border-cyan-400/50 text-cyan-300 flex items-center justify-center mb-5 shadow-[0_0_20px_rgba(6,182,212,0.3)]">
                <Users className="w-7 h-7 text-cyan-300" />
              </div>
              <h3 className="text-2xl font-bold text-white mb-2">Join Mission</h3>
              <p className="text-xs text-slate-300 leading-relaxed mb-4">
                Enter the 6-character code shared by your room host to enter the mission lobby.
              </p>
              <input
                type="text"
                maxLength={6}
                value={inputCode}
                onChange={(e) => setInputCode(e.target.value.toUpperCase())}
                placeholder="ENTER CODE (e.g. ABC123)"
                className="w-full px-4 py-3.5 rounded-xl bg-[#0a1733]/90 border border-cyan-500/40 text-cyan-100 font-mono text-center tracking-widest uppercase placeholder:text-cyan-600/60 focus:outline-none focus:border-cyan-300 focus:shadow-[0_0_20px_rgba(6,182,212,0.3)] mb-4"
              />
            </div>
            <button
              disabled={inputCode.trim().length < 6}
              onClick={handleJoinRoom}
              className="w-full py-3.5 rounded-xl font-bold text-sm tracking-wide bg-gradient-to-r from-cyan-400 via-teal-400 to-blue-500 text-slate-950 disabled:opacity-40 disabled:cursor-not-allowed hover:brightness-110 active:scale-[0.98] transition shadow-[0_0_25px_rgba(6,182,212,0.4)]"
            >
              Join Room
            </button>
          </div>
        </div>

        {error && (
          <div className="mt-6 max-w-md mx-auto p-4 rounded-xl border border-rose-500/40 bg-gradient-to-r from-rose-950/60 to-red-950/60 text-rose-200 text-xs font-mono text-center shadow-[0_0_25px_rgba(244,63,94,0.25)]">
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
        className="relative max-w-2xl mx-auto my-10 p-8 rounded-3xl border-2 border-purple-500/50 bg-gradient-to-b from-[#1e1545]/95 via-[#141038]/95 to-[#0b0920]/95 backdrop-blur-2xl text-center shadow-[0_0_60px_rgba(168,85,247,0.3)]"
      >
        {/* Ambient glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-96 h-96 rounded-full bg-purple-500/10 blur-3xl pointer-events-none -z-10" />

        <motion.div
          initial={{ scale: 0, rotate: -20 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ delay: 0.15, type: "spring", stiffness: 260 }}
          className="mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-tr from-amber-500/30 via-purple-500/30 to-pink-500/30 border-2 border-amber-400/50 shadow-[0_0_45px_rgba(245,158,11,0.35)]"
        >
          <Trophy className="h-12 w-12 text-amber-300 drop-shadow-[0_0_15px_rgba(245,158,11,0.6)]" />
        </motion.div>

        <span className="text-xs font-mono uppercase tracking-widest text-cyan-300 drop-shadow-[0_0_8px_rgba(6,182,212,0.4)]">
          MISSION COMPLETED // FINAL VERDICT
        </span>

        <motion.h1
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className={`text-4xl md:text-5xl font-black uppercase tracking-wide mt-2 mb-3 ${
            room.winner === "AGENTS"
              ? "text-cyan-300 drop-shadow-[0_0_25px_rgba(6,182,212,0.5)]"
              : "text-rose-400 drop-shadow-[0_0_25px_rgba(244,63,94,0.5)]"
          }`}
        >
          {room.winner === "AGENTS" ? "CAMPUS AGENTS VICTORIOUS!" : "MAFIA INFILTRATORS WON!"}
        </motion.h1>

        <p className="text-sm md:text-base text-slate-200 max-w-md mx-auto mb-6">
          {room.winReason}
        </p>

        <div className="inline-block px-5 py-2.5 rounded-2xl bg-gradient-to-r from-amber-500/15 to-emerald-500/15 border border-amber-400/30 text-xs font-mono text-slate-200 mb-8 shadow-[0_0_20px_rgba(245,158,11,0.15)]">
          {isWinner ? (
            <span className="text-amber-300 font-bold drop-shadow-[0_0_10px_rgba(245,158,11,0.5)]">★ VICTORY BONUS +150 ZAIA CAMPUS POINTS</span>
          ) : (
            <span className="text-slate-300">PARTICIPATION REWARD +50 ZAIA CAMPUS POINTS</span>
          )}
        </div>

        {/* Players role recap */}
        <div className="rounded-2xl border border-purple-500/30 bg-gradient-to-b from-purple-500/10 to-transparent p-4 mb-8 text-left">
          <h4 className="text-xs font-mono uppercase text-purple-200 mb-3 tracking-wider font-bold">
            Identity Reveal
          </h4>
          <div className="grid grid-cols-2 gap-2">
            {players.map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between p-2.5 rounded-xl bg-gradient-to-r from-[#151238]/80 to-[#0e0b22]/80 border border-purple-500/15 text-xs"
              >
                <span className="text-white font-medium truncate">{p.name}</span>
                <span
                  className={`font-mono text-[10px] px-2 py-0.5 rounded-md font-bold ${
                    p.role === "MAFIA"
                      ? "bg-rose-500/25 text-rose-200 border border-rose-400/50 shadow-[0_0_10px_rgba(244,63,94,0.2)]"
                      : "bg-cyan-500/25 text-cyan-200 border border-cyan-400/50 shadow-[0_0_10px_rgba(6,182,212,0.2)]"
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
            className="btn-glow py-3.5 px-8 rounded-xl font-bold text-sm tracking-wider uppercase inline-flex items-center gap-2 shadow-[0_0_30px_rgba(236,72,153,0.4)] hover:brightness-110 active:scale-[0.98] transition"
          >
            <RotateCcw className="w-4 h-4" /> Play Again
          </button>
        ) : (
          <p className="text-xs font-mono text-cyan-300 animate-pulse">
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
              reportedBodyId: null,
              reportedBodyName: null,
              meetingCallerId: null,
              meetingCallerName: null,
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
    <div className="relative max-w-6xl mx-auto px-4 py-6 md:py-8 animate-in fade-in duration-300">
      {/* Background Ambient Cyber Glows */}
      <div className="absolute top-20 -left-10 w-96 h-96 rounded-full bg-cyan-500/10 blur-3xl pointer-events-none -z-10" />
      <div className="absolute top-40 -right-10 w-96 h-96 rounded-full bg-purple-500/15 blur-3xl pointer-events-none -z-10" />

      {/* Top Bar: Room Code, Task Progress & Voice Mic Toggle */}
      <div className="rounded-3xl border-2 border-cyan-500/30 bg-gradient-to-r from-[#141d40]/90 via-[#101735]/90 to-[#1f133d]/90 backdrop-blur-xl p-4 md:p-6 mb-6 shadow-[0_0_35px_rgba(6,182,212,0.18)] flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Room Code */}
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-gradient-to-br from-purple-500/30 to-pink-500/30 border border-purple-400/50 text-purple-200 shadow-[0_0_20px_rgba(168,85,247,0.3)]">
            <Gamepad2 className="w-5 h-5 text-purple-300" />
          </div>
          <div>
            <span className="text-[10px] font-mono tracking-widest text-cyan-300 font-bold uppercase drop-shadow-[0_0_6px_rgba(6,182,212,0.4)]">
              ROOM CODE
            </span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-2xl font-black tracking-widest text-white drop-shadow-[0_0_10px_rgba(255,255,255,0.4)]">
                {code}
              </span>
              <button
                onClick={copyCode}
                className="p-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 transition shadow-[0_0_10px_rgba(6,182,212,0.2)]"
                title="Copy Code"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>

        {/* Global Task Progress Bar (During PLAYING phase) */}
        {room?.status === "PLAYING" && (
          <div className="w-full md:w-80">
            <div className="flex justify-between items-center text-xs font-mono mb-1.5">
              <span className="text-cyan-300 font-semibold tracking-wider">CAMPUS TASKS OVERALL</span>
              <span className="text-emerald-300 font-bold drop-shadow-[0_0_8px_#34d399]">{taskProgressPercent}%</span>
            </div>
            <div className="h-3.5 w-full rounded-full bg-[#0a1429] border border-cyan-500/30 overflow-hidden p-0.5 shadow-inner">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-teal-400 to-cyan-400 transition-all duration-500 shadow-[0_0_15px_#34d399]"
                style={{ width: `${taskProgressPercent}%` }}
              />
            </div>
          </div>
        )}

        {/* View Mode Toggle (During PLAYING phase) */}
        {room?.status === "PLAYING" && (
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#091126]/90 border border-cyan-500/40 text-xs font-mono shadow-[0_0_15px_rgba(6,182,212,0.15)]">
            <button
              onClick={() => setViewMode("3D")}
              className={`px-3 py-1.5 rounded-lg font-bold transition ${
                viewMode === "3D"
                  ? "bg-gradient-to-r from-pink-500 via-purple-600 to-indigo-600 text-white shadow-[0_0_15px_rgba(236,72,153,0.4)]"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              🌐 3D Campus
            </button>
            <button
              onClick={() => setViewMode("2D")}
              className={`px-3 py-1.5 rounded-lg font-bold transition ${
                viewMode === "2D"
                  ? "bg-gradient-to-r from-pink-500 via-purple-600 to-indigo-600 text-white shadow-[0_0_15px_rgba(236,72,153,0.4)]"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              📋 2D Console
            </button>
          </div>
        )}

        {/* Mic Control */}
        <div className="flex items-center gap-3">
          <button
            onClick={toggleMic}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition ${
              micEnabled
                ? "bg-emerald-500/20 border-emerald-400/60 text-emerald-300 hover:bg-emerald-500/30 shadow-[0_0_20px_rgba(16,185,129,0.3)]"
                : "bg-[#101730] border-cyan-500/30 text-slate-300 hover:text-white hover:border-cyan-400/50"
            }`}
          >
            {micEnabled ? <Mic className="w-4 h-4 text-emerald-300 animate-pulse" /> : <MicOff className="w-4 h-4 text-slate-400" />}
            <span>{micEnabled ? "Open Mic (Active)" : "Microphone Muted"}</span>
          </button>
        </div>
      </div>

      {voiceError && (
        <div className="mb-4 p-3 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs font-mono shadow-[0_0_20px_rgba(245,158,11,0.2)]">
          {voiceError}
        </div>
      )}

      {/* Main Grid: Game Console (Left) + Player Voice Roster (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* LEFT 2 COLS: Console or Tasks */}
        <div className="lg:col-span-2 space-y-6">
          {room?.status === "LOBBY" ? (
            <div className="rounded-3xl border-2 border-purple-500/40 bg-gradient-to-b from-[#1d1747]/90 via-[#131438]/90 to-[#0b0c24]/95 backdrop-blur-xl p-6 md:p-8 shadow-[0_0_45px_rgba(168,85,247,0.25)] text-center">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-pink-500/30 to-purple-600/30 border border-pink-400/50 text-pink-300 flex items-center justify-center mx-auto mb-4 shadow-[0_0_25px_rgba(236,72,153,0.35)]">
                <Users className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">Pre-Mission Assembly Lobby</h2>
              <p className="text-sm text-slate-300 max-w-md mx-auto mb-6">
                Share room code <strong className="text-pink-300 font-mono font-bold bg-pink-500/20 px-2 py-0.5 rounded border border-pink-400/30">{code}</strong> with other ZAIAs. Need at least 2 players to initiate mission.
              </p>

              <div className="flex items-center justify-center gap-2 text-xs font-mono text-slate-300 mb-8">
                <span>PLAYERS ASSEMBLED:</span>
                <span className="px-3 py-1 rounded-full bg-gradient-to-r from-purple-500/25 to-pink-500/25 border border-purple-400/40 text-purple-200 font-bold shadow-[0_0_15px_rgba(168,85,247,0.25)]">
                  {players.length} / 8
                </span>
              </div>

              {isHost ? (
                <button
                  disabled={players.length < 2}
                  onClick={handleStartGame}
                  className="btn-glow py-3.5 px-8 rounded-xl font-bold text-sm tracking-wider uppercase inline-flex items-center gap-2 disabled:opacity-40 disabled:cursor-not-allowed shadow-[0_0_30px_rgba(236,72,153,0.4)] hover:brightness-110 active:scale-[0.98] transition"
                >
                  <Play className="w-4 h-4 fill-white" /> Start Mission
                </button>
              ) : (
                <p className="text-xs font-mono text-cyan-300 animate-pulse">
                  Waiting for room host to start mission...
                </p>
              )}
            </div>
          ) : (
            <>
              {/* 3D KAIA Campus Viewport (Phases 1, 2 & 3) */}
              {viewMode === "3D" && (
              <Game3D
                  playerName={userName}
                  currentUserId={playerId}
                  players={players}
                  playerColor={self?.role === "MAFIA" ? "#f43f5e" : "#06b6d4"}
                  isAlive={isAlive}
                  isSpeaking={isSpeaking}
                  frozen={false}
                  sabotageActive={Boolean(room?.sabotage?.active)}
                  sabotageType={room?.sabotage?.type}
                  completedTasks={self?.completedTasks || []}
                  emergencyMeetingsLeft={self?.emergencyMeetingsLeft ?? 1}
                  onPositionChange={handlePositionChange}
                  onOpenTask={handleOpenTask}
                  onCallEmergency={handleCallEmergency}
                  onResolveSabotage={handleResolveSabotage}
                  onReportBody={handleReportBody}
                />
              )}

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
              <div className="rounded-3xl border-2 border-cyan-500/30 bg-gradient-to-b from-[#121c3d]/90 via-[#0d1633]/90 to-[#080e24]/95 p-5 md:p-6 shadow-[0_0_35px_rgba(6,182,212,0.15)]">
                <div className="flex justify-between items-center mb-4">
                  <h3 className="font-bold text-white text-base tracking-wide flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-cyan-400" />
                    Your Assigned Tasks
                  </h3>
                  <span className="text-xs font-mono px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 font-bold shadow-[0_0_10px_rgba(6,182,212,0.2)]">
                    {self?.completedTasks?.length || 0} / {CAMPUS_TASKS.length} Done
                  </span>
                </div>

                <div className="space-y-3">
                  {CAMPUS_TASKS.map((taskDef) => {
                    const isDone = completedTaskSet.has(taskDef.id);

                    return (
                      <div
                        key={taskDef.id}
                        className={`p-4 rounded-2xl border transition-all flex items-center justify-between ${
                          isDone
                            ? "border-emerald-400/50 bg-gradient-to-r from-emerald-950/40 via-teal-950/30 to-emerald-950/40 text-emerald-200 shadow-[0_0_20px_rgba(16,185,129,0.15)]"
                            : "border-cyan-500/25 bg-gradient-to-r from-[#111f42]/70 to-[#0b1530]/80 hover:border-cyan-400/50 hover:bg-[#162752]/70 shadow-[0_0_15px_rgba(6,182,212,0.08)]"
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-sm text-white">{taskDef.name}</span>
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-cyan-500/20 border border-cyan-400/30 text-cyan-200 font-bold">
                              {taskDef.location}
                            </span>
                          </div>
                          <p className="text-xs text-slate-300 mt-1">{taskDef.description}</p>
                        </div>

                        {isDone ? (
                          <div className="flex items-center gap-1.5 text-emerald-300 font-mono text-xs font-bold bg-emerald-500/20 border border-emerald-400/30 px-3 py-1 rounded-xl shadow-[0_0_15px_rgba(16,185,129,0.2)]">
                            <CheckCircle2 className="w-4 h-4 text-emerald-300" /> COMPLETED
                          </div>
                        ) : (
                          <button
                            onClick={() => setActiveTask(taskDef)}
                            className="px-4 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-pink-500 to-purple-600 hover:brightness-110 text-white transition shadow-[0_0_15px_rgba(236,72,153,0.3)]"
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
        <div className="rounded-3xl border-2 border-purple-500/35 bg-gradient-to-b from-[#1c143d]/90 via-[#140e2e]/90 to-[#0a071c]/95 backdrop-blur-xl p-5 shadow-[0_0_35px_rgba(168,85,247,0.2)] flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between border-b border-purple-500/20 pb-4 mb-4">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-pink-400" />
                <h3 className="font-bold text-white text-sm tracking-wide">Campus Mesh Voice</h3>
              </div>
              <span className="text-xs font-mono px-2.5 py-0.5 rounded-full bg-purple-500/20 border border-purple-400/30 text-purple-200 font-bold">
                {players.length} Connected
              </span>
            </div>

            <p className="text-xs text-slate-300 mb-4 leading-relaxed">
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
                    className={`p-3 rounded-2xl border flex items-center justify-between transition-all ${
                      !p.isAlive
                        ? "border-slate-800/40 bg-slate-950/40 opacity-40"
                        : speaking
                        ? "border-emerald-400/60 bg-gradient-to-r from-emerald-950/40 to-teal-950/30 shadow-[0_0_20px_rgba(16,185,129,0.25)]"
                        : "border-purple-500/20 bg-gradient-to-r from-[#171638]/70 to-[#0f1026]/70 hover:border-purple-400/40"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      {/* Avatar */}
                      <div
                        className={`relative h-9 w-9 rounded-xl font-bold text-xs text-white flex items-center justify-center transition-all ${
                          speaking
                            ? "ring-2 ring-emerald-400 shadow-[0_0_15px_#34d399] bg-emerald-900"
                            : "bg-gradient-to-tr from-purple-600 to-pink-500 border border-white/20 shadow-md"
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
                            <span className="text-[9px] font-mono text-pink-300 font-bold">(You)</span>
                          )}
                        </div>
                        <span
                          className={`text-[9px] font-mono font-semibold ${
                            p.isAlive ? "text-emerald-400" : "text-slate-500 line-through"
                          }`}
                        >
                          {p.isAlive ? "Active" : "Eliminated"}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {p.mic ? (
                        <div className="p-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.3)]" title="Mic On">
                          <Mic className="w-3.5 h-3.5" />
                        </div>
                      ) : (
                        <div className="p-1.5 rounded-lg bg-slate-800/80 border border-white/5 text-slate-500" title="Muted">
                          <MicOff className="w-3.5 h-3.5" />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-4 border-t border-purple-500/20 mt-6 text-center">
            <span className="text-[10px] font-mono text-purple-300/70">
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
  const secondsLeft = useCountdown(deadline);

  return (
    <div className="px-3 py-1.5 rounded-lg bg-black/50 border border-rose-500/40 font-mono text-sm font-bold text-rose-400">
      {secondsLeft}s
    </div>
  );
}
