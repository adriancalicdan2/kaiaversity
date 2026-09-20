"use client";

import { useState } from "react";
import { Zap, CheckCircle2 } from "lucide-react";
import { sfx } from "../audio-fx";

interface PowerGridTaskProps {
  onComplete: () => void;
  onClose: () => void;
}

interface SwitchItem {
  id: string;
  name: string;
  sub: string;
  state: boolean;
}

export default function PowerGridTask({ onComplete, onClose }: PowerGridTaskProps) {
  const [switches, setSwitches] = useState<SwitchItem[]>([
    { id: "s1", name: "Sector A", sub: "Main Dorms", state: false },
    { id: "s2", name: "Sector B", sub: "KAIA Lab", state: true },
    { id: "s3", name: "Sector C", sub: "Auditorium", state: false },
    { id: "s4", name: "Sector D", sub: "Campus Gate", state: false },
  ]);
  const [completed, setCompleted] = useState(false);

  const toggleSwitch = (id: string) => {
    if (completed) return;
    const next = switches.map((sw) => (sw.id === id ? { ...sw, state: !sw.state } : sw));
    setSwitches(next);
    sfx.playVoteCast();

    // Check if all are on (true)
    const allOn = next.every((sw) => sw.state === true);
    if (allOn) {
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
            <div className="p-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-amber-400">
              <Zap className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-semibold text-white text-base">Campus Power Substation</h3>
              <p className="text-xs text-slate-400">Engage all backup circuit breakers</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white text-sm px-2 py-1 rounded-md hover:bg-white/5 transition"
          >
            ✕
          </button>
        </div>

        {/* Switch Breakers */}
        <div className="grid grid-cols-2 gap-3 mb-6">
          {switches.map((sw) => (
            <button
              key={sw.id}
              onClick={() => toggleSwitch(sw.id)}
              disabled={completed}
              className={`p-4 rounded-xl border transition-all text-left flex flex-col justify-between h-28 relative overflow-hidden ${
                sw.state
                  ? "border-emerald-500/40 bg-emerald-950/20 shadow-[0_0_15px_rgba(16,185,129,0.15)]"
                  : "border-slate-700/50 bg-slate-900/40 hover:border-slate-600"
              }`}
            >
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-xs font-bold text-white block">{sw.name}</span>
                  <span className="text-[10px] text-slate-400">{sw.sub}</span>
                </div>
                <div
                  className={`w-3 h-3 rounded-full ${
                    sw.state
                      ? "bg-emerald-400 shadow-[0_0_8px_#34d399]"
                      : "bg-rose-500/50"
                  }`}
                />
              </div>

              {/* Physical Lever Style */}
              <div className="w-full bg-slate-800 h-6 rounded-md p-0.5 flex items-center border border-white/5">
                <div
                  className={`h-full w-1/2 rounded transition-all duration-200 flex items-center justify-center text-[10px] font-bold ${
                    sw.state
                      ? "translate-x-full bg-emerald-500 text-black"
                      : "translate-x-0 bg-slate-600 text-slate-300"
                  }`}
                >
                  {sw.state ? "ON" : "OFF"}
                </div>
              </div>
            </button>
          ))}
        </div>

        {/* Status message */}
        <div className="text-center font-mono text-xs">
          {completed ? (
            <div className="flex items-center justify-center gap-2 text-emerald-400 font-bold">
              <CheckCircle2 className="w-4 h-4" /> ALL SUBSTATION CIRCUITS ENGAGED
            </div>
          ) : (
            <span className="text-slate-400">
              Active Breakers:{" "}
              <strong className="text-amber-400">
                {switches.filter((s) => s.state).length} / 4
              </strong>
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
