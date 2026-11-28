"use client";

import { useEffect, useEffectEvent, useState } from "react";
import { ShieldCheck, Skull } from "lucide-react";
import { motion } from "framer-motion";
import { Role } from "./types";
import { sfx } from "./audio-fx";

interface RoleRevealModalProps {
  role: Role;
  onDismiss: () => void;
}

export default function RoleRevealModal({ role, onDismiss }: RoleRevealModalProps) {
  const [countdown, setCountdown] = useState(5);
  const isMafia = role === "MAFIA";

  const dismiss = useEffectEvent(onDismiss);
  useEffect(() => {
    sfx.playRoleReveal(isMafia);
    const deadline = Date.now() + 5_000;
    const timer = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setCountdown(remaining);
      if (remaining === 0) {
        window.clearInterval(timer);
        dismiss();
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isMafia]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-b from-[#080c1f]/98 via-[#0b0f24]/98 to-[#0e0820]/98 backdrop-blur-2xl p-4">
      <motion.div
        initial={{ opacity: 0, scale: 0.85, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: -20 }}
        transition={{ type: "spring", stiffness: 260, damping: 20 }}
        className={`relative w-full max-w-lg rounded-3xl border-2 p-8 text-center shadow-2xl overflow-hidden transition-all ${
          isMafia
            ? "border-rose-500/50 bg-gradient-to-b from-[#2d0d1e]/95 via-[#1a0a15]/95 to-[#0e0810]/95 shadow-[0_0_80px_rgba(244,63,94,0.35)]"
            : "border-cyan-500/50 bg-gradient-to-b from-[#0c2240]/95 via-[#091a35]/95 to-[#060e20]/95 shadow-[0_0_80px_rgba(6,182,212,0.35)]"
        }`}
      >
        {/* Glow ambient */}
        <motion.div
          animate={{
            scale: [1, 1.25, 1],
            opacity: [0.3, 0.6, 0.3],
          }}
          transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
          className={`absolute top-0 left-1/2 -translate-x-1/2 w-72 h-72 rounded-full blur-3xl pointer-events-none ${
            isMafia ? "bg-rose-600/25" : "bg-cyan-600/25"
          }`}
        />

        {/* Icon */}
        <motion.div
          initial={{ scale: 0, rotate: -20 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ delay: 0.15, type: "spring", stiffness: 300, damping: 18 }}
          className={`relative mx-auto mb-6 flex h-24 w-24 items-center justify-center rounded-2xl border-2 backdrop-blur-md shadow-inner ${
            isMafia ? "border-rose-500/50 bg-gradient-to-br from-rose-500/20 to-pink-600/20 shadow-[0_0_30px_rgba(244,63,94,0.3)]" : "border-cyan-500/50 bg-gradient-to-br from-cyan-500/20 to-blue-600/20 shadow-[0_0_30px_rgba(6,182,212,0.3)]"
          }`}
        >
          {isMafia ? (
            <Skull className="h-14 w-14 text-rose-500 animate-pulse" />
          ) : (
            <ShieldCheck className="h-14 w-14 text-cyan-400 animate-pulse" />
          )}
        </motion.div>

        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="font-mono text-xs tracking-widest text-slate-400 uppercase mb-2"
        >
          CLASSIFIED ASSIGNMENT
        </motion.p>

        <motion.h2
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.35, type: "spring" }}
          className={`text-3xl sm:text-4xl font-black tracking-wider uppercase mb-3 ${
            isMafia ? "text-rose-400 drop-shadow-[0_0_20px_rgba(244,63,94,0.5)]" : "text-cyan-300 drop-shadow-[0_0_20px_rgba(6,182,212,0.5)]"
          }`}
        >
          {isMafia ? "CAMPUS INFILTRATOR (MAFIA)" : "ZAIA AGENT (STUDENT)"}
        </motion.h2>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.45 }}
          className="text-sm text-slate-300 max-w-sm mx-auto mb-8 leading-relaxed"
        >
          {isMafia
            ? "Sabotage campus operations and blend in with the students. Eliminate suspects during meetings without getting caught."
            : "Complete your campus maintenance tasks. Stay alert, report suspicious activity, and vote out the infiltrator!"}
        </motion.p>

        <motion.button
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.55 }}
          whileHover={{ scale: 1.02 }}
          whileTap={{ scale: 0.98 }}
          onClick={onDismiss}
          className={`w-full py-3 px-6 rounded-xl font-bold text-sm tracking-wide uppercase transition shadow-lg ${
            isMafia
              ? "bg-rose-600 hover:bg-rose-500 text-white shadow-rose-600/30"
              : "bg-cyan-500 hover:bg-cyan-400 text-black shadow-cyan-500/30"
          }`}
        >
          Enter Mission ({countdown}s)
        </motion.button>
      </motion.div>
    </div>
  );
}
