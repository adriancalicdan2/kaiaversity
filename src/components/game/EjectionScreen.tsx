"use client";

import { useEffect, useState } from "react";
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

  useEffect(() => {
    sfx.playEjection();
    const timer = setInterval(() => {
      setCountdown((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          onDismiss();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [onDismiss]);

  const wasEjected = Boolean(ejectedPlayerName);
  const wasMafia = ejectedPlayerRole === "MAFIA";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-2xl p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.9 }}
        transition={{ type: "spring", stiffness: 240, damping: 22 }}
        className="relative w-full max-w-lg rounded-3xl border border-white/10 bg-[#08080f]/90 p-8 text-center shadow-2xl overflow-hidden"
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
          className="relative mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-2xl border border-white/10 bg-black/60 shadow-inner"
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
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-mono text-slate-300 mb-8"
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
          className="w-full py-3 px-6 rounded-xl font-bold text-sm tracking-wide uppercase bg-slate-800 hover:bg-slate-700 text-white transition font-mono shadow-lg"
        >
          Resuming Campus Mission ({countdown}s)
        </motion.button>
      </motion.div>
    </div>
  );
}
