"use client";

import { useEffect, useState } from "react";
import { Siren, Mic, MicOff, Check, AlertCircle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { PlayerData, RoomData } from "./types";
import { sfx } from "./audio-fx";
import { useCountdown } from "./useCountdown";

interface VotingPhaseProps {
  room: RoomData;
  players: PlayerData[];
  userId: string;
  onCastVote: (targetId: string) => Promise<void>;
  micEnabled: boolean;
  isSpeaking: boolean;
  onToggleMic: () => void;
}

export default function VotingPhase({
  room,
  players,
  userId,
  onCastVote,
  micEnabled,
  isSpeaking,
  onToggleMic,
}: VotingPhaseProps) {
  const remaining = useCountdown(room.meetingEndTime);
  const timeLeft = room.meetingEndTime ? remaining : 60;
  const [submitting, setSubmitting] = useState(false);
  const [voteError, setVoteError] = useState(false);
  const votingTarget = room.votes?.[userId] ?? null;
  const hasVoted = Boolean(votingTarget);

  const currentUser = players.find((p) => p.id === userId);
  const isAlive = currentUser?.isAlive ?? false;
  const callerName = room.meetingCallerName || "Campus Guard";

  useEffect(() => {
    sfx.playAlarm();
  }, [room.meetingEndTime]);

  const handleVote = async (targetId: string) => {
    if (!isAlive || hasVoted || submitting || timeLeft === 0) return;
    setSubmitting(true);
    setVoteError(false);
    try {
      await onCastVote(targetId);
      sfx.playVoteCast();
    } catch {
      setVoteError(true);
    } finally {
      setSubmitting(false);
    }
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
      <div className="relative rounded-3xl border-2 border-rose-500/50 bg-gradient-to-r from-rose-950/80 via-[#260e2b]/85 to-rose-950/80 p-5 md:p-6 backdrop-blur-xl mb-6 shadow-[0_0_50px_rgba(244,63,94,0.28)] flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4 text-center md:text-left">
          <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500/30 to-pink-600/30 border border-rose-400/50 text-rose-300 animate-pulse shadow-[0_0_20px_rgba(244,63,94,0.4)]">
            <Siren className="h-7 w-7 text-rose-300" />
          </div>
          <div>
            <span className="text-[11px] font-mono tracking-widest text-rose-300 font-bold uppercase drop-shadow-[0_0_8px_rgba(244,63,94,0.5)]">
              {room.reportedBodyName
                ? "BODY DISCOVERED // EMERGENCY ASSEMBLY"
                : "EMERGENCY ASSEMBLY // COUNCIL DELIBERATION"}
            </span>
            <h2 className="text-xl md:text-2xl font-black text-white tracking-wide">
              {room.reportedBodyName ? (
                <>
                  <span className="text-rose-300">{callerName}</span>{" "}
                  reported <span className="text-rose-300">{room.reportedBodyName}</span>&apos;s body
                </>
              ) : (
                <>
                  Called by <span className="text-rose-300">{callerName}</span>
                </>
              )}
            </h2>
            <p className="text-xs text-slate-300">
              {room.reportedBodyName
                ? "A body has been discovered! Discuss who the Infiltrator is and cast your vote."
                : "Discuss who the Infiltrator is. Cast your vote before the timer expires!"}
            </p>
          </div>
        </div>

        {/* Timer & Mic Controls */}
        <div className="flex items-center gap-4">
          {/* Animated SVG Circular Timer */}
          <div className="flex items-center gap-2.5 px-3.5 py-1.5 rounded-2xl bg-[#0c1833]/90 border border-cyan-500/40 shadow-[0_0_20px_rgba(6,182,212,0.25)]">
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
              <div className="text-[9px] uppercase tracking-wider text-cyan-300">Timer</div>
              <div className="text-[11px] font-bold text-slate-200">
                {timeLeft <= 10 ? "CRITICAL" : "REMAINING"}
              </div>
            </div>
          </div>

          <button
            onClick={onToggleMic}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold border transition ${
              micEnabled
                ? "bg-emerald-500/20 border-emerald-400/60 text-emerald-300 hover:bg-emerald-500/30 shadow-[0_0_20px_rgba(16,185,129,0.3)]"
                : "bg-[#101730] border-cyan-500/30 text-slate-300 hover:text-white"
            }`}
          >
            {micEnabled ? <Mic className="w-4 h-4 text-emerald-300 animate-pulse" /> : <MicOff className="w-4 h-4" />}
            {micEnabled ? "Mic On" : "Muted"}
          </button>
        </div>
      </div>

      {/* Voting Progress */}
      <div className="flex items-center justify-between text-xs text-slate-300 font-mono px-1 mb-3">
        <span>VOTES RECORDED: <strong className="text-cyan-300 font-bold">{votesCastCount} / {alivePlayersCount}</strong></span>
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
              className={`relative rounded-2xl border p-4 transition-all flex items-center justify-between ${
                !player.isAlive
                  ? "border-slate-800/40 bg-[#070b17]/60 opacity-40"
                  : isTarget
                  ? "border-2 border-rose-500 bg-gradient-to-br from-rose-950/60 to-purple-950/50 shadow-[0_0_30px_rgba(244,63,94,0.35)]"
                  : "border-cyan-500/25 bg-gradient-to-br from-[#121c3d]/85 via-[#0e1633]/85 to-[#080d24]/90 hover:border-cyan-400/50 shadow-[0_0_15px_rgba(6,182,212,0.08)]"
              }`}
            >
              <div className="flex items-center gap-3">
                {/* Avatar with speaking ring */}
                <div
                  className={`relative flex h-11 w-11 shrink-0 items-center justify-center rounded-xl font-bold text-sm text-white transition-all ${
                    playerSpeaking
                      ? "ring-2 ring-emerald-400 shadow-[0_0_15px_#34d399] bg-emerald-950"
                      : "bg-gradient-to-tr from-purple-600 via-pink-600 to-indigo-600 border border-white/20 shadow-md"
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
                  disabled={submitting || timeLeft === 0}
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
            disabled={submitting || timeLeft === 0}
            className="px-6 py-2.5 rounded-xl border border-white/10 bg-slate-900/60 hover:bg-slate-800 text-slate-300 hover:text-white font-mono text-xs font-semibold tracking-wider uppercase transition"
          >
            Skip Vote
          </motion.button>
        </div>
      )}

      {voteError && <p role="alert" className="text-center text-sm text-rose-300">Your vote could not be saved. Please try again.</p>}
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
