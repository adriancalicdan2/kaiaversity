"use client";

import { useState } from "react";
import { Radio, Sliders, CheckCircle2 } from "lucide-react";
import { sfx } from "../audio-fx";

interface FrequencyTaskProps {
  onComplete: () => void;
  onClose: () => void;
}

export default function FrequencyTask({ onComplete, onClose }: FrequencyTaskProps) {
  // Target frequency between 350 and 550 Hz
  const [targetFreq] = useState(() => Math.floor(Math.random() * 150) + 400);
  const [currentFreq, setCurrentFreq] = useState(250);
  const [completed, setCompleted] = useState(false);

  const diff = Math.abs(currentFreq - targetFreq);
  const isAligned = diff <= 4;

  const handleTune = (val: number) => {
    if (completed) return;
    setCurrentFreq(val);
    if (Math.abs(val - targetFreq) <= 4) {
      setCompleted(true);
      sfx.playTaskSuccess();
      setTimeout(() => {
        onComplete();
      }, 900);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-gradient-to-br from-[#0c1433]/85 via-[#080d21]/90 to-[#140b29]/85 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-md rounded-2xl border-2 border-cyan-500/35 bg-gradient-to-b from-[#14234b]/95 via-[#0d1633]/95 to-[#090e24]/98 p-6 shadow-[0_0_50px_rgba(6,182,212,0.25)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-cyan-500/20 pb-4 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-xl bg-gradient-to-br from-cyan-500/20 to-blue-600/20 border border-cyan-400/40 text-cyan-300 shadow-[0_0_15px_rgba(6,182,212,0.3)]">
              <Radio className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-white text-base tracking-wide flex items-center gap-2">
                Stage Audio Console
                <span className="text-[10px] uppercase font-mono px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">Calibrate</span>
              </h3>
              <p className="text-xs text-cyan-200/70">Tune the frequency oscillator</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white text-sm px-2.5 py-1 rounded-lg hover:bg-white/10 transition border border-transparent hover:border-white/10"
          >
            ✕
          </button>
        </div>

        {/* Visual Oscilloscope Display */}
        <div className="relative mb-6 rounded-xl border border-cyan-500/30 bg-[#080d14] p-5 shadow-inner overflow-hidden font-mono">
          <div className="flex justify-between items-center text-xs mb-3">
            <span className="text-slate-400">TARGET: <strong className="text-cyan-400">{targetFreq} Hz</strong></span>
            <span className="text-slate-400">CURRENT: <strong className={isAligned ? "text-emerald-400" : "text-amber-400"}>{currentFreq} Hz</strong></span>
          </div>

          {/* Waveform Visualization */}
          <div className="h-24 w-full flex items-center justify-center relative bg-black/40 rounded-lg border border-white/5 overflow-hidden">
            <svg className="w-full h-full" viewBox="0 0 400 100" preserveAspectRatio="none">
              <path
                d={`M 0 50 Q 50 ${50 - (diff < 15 ? 30 : 10)} 100 50 T 200 50 T 300 50 T 400 50`}
                fill="none"
                stroke={isAligned ? "#10b981" : "#06b6d4"}
                strokeWidth={isAligned ? "3" : "2"}
                className={isAligned ? "transition-all" : "animate-pulse"}
              />
              {!isAligned && (
                <path
                  d={`M 0 50 Q 50 ${50 + 25} 100 50 T 200 50 T 300 50 T 400 50`}
                  fill="none"
                  stroke="rgba(236,72,153,0.35)"
                  strokeWidth="1.5"
                  strokeDasharray="4 4"
                />
              )}
            </svg>
            {isAligned && (
              <div className="absolute inset-0 bg-emerald-500/10 flex items-center justify-center backdrop-blur-[1px]">
                <div className="flex items-center gap-2 text-emerald-400 font-bold text-xs tracking-wider">
                  <CheckCircle2 className="w-4 h-4" /> HARMONIC LOCK ACHIEVED
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Slider Controls */}
        <div className="space-y-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1.5"><Sliders className="w-3.5 h-3.5" /> 200 Hz</span>
            <span>600 Hz</span>
          </div>
          <input
            type="range"
            min={200}
            max={600}
            value={currentFreq}
            disabled={completed}
            onChange={(e) => handleTune(Number(e.target.value))}
            className="w-full h-3 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-400"
          />
          <p className="text-center text-xs font-mono text-slate-400">
            {completed ? (
              <span className="text-emerald-400 font-semibold">✓ CONCERT AUDIO CALIBRATED</span>
            ) : (
              `Slide to match ${targetFreq} Hz (Deviation: ±${diff} Hz)`
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
