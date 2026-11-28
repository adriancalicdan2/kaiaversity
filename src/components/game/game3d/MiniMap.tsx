"use client";

import React, { useState } from "react";
import { Maximize2, Minimize2, MapPin, AlertTriangle } from "lucide-react";
import { PlayerData } from "../types";
import { CAMPUS_STATIONS } from "./stations";
import { getPlayerPalette } from "./palettes";

interface MiniMapProps {
  localPosition: [number, number, number];
  localRotationY: number;
  remotePlayers?: PlayerData[];
  sabotageActive?: boolean;
  sabotageType?: "COMMUNICATIONS" | "POWER_OUTAGE";
  currentRoom?: string;
}

// Map world coordinates [-26, 26] to SVG coordinates [0, 200]
const WORLD_MIN = -26;
const WORLD_MAX = 26;
const SVG_SIZE = 200;

function worldToSvg(x: number, z: number): [number, number] {
  const svgX = ((x - WORLD_MIN) / (WORLD_MAX - WORLD_MIN)) * SVG_SIZE;
  const svgY = ((z - WORLD_MIN) / (WORLD_MAX - WORLD_MIN)) * SVG_SIZE;
  return [svgX, svgY];
}

export default function MiniMap({
  localPosition,
  localRotationY,
  remotePlayers = [],
  sabotageActive = false,
  sabotageType,
  currentRoom = "Central Hall",
}: MiniMapProps) {
  const [collapsed, setCollapsed] = useState(false);

  const [localX, , localZ] = localPosition;
  const [playerSvgX, playerSvgY] = worldToSvg(localX, localZ);

  // SVG direction pointer angle
  const pointerAngleDeg = (-localRotationY * 180) / Math.PI + 180;

  // Rooms definition for the SVG map with vibrant cyber colors
  const rooms = [
    {
      id: "central",
      name: "Central Hall",
      x: -8,
      z: -8,
      w: 16,
      h: 16,
      color: "#ec4899",
      bgFill: "#1e1e48",
      isSabotaged: false,
    },
    {
      id: "command",
      name: "Command Center",
      x: -9,
      z: -25,
      w: 18,
      h: 13,
      color: "#00d2ff",
      bgFill: "#0c2c54",
      isSabotaged: sabotageActive && sabotageType === "COMMUNICATIONS",
    },
    {
      id: "power",
      name: "Power Room",
      x: -9,
      z: 12,
      w: 18,
      h: 13,
      color: "#f59e0b",
      bgFill: "#45260f",
      isSabotaged: sabotageActive && sabotageType === "POWER_OUTAGE",
    },
    {
      id: "robotics",
      name: "Robotics Lab",
      x: 12,
      z: -9,
      w: 13,
      h: 18,
      color: "#c084fc",
      bgFill: "#2a1e66",
      isSabotaged: sabotageActive && sabotageType === "COMMUNICATIONS",
    },
    {
      id: "medbay",
      name: "MedBay",
      x: -25,
      z: -9,
      w: 13,
      h: 18,
      color: "#34d399",
      bgFill: "#0e3f35",
      isSabotaged: false,
    },
  ];

  // Corridors
  const corridors = [
    { x: -2.5, z: -12, w: 5, h: 4 }, // North
    { x: -2.5, z: 8, w: 5, h: 4 }, // South
    { x: 8, z: -2.5, w: 4, h: 5 }, // East
    { x: -12, z: -2.5, w: 4, h: 5 }, // West
  ];

  return (
    <div className="absolute top-3 right-3 z-20 flex flex-col items-end pointer-events-auto">
      {/* Mini-map Container */}
      <div className="rounded-2xl border-2 border-cyan-500/40 bg-gradient-to-b from-[#0e1838]/95 via-[#091129]/95 to-[#050917]/95 backdrop-blur-xl shadow-[0_0_30px_rgba(6,182,212,0.3)] p-2.5 transition-all duration-300">
        <div className="flex items-center justify-between gap-3 mb-1.5 px-1">
          <div className="flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5 text-cyan-300 animate-bounce" />
            <span className="text-[10px] font-mono font-bold tracking-wider text-cyan-200 uppercase">
              {currentRoom}
            </span>
          </div>

          <div className="flex items-center gap-1">
            {sabotageActive && (
              <span className="flex items-center gap-1 text-[9px] font-mono font-bold text-rose-300 bg-rose-500/30 border border-rose-500/60 px-1.5 py-0.5 rounded shadow-[0_0_10px_rgba(244,63,94,0.4)] animate-pulse">
                <AlertTriangle className="w-2.5 h-2.5" />
                ALERT
              </span>
            )}
            <button
              onClick={() => setCollapsed(!collapsed)}
              className="p-1 rounded-md text-cyan-300 hover:text-white hover:bg-white/10 transition"
              title={collapsed ? "Expand Radar" : "Collapse Radar"}
            >
              {collapsed ? (
                <Maximize2 className="w-3.5 h-3.5" />
              ) : (
                <Minimize2 className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {!collapsed && (
          <div className="relative w-44 h-44 rounded-xl overflow-hidden border border-cyan-500/40 bg-gradient-to-b from-[#091a3d] to-[#040e22]">
            {/* Background Grid Pattern */}
            <div
              className="absolute inset-0 opacity-15"
              style={{
                backgroundImage:
                  "linear-gradient(to right, #38bdf8 1px, transparent 1px), linear-gradient(to bottom, #38bdf8 1px, transparent 1px)",
                backgroundSize: "20px 20px",
              }}
            />

            {/* Sweep Scanner Animation Line */}
            <div className="absolute inset-0 pointer-events-none opacity-20 overflow-hidden">
              <div
                className="w-full h-1 bg-gradient-to-r from-transparent via-cyan-400 to-transparent animate-pulse"
                style={{
                  animation: "radarSweep 3s linear infinite",
                }}
              />
            </div>

            {/* SVG Radar Campus Map */}
            <svg
              viewBox={`0 0 ${SVG_SIZE} ${SVG_SIZE}`}
              className="w-full h-full"
              style={{ transform: "rotate(0deg)" }}
            >
              <defs>
                {/* Sabotage Warning Pattern */}
                <pattern
                  id="sabotageHatch"
                  width="10"
                  height="10"
                  patternTransform="rotate(45 0 0)"
                  patternUnits="userSpaceOnUse"
                >
                  <line x1="0" y1="0" x2="0" y2="10" stroke="#f43f5e" strokeWidth="2" opacity="0.4" />
                </pattern>
              </defs>

              {/* Corridors */}
              {corridors.map((c, i) => {
                const [sx, sy] = worldToSvg(c.x, c.z);
                const sw = (c.w / (WORLD_MAX - WORLD_MIN)) * SVG_SIZE;
                const sh = (c.h / (WORLD_MAX - WORLD_MIN)) * SVG_SIZE;
                return (
                  <rect
                    key={`corr-${i}`}
                    x={sx}
                    y={sy}
                    width={sw}
                    height={sh}
                    fill="#1e293b"
                    opacity={0.7}
                  />
                );
              })}

              {/* Rooms */}
              {rooms.map((room) => {
                const [sx, sy] = worldToSvg(room.x, room.z);
                const sw = (room.w / (WORLD_MAX - WORLD_MIN)) * SVG_SIZE;
                const sh = (room.h / (WORLD_MAX - WORLD_MIN)) * SVG_SIZE;
                return (
                  <g key={room.id}>
                    <rect
                      x={sx}
                      y={sy}
                      width={sw}
                      height={sh}
                      rx="4"
                      fill={room.isSabotaged ? "url(#sabotageHatch)" : (room.bgFill || "#1e293b")}
                      stroke={room.isSabotaged ? "#f43f5e" : room.color}
                      strokeWidth={room.isSabotaged ? "2" : "1.5"}
                      opacity={room.isSabotaged ? 0.95 : 0.85}
                      className={room.isSabotaged ? "animate-pulse" : ""}
                    />
                    {/* Room Label */}
                    <text
                      x={sx + sw / 2}
                      y={sy + sh / 2 + 2}
                      textAnchor="middle"
                      fill={room.isSabotaged ? "#fda4af" : "#f1f5f9"}
                      fontSize="7"
                      fontWeight="bold"
                      fontFamily="monospace"
                      letterSpacing="0.5"
                    >
                      {room.name.split(" ")[0]}
                    </text>
                  </g>
                );
              })}

              {/* Task Stations */}
              {CAMPUS_STATIONS.map((station) => {
                const [sx, sy] = worldToSvg(station.position[0], station.position[2]);
                const isEmergency = station.type === "emergency";
                return (
                  <circle
                    key={station.id}
                    cx={sx}
                    cy={sy}
                    r={isEmergency ? 3 : 2}
                    fill={isEmergency ? "#ef4444" : "#eab308"}
                    stroke="#000000"
                    strokeWidth="0.8"
                    opacity={0.9}
                  />
                );
              })}

              {/* Remote Players */}
              {remotePlayers.map((player) => {
                if (player.x === undefined || player.z === undefined) return null;
                const [sx, sy] = worldToSvg(player.x, player.z);
                const isDead = player.isAlive === false;
                const palette = getPlayerPalette(player.id);

                return (
                  <g key={player.id}>
                    {isDead ? (
                      <g transform={`translate(${sx - 3}, ${sy - 3})`}>
                        <line x1="0" y1="0" x2="6" y2="6" stroke="#ef4444" strokeWidth="1.5" />
                        <line x1="6" y1="0" x2="0" y2="6" stroke="#ef4444" strokeWidth="1.5" />
                      </g>
                    ) : (
                      <circle
                        cx={sx}
                        cy={sy}
                        r="2.8"
                        fill={palette.suit || "#a855f7"}
                        stroke="#ffffff"
                        strokeWidth="0.8"
                        opacity={0.85}
                      />
                    )}
                  </g>
                );
              })}

              {/* Local Player (Cyan Ping with Directional Pointer) */}
              <g transform={`translate(${playerSvgX}, ${playerSvgY})`}>
                {/* Pulsing Aura */}
                <circle cx="0" cy="0" r="5" fill="#06b6d4" opacity="0.3" className="animate-ping" />
                {/* Player Dot */}
                <circle cx="0" cy="0" r="3.5" fill="#06b6d4" stroke="#ffffff" strokeWidth="1.2" />
                {/* Pointer Heading Cone */}
                <path
                  d="M 0,-7 L 3,-3 L -3,-3 Z"
                  fill="#22d3ee"
                  transform={`rotate(${pointerAngleDeg})`}
                />
              </g>
            </svg>

            {/* Radar Legend / Compass */}
            <div className="absolute bottom-1 left-1.5 flex items-center gap-2 text-[8px] font-mono text-slate-400">
              <span className="flex items-center gap-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 inline-block" /> You
              </span>
              <span className="flex items-center gap-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400 inline-block" /> Task
              </span>
              <span className="flex items-center gap-0.5">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 inline-block" /> Alert
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
