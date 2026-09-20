"use client";

import { useEffect, useState } from "react";
import { Siren, Mic, MicOff, Check, AlertCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { PlayerData, RoomData } from "./types";
import { sfx } from "./audio-fx";

interface VotingPhaseProps {
  room: RoomData;
  players: PlayerData[];
  userId: string;
  onCastVote: (targetId: string) => Promise<void>;
  micEnabled: boolean;
  isSpeaking: boolean;
  onToggleMic: () => void;
  onTimerExpired?: () => void;
}

export default function VotingPhase({
  room,
  players,
  userId,
  onCastVote,
  micEnabled,
  isSpeaking,
  onToggleMic,
  onTimerExpired,
}: VotingPhaseProps) {
  const [timeLeft, setTimeLeft] = useState(60);
  const votingTarget = room.votes?.[userId] ?? null;
  const hasVoted = Boolean(votingTarget);

  const currentUser = players.find((p) => p.id === userId);
  const isAlive = currentUser?.isAlive ?? false;
  const callerName = room.meetingCallerName || "Campus Guard";

  // Meeting timer
  useEffect(() => {
    sfx.playAlarm();
    if (!room.meetingEndTime) return;

    const interval = setInterval(() => {
      const remaining = Math.max(0, Math.ceil((room.meetingEndTime! - Date.now()) / 1000));
      setTimeLeft(remaining);
      if (remaining <= 0) {
        clearInterval(interval);
        onTimerExpired?.();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [room.meetingEndTime, onTimerExpired]);

  const handleVote = async (targetId: string) => {
    if (!isAlive || hasVoted) return;
    sfx.playVoteCast();
    await onCastVote(targetId);
  };

  // Count total votes cast
  const votesCastCount = Object.keys(room.votes || {}).length;
  const alivePlayersCount = players.filter((p) => p.isAlive).length;

  // SVG Circular Countdown Ring values
  const radius = 22;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.max(0, Math.min(1, timeLeft / 60));
  const strokeDashoffset = circumference * (1 - progress);

  const timerColor =
    timeLeft <= 10
      ? "#f43f5e" // rose-500
      : timeLeft <= 25
      ? "#f59e0b" // amber-500
      : "#06b6d4"; // cyan-500

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -15 }}
      className="w-full max-w-4xl mx-auto p-4 md:p-6"
    >
      {/* Header Alert */}
      <div className="relative rounded-2xl border border-rose-500/30 bg-rose-950/30 p-5 md:p-6 backdrop-blur-xl mb-6 shadow-[0_0_40px_rgba(244,63,94,0.15)] flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4 text-center md:text-left">
          <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-400 animate-pulse">
            <Siren className="h-7 w-7" />
          </div>
          <div>
            <span className="text-[11px] font-mono tracking-widest text-rose-400 font-bold uppercase">
              EMERGENCY ASSEMBLY // COUNCIL DELIBERATION
            </span>
            <h2 className="text-xl md:text-2xl font-black text-white tracking-wide">
              Called by <span className="text-rose-300">{callerName}</span>
            </h2>
            <p className="text-xs text-slate-300">
              Discuss who the Infiltrator is. Cast your vote before the timer expires!
            </p>
          </div>
        </div>

        {/* Timer & Mic Controls */}
        <div className="flex items-center gap-4">
          {/* Animated SVG Circular Timer */}
          <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-2xl bg-black/60 border border-white/10 shadow-inner">
            <div className="relative w-12 h-12 flex items-center justify-center">
              <svg className="w-12 h-12 -rotate-90 transform" viewBox="0 0 52 52">
                <circle
                  cx="26"
                  cy="26"
                  r={radius}
                  stroke="rgba(255,255,255,0.1)"
                  strokeWidth="4"
                  fill="transparent"
                />
                <circle
                  cx="26"
                  cy="26"
                  r={radius}
                  stroke={timerColor}
                  strokeWidth="4"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                  fill="transparent"
                  className="transition-all duration-1000 ease-linear"
                />
              </svg>
              <span
                className={`absolute text-xs font-mono font-black ${
                  timeLeft <= 10 ? "text-rose-400 animate-pulse" : "text-white"
                }`}
              >
                {timeLeft}s
              </span>
            </div>
            <div className="text-left font-mono">
              <div className="text-[9px] uppercase tracking-wider text-slate-400">Timer</div>
              <div className="text-[11px] font-bold text-slate-200">
                {timeLeft <= 10 ? "CRITICAL" : "REMAINING"}
              </div>
            </div>
          </div>

          <button
            onClick={onToggleMic}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition ${
              micEnabled
                ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/30 shadow-[0_0_15px_rgba(16,185,129,0.2)]"
                : "bg-slate-800 border-white/10 text-slate-400 hover:text-white"
            }`}
          >
            {micEnabled ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            {micEnabled ? "Mic On" : "Muted"}
          </button>
        </div>
      </div>

      {/* Voting Progress */}
      <div className="flex items-center justify-between text-xs text-slate-400 font-mono px-1 mb-3">
        <span>VOTES RECORDED: <strong className="text-white">{votesCastCount} / {alivePlayersCount}</strong></span>
        {!isAlive && (
          <span className="text-rose-400 flex items-center gap-1 font-semibold">
            <AlertCircle className="w-3.5 h-3.5" /> GHOST MODE (CANNOT VOTE)
          </span>
        )}
      </div>

      {/* Players Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 mb-6">
        {players.map((player) => {
          const isTarget = votingTarget === player.id;
          const playerVoted = Boolean(room.votes && room.votes[player.id]);
          const isSelf = player.id === userId;
          const playerSpeaking = isSelf ? isSpeaking : player.isSpeaking;

          return (
            <motion.div
              key={player.id}
              layout
              className={`relative rounded-xl border p-4 transition-all flex items-center justify-between ${
                !player.isAlive
                  ? "border-slate-800/60 bg-slate-900/20 opacity-50"
                  : isTarget
                  ? "border-rose-500 bg-rose-950/30 shadow-[0_0_20px_rgba(244,63,94,0.2)]"
                  : "border-white/10 bg-black/40 hover:border-white/20"
              }`}
            >
              <div className="flex items-center gap-3">
                {/* Avatar with speaking ring */}
                <div
                  className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-bold text-sm text-white transition-all ${
                    playerSpeaking
                      ? "ring-2 ring-emerald-400 shadow-[0_0_12px_#34d399] bg-emerald-950"
                      : "bg-gradient-to-tr from-purple-900 to-pink-900 border border-white/10"
                  }`}
                >
                  {player.name.slice(0, 2).toUpperCase()}
                  {player.mic && (
                    <span className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-black flex items-center justify-center">
                      <Mic className="w-2 h-2 text-black" />
                    </span>
                  )}
                </div>

                <div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-semibold text-white text-sm truncate max-w-[110px]">
                      {player.name}
                    </span>
                    {isSelf && <span className="text-[10px] text-pink-400 font-mono">(You)</span>}
                  </div>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span
                      className={`text-[10px] font-mono ${
                        player.isAlive ? "text-emerald-400" : "text-slate-500 line-through"
                      }`}
                    >
                      {player.isAlive ? "ALIVE" : "ELIMINATED"}
                    </span>
                    <AnimatePresence>
                      {playerVoted && (
                        <motion.span
                          initial={{ scale: 0.7, opacity: 0 }}
                          animate={{ scale: 1, opacity: 1 }}
                          exit={{ scale: 0.7, opacity: 0 }}
                          className="text-[9px] bg-slate-800 text-slate-300 px-1.5 py-0.5 rounded font-mono"
                        >
                          Voted
                        </motion.span>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>

              {/* Vote action button */}
              {isAlive && player.isAlive && !hasVoted && (
                <motion.button
                  whileHover={{ scale: 1.05 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={() => handleVote(player.id)}
                  className="px-3 py-1.5 rounded-lg text-xs font-bold border border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500 hover:text-white transition shadow-sm"
                >
                  Vote
                </motion.button>
              )}

              {isTarget && (
                <motion.div
                  initial={{ scale: 0.8, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  className="flex items-center gap-1 text-rose-400 font-bold text-xs font-mono"
                >
                  <Check className="w-4 h-4" /> Voted
                </motion.div>
              )}
            </motion.div>
          );
        })}
      </div>

      {/* Skip Vote Bar */}
      {isAlive && !hasVoted && (
        <div className="text-center">
          <motion.button
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => handleVote("SKIP")}
            className="px-6 py-2.5 rounded-xl border border-white/10 bg-slate-900/60 hover:bg-slate-800 text-slate-300 hover:text-white font-mono text-xs font-semibold tracking-wider uppercase transition"
          >
            Skip Vote
          </motion.button>
        </div>
      )}

      {hasVoted && (
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="text-center font-mono text-xs text-slate-400"
        >
          Your vote has been submitted. Waiting for other students to cast their votes...
        </motion.p>
      )}
    </motion.div>
  );
}
