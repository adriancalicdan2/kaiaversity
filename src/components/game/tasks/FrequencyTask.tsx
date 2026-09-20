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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-[#0c0c14]/95 p-6 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-5">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
              <Radio className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-white text-base">Stage Audio Console</h3>
              <p className="text-xs text-slate-400">Tune the frequency oscillator</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white text-sm px-2 py-1 rounded-md hover:bg-white/5 transition"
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
