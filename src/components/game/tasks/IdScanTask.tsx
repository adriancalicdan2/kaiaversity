"use client";

import { useState, useRef, useEffect } from "react";
import { CreditCard, CheckCircle2, ShieldCheck } from "lucide-react";
import { sfx } from "../audio-fx";

interface IdScanTaskProps {
  userName: string;
  onComplete: () => void;
  onClose: () => void;
}

export default function IdScanTask({ userName, onComplete, onClose }: IdScanTaskProps) {
  const [progress, setProgress] = useState(0);
  const [isScanning, setIsScanning] = useState(false);
  const [completed, setCompleted] = useState(false);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);

  const startScan = () => {
    if (completed) return;
    setIsScanning(true);
  };

  const stopScan = () => {
    if (completed) return;
    setIsScanning(false);
    setProgress(0);
  };

  useEffect(() => {
    if (isScanning && !completed) {
      intervalRef.current = setInterval(() => {
        setProgress((prev) => {
          if (prev >= 100) {
            clearInterval(intervalRef.current!);
            setCompleted(true);
            setIsScanning(false);
            sfx.playTaskSuccess();
            setTimeout(() => {
              onComplete();
            }, 900);
            return 100;
          }
          return prev + 4; // ~1.5 - 2 seconds
        });
      }, 50);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isScanning, completed, onComplete]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-[#1f0d2c]/85 via-[#0d091e]/90 to-[#080d24]/85 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-md rounded-2xl border-2 border-pink-500/35 bg-gradient-to-b from-[#28133b]/95 via-[#180e2b]/95 to-[#0e081f]/98 p-6 shadow-[0_0_50px_rgba(236,72,153,0.25)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-pink-500/20 pb-4 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-pink-500/20 to-purple-600/20 border border-pink-400/40 text-pink-300 shadow-[0_0_15px_rgba(236,72,153,0.3)]">
              <CreditCard className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-white text-base tracking-wide flex items-center gap-2">
                Campus Gate Scanner
                <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-pink-500/20 text-pink-300 border border-pink-500/30">Security</span>
              </h3>
              <p className="text-xs text-pink-200/70">Tap and hold your Student ID to verify</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white text-sm px-2.5 py-1 rounded-lg hover:bg-white/10 transition border border-transparent hover:border-white/10"
          >
            ✕
          </button>
        </div>

        {/* Student ID Card Visual */}
        <div className="relative mb-6 rounded-xl border border-pink-500/30 bg-gradient-to-br from-pink-950/40 via-purple-950/30 to-slate-900/60 p-5 shadow-lg overflow-hidden">
          <div className="absolute top-0 right-0 -mr-6 -mt-6 w-24 h-24 rounded-full bg-pink-500/10 blur-2xl pointer-events-none" />
          <div className="flex justify-between items-start mb-4">
            <div>
              <span className="text-[10px] tracking-widest font-mono uppercase text-pink-400 font-bold">
                KAIAVERSITY STUDENT PASS
              </span>
              <h4 className="text-lg font-bold text-white tracking-wide">{userName}</h4>
            </div>
            <ShieldCheck className="w-6 h-6 text-pink-400" />
          </div>
          <div className="flex justify-between items-end text-xs text-slate-400 font-mono">
            <div>
              <p>CAMPUS SECURITY</p>
              <p className="text-white font-semibold">ACCESS LEVEL: ZAIA</p>
            </div>
            <div className="w-12 h-6 border border-white/20 rounded bg-white/5 flex items-center justify-center">
              <span className="text-[9px] text-slate-400">RFID</span>
            </div>
          </div>
        </div>

        {/* Scanner Target Area */}
        <div className="flex flex-col items-center justify-center py-4">
          <button
            type="button"
            onPointerDown={startScan}
            onPointerUp={stopScan}
            onPointerLeave={stopScan}
            className={`relative group w-32 h-32 rounded-full border-2 transition-all flex flex-col items-center justify-center select-none cursor-pointer ${
              completed
                ? "border-emerald-500 bg-emerald-500/10 text-emerald-400 shadow-[0_0_30px_rgba(16,185,129,0.3)]"
                : isScanning
                ? "border-pink-500 bg-pink-500/20 text-pink-300 scale-95 shadow-[0_0_25px_rgba(236,72,153,0.4)]"
                : "border-white/20 bg-white/5 text-slate-300 hover:border-pink-400 hover:bg-pink-500/10"
            }`}
          >
            {completed ? (
              <CheckCircle2 className="w-12 h-12 text-emerald-400 animate-bounce" />
            ) : (
              <>
                <CreditCard className="w-10 h-10 mb-1 transition-transform group-hover:scale-110" />
                <span className="text-[11px] font-semibold tracking-wider uppercase">
                  {isScanning ? "HOLDING..." : "PRESS & HOLD"}
                </span>
              </>
            )}

            {/* Circular Progress Ring */}
            {isScanning && !completed && (
              <svg className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none">
                <circle
                  cx="64"
                  cy="64"
                  r="60"
                  stroke="currentColor"
                  strokeWidth="4"
                  fill="transparent"
                  className="text-pink-500"
                  strokeDasharray={377}
                  strokeDashoffset={377 - (377 * progress) / 100}
                />
              </svg>
            )}
          </button>

          <p className="mt-4 text-xs font-mono text-center text-slate-400">
            {completed ? (
              <span className="text-emerald-400 font-bold">✓ RFID VERIFIED // ACCESS GRANTED</span>
            ) : isScanning ? (
              <span className="text-pink-400">Reading biometric microchip... {progress}%</span>
            ) : (
              "Hold button down to scan security credentials"
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
