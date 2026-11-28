"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { UserX, ShieldAlert, Users } from "lucide-react";
import { motion } from "framer-motion";
import { Role } from "./types";
import { sfx } from "./audio-fx";

interface EjectionScreenProps {
  ejectedPlayerName?: string | null;
  ejectedPlayerRole?: Role | null;
  mafiaRemainingCount: number;
  onDismiss: () => void;
}

export default function EjectionScreen({
  ejectedPlayerName,
  ejectedPlayerRole,
  mafiaRemainingCount,
  onDismiss,
}: EjectionScreenProps) {
  const [countdown, setCountdown] = useState(6);

  const dismiss = useEffectEvent(onDismiss);
  useEffect(() => {
    sfx.playEjection();
    const deadline = Date.now() + 6_000;
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setCountdown(remaining);
      if (remaining === 0) {
        window.clearInterval(timer);
        dismiss();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const wasEjected = Boolean(ejectedPlayerName);
  const wasMafia = ejectedPlayerRole === "MAFIA";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-b from-[#080c1f]/98 via-[#0b0f24]/98 to-[#0e0820]/98 backdrop-blur-2xl p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.9 }}
        transition={{ type: "spring", stiffness: 240, damping: 22 }}
        className="relative w-full max-w-lg rounded-3xl border-2 border-purple-500/40 bg-gradient-to-b from-[#1a1340]/95 via-[#12102e]/95 to-[#0a081c]/95 p-8 text-center shadow-[0_0_60px_rgba(168,85,247,0.25)] overflow-hidden"
      >
        {/* Glow ambient */}
        <motion.div
          animate={{
            scale: [1, 1.3, 1],
            opacity: [0.2, 0.45, 0.2],
          }}
          transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
          className={`absolute top-0 left-1/2 -translate-x-1/2 w-64 h-64 rounded-full blur-3xl pointer-events-none ${
            wasEjected
              ? wasMafia
                ? "bg-emerald-600/20"
                : "bg-rose-600/20"
              : "bg-slate-600/20"
          }`}
        />

        <motion.div
          initial={{ scale: 0, rotate: -30 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ delay: 0.15, type: "spring", stiffness: 280, damping: 18 }}
          className="relative mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-2xl border border-purple-400/50 bg-gradient-to-br from-purple-500/20 to-pink-500/20 shadow-[0_0_25px_rgba(168,85,247,0.3)]"
        >
          {wasEjected ? (
            <UserX className={`h-10 w-10 ${wasMafia ? "text-emerald-400" : "text-rose-400"}`} />
          ) : (
            <Users className="h-10 w-10 text-slate-400" />
          )}
        </motion.div>

        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="font-mono text-xs tracking-widest text-slate-400 uppercase mb-2"
        >
          COUNCIL VERDICT EXECUTED
        </motion.p>

        {wasEjected ? (
          <>
            <motion.h2
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.35, type: "spring", stiffness: 220 }}
              className="text-3xl font-black text-white tracking-wide mb-2"
            >
              {ejectedPlayerName}
            </motion.h2>
            <motion.p
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5, type: "spring" }}
              className={`text-lg font-bold uppercase tracking-wider mb-4 ${
                wasMafia ? "text-emerald-400 drop-shadow-[0_0_15px_rgba(52,211,153,0.4)]" : "text-rose-400 drop-shadow-[0_0_15px_rgba(244,63,94,0.4)]"
              }`}
            >
              {wasMafia ? "Was An Infiltrator (Mafia)" : "Was Not An Infiltrator"}
            </motion.p>
          </>
        ) : (
          <motion.h2
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.35 }}
            className="text-2xl font-bold text-slate-300 mb-4"
          >
            No one was ejected. (Tie or Skipped)
          </motion.h2>
        )}

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-purple-500/15 to-pink-500/15 border border-purple-400/30 text-xs font-mono text-slate-200 mb-8 shadow-[0_0_15px_rgba(168,85,247,0.15)]"
        >
          <ShieldAlert className="w-4 h-4 text-pink-400" />
          <span>
            <strong className="text-white">{mafiaRemainingCount}</strong> Infiltrator(s) remain on campus.
          </span>
        </motion.div>

        <motion.button
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.7 }}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={onDismiss}
          className="w-full py-3 px-6 rounded-xl font-bold text-sm tracking-wide uppercase bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-600 hover:brightness-110 text-white transition font-mono shadow-[0_0_25px_rgba(99,102,241,0.3)]"
        >
          Resuming Campus Mission ({countdown}s)
        </motion.button>
      </motion.div>
    </div>
  );
}
