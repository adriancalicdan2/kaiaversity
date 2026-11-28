"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { Canvas } from "@react-three/fiber";
import { Stars } from "@react-three/drei";
import CampusMap from "./CampusMap";
import PlayerCharacter from "./PlayerCharacter";
import RemotePlayer from "./RemotePlayer";
import CameraController from "./CameraController";
import TaskStation from "./TaskStation";
import { resolveMovement, getCurrentRoomName } from "./collision";
import { CAMPUS_STATIONS, findNearbyStation, StationConfig } from "./stations";
import { PlayerData } from "../types";
import MiniMap from "./MiniMap";
import { sfx } from "../audio-fx";
import {
  Compass,
  Footprints,
  Users,
  CheckCircle2,
  AlertTriangle,
  Radio,
  Sparkles,
  ChevronUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Zap,
  Gamepad2,
  MousePointer,
} from "lucide-react";

interface Game3DProps {
  playerName: string;
  currentUserId?: string;
  players?: PlayerData[];
  playerColor?: string;
  isAlive?: boolean;
  isSpeaking?: boolean;
  frozen?: boolean;
  sabotageActive?: boolean;
  sabotageType?: "COMMUNICATIONS" | "POWER_OUTAGE";
  completedTasks?: string[];
  emergencyMeetingsLeft?: number;
  onPositionChange?: (x: number, z: number, rotationY: number, roomName: string) => void;
  onOpenTask?: (taskId: string) => void;
  onCallEmergency?: () => void;
  onResolveSabotage?: () => void;
  onReportBody?: (bodyPlayerId: string, bodyPlayerName: string) => void;
}

export default function Game3D({
  playerName,
  currentUserId,
  players = [],
  playerColor = "#06b6d4",
  isAlive = true,
  isSpeaking = false,
  frozen = false,
  sabotageActive = false,
  sabotageType,
  completedTasks = [],
  emergencyMeetingsLeft = 1,
  onPositionChange,
  onOpenTask,
  onCallEmergency,
  onResolveSabotage,
  onReportBody,
}: Game3DProps) {
  // Find self data if present
  const selfPlayerData = useMemo(() => {
    return players.find((p) => p.id === currentUserId);
  }, [players, currentUserId]);

  // Filter remote players
  const remotePlayers = useMemo(() => {
    return players.filter((p) => p.id !== currentUserId);
  }, [players, currentUserId]);

  // Eliminated bodies visible in 3D world (for report interaction)
  const eliminatedBodies = useMemo(() => {
    return remotePlayers.filter((p) => !p.isAlive && p.x !== undefined && p.z !== undefined);
  }, [remotePlayers]);

  // Player index and spawn positioning around the central table (radius 3.5m)
  const selfIndex = useMemo(() => {
    const idx = players.findIndex((p) => p.id === currentUserId);
    return idx >= 0 ? idx : 0;
  }, [players, currentUserId]);

  const defaultSpawnPos = useMemo<[number, number, number]>(() => {
    const total = Math.max(1, players.length || 1);
    const angle = (selfIndex * 2 * Math.PI) / total;
    return [
      Math.round(Math.cos(angle) * 3.5 * 100) / 100,
      0,
      Math.round(Math.sin(angle) * 3.5 * 100) / 100,
    ];
  }, [selfIndex, players.length]);

  const hasValidSelfPos =
    selfPlayerData?.x !== undefined &&
    selfPlayerData?.z !== undefined &&
    (Math.abs(selfPlayerData.x) > 0.05 || Math.abs(selfPlayerData.z) > 0.05);

  const initialSpawnPos: [number, number, number] = hasValidSelfPos
    ? [selfPlayerData!.x!, 0, selfPlayerData!.z!]
    : defaultSpawnPos;

  const initialSpawnRot =
    selfPlayerData?.rotationY ?? Math.atan2(-initialSpawnPos[0], -initialSpawnPos[2]);

  // Player Position & Movement
  const [pos, setPos] = useState<[number, number, number]>(() => initialSpawnPos);
  const [rotationY, setRotationY] = useState(() => initialSpawnRot);
  const [isMoving, setIsMoving] = useState(false);
  const [currentRoom, setCurrentRoom] = useState(() =>
    getCurrentRoomName(initialSpawnPos[0], initialSpawnPos[2])
  );

  // Nearby Station State for Interaction System
  const [nearbyStationInfo, setNearbyStationInfo] = useState<{
    station: StationConfig;
    distance: number;
  } | null>(null);

  // Nearby Body State for Report Interaction (Phase 4)
  const [nearbyBody, setNearbyBody] = useState<{
    player: PlayerData;
    distance: number;
  } | null>(null);

  // Mobile Touch Controls
  const [touchControls, setTouchControls] = useState(false);
  const [isTouchSprinting, setIsTouchSprinting] = useState(false);
  const lastStepTime = useRef(0);

  // Camera & Mouse Look
  const cameraYawRef = useRef(0);
  const [isPointerLocked, setIsPointerLocked] = useState(false);
  const canvasContainerRef = useRef<HTMLDivElement>(null);

  const togglePointerLock = useCallback(() => {
    if (typeof document === "undefined") return;
    const canvas = canvasContainerRef.current?.querySelector("canvas");
    if (!canvas) return;

    if (document.pointerLockElement) {
      document.exitPointerLock();
      setIsPointerLocked(false);
    } else {
      canvas.requestPointerLock?.();
      setIsPointerLocked(true);
    }
  }, []);

  useEffect(() => {
    const handleLockChange = () => {
      setIsPointerLocked(Boolean(document.pointerLockElement));
    };
    document.addEventListener("pointerlockchange", handleLockChange);
    return () => document.removeEventListener("pointerlockchange", handleLockChange);
  }, []);

  // Keep refs to avoid closure staleness in 60fps game loop
  const posRef = useRef<[number, number, number]>(initialSpawnPos);
  const rotRef = useRef(initialSpawnRot);
  const keysDown = useRef<Record<string, boolean>>({});
  const lastSyncTime = useRef(0);
  const wasMovingRef = useRef(false);
  const hasSentInitialSync = useRef(false);

  // Interaction availability ref
  const nearbyRef = useRef<{ station: StationConfig; distance: number } | null>(null);
  const canInteractRef = useRef<boolean>(false);
  const nearbyBodyRef = useRef<{ player: PlayerData; distance: number } | null>(null);

  // Compute interaction eligibility for a station
  const isStationSabotaged = useCallback(
    (station: StationConfig) => {
      if (!sabotageActive) return false;
      if (sabotageType === "POWER_OUTAGE" && station.room === "Power Room") return true;
      if (
        sabotageType === "COMMUNICATIONS" &&
        (station.room === "Command Center" || station.room === "Robotics Lab")
      )
        return true;
      return false;
    },
    [sabotageActive, sabotageType]
  );

  const getStationActionLabel = useCallback(
    (station: StationConfig) => {
      if (isStationSabotaged(station)) {
        return sabotageType === "POWER_OUTAGE" ? "Override Power Grid" : "Restore Satellite Comms";
      }
      return station.actionLabel;
    },
    [isStationSabotaged, sabotageType]
  );

  const checkCanInteract = useCallback(
    (station: StationConfig) => {
      if (!isAlive) return false;
      if (station.type === "emergency") {
        return emergencyMeetingsLeft > 0;
      }
      if (isStationSabotaged(station)) {
        return true;
      }
      if (station.taskId) {
        return !completedTasks.includes(station.taskId);
      }
      return false;
    },
    [isAlive, emergencyMeetingsLeft, isStationSabotaged, completedTasks]
  );

  // Execute station interaction callback
  const handleExecuteInteraction = useCallback(
    (station: StationConfig) => {
      if (!isAlive || frozen) return;

      if (station.type === "emergency") {
        if (emergencyMeetingsLeft > 0) {
          sfx.playAlarm();
          onCallEmergency?.();
        }
      } else if (isStationSabotaged(station)) {
        sfx.playSabotageResolve();
        onResolveSabotage?.();
      } else if (station.taskId) {
        if (!completedTasks.includes(station.taskId)) {
          onOpenTask?.(station.taskId);
        }
      }
    },
    [
      isAlive,
      frozen,
      emergencyMeetingsLeft,
      onCallEmergency,
      isStationSabotaged,
      onResolveSabotage,
      completedTasks,
      onOpenTask,
    ]
  );

  // Execute body report callback (Phase 4)
  const handleReportBody = useCallback(
    (bodyPlayer: PlayerData) => {
      if (!isAlive || frozen) return;
      sfx.playReport();
      onReportBody?.(bodyPlayer.id, bodyPlayer.name);
    },
    [isAlive, frozen, onReportBody]
  );

  // Initial sync to ensure room/doc contains position on spawn
  useEffect(() => {
    if (!hasSentInitialSync.current && onPositionChange) {
      hasSentInitialSync.current = true;
      const initialRoom = getCurrentRoomName(posRef.current[0], posRef.current[2]);
      onPositionChange(posRef.current[0], posRef.current[2], rotRef.current, initialRoom);
    }
  }, [onPositionChange]);

  // Keyboard Event Listeners for WASD + [E] / [Space] Interaction
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't capture inputs if typing inside an active input/textarea
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA"
      ) {
        return;
      }

      // [E] or [Space] interaction trigger
      if (e.code === "KeyE" || e.code === "Space") {
        // Body report takes priority over station interaction
        if (nearbyBodyRef.current) {
          e.preventDefault();
          handleReportBody(nearbyBodyRef.current.player);
          return;
        }
        if (nearbyRef.current && canInteractRef.current) {
          e.preventDefault();
          handleExecuteInteraction(nearbyRef.current.station);
          return;
        }
      }

      keysDown.current[e.code] = true;
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysDown.current[e.code] = false;
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [handleExecuteInteraction, handleReportBody]);

  // Movement physics & collision loop (60 FPS tick)
  useEffect(() => {
    if (!isAlive) return;

    let animId: number;
    let lastTime = performance.now();

    const loop = (time: number) => {
      const delta = Math.min(0.1, (time - lastTime) / 1000);
      lastTime = time;

      // When frozen (meeting/voting/ejection), skip movement but still run proximity checks
      if (!frozen) {
        let dx = 0;
        let dz = 0;

        const k = keysDown.current;
        if (k["KeyW"] || k["ArrowUp"]) dz -= 1;
        if (k["KeyS"] || k["ArrowDown"]) dz += 1;
        if (k["KeyA"] || k["ArrowLeft"]) dx -= 1;
        if (k["KeyD"] || k["ArrowRight"]) dx += 1;

        const moving = dx !== 0 || dz !== 0;
        const wasMoving = wasMovingRef.current;
        setIsMoving(moving);
        wasMovingRef.current = moving;

        if (moving) {
          // Speed: 5.4 base, 8.2 sprint
          const isSprinting = Boolean(k["ShiftLeft"] || k["ShiftRight"]);
          const speed = isSprinting ? 8.2 : 5.4;

          // Throttled footsteps audio
          if (time - lastStepTime.current > (isSprinting ? 280 : 380)) {
            lastStepTime.current = time;
            sfx.playFootstep();
          }

          // Camera-relative direction calculation
          const camYaw = cameraYawRef.current;
          const sinYaw = Math.sin(camYaw);
          const cosYaw = Math.cos(camYaw);

          // Rotate local input vector [dx, dz] by camera yaw
          const worldDx = dx * cosYaw + dz * sinYaw;
          const worldDz = -dx * sinYaw + dz * cosYaw;

          // Normalize world movement vector
          const len = Math.hypot(worldDx, worldDz);
          const normX = worldDx / len;
          const normZ = worldDz / len;

          const currentX = posRef.current[0];
          const currentZ = posRef.current[2];

          const targetX = currentX + normX * speed * delta;
          const targetZ = currentZ + normZ * speed * delta;

          // Resolve collision with walls
          const resolved = resolveMovement(currentX, currentZ, targetX, targetZ, 0.45);

          posRef.current = [resolved.x, 0, resolved.z];
          setPos([resolved.x, 0, resolved.z]);

          // Calculate face direction angle
          const targetAngle = Math.atan2(normX, normZ);
          rotRef.current = targetAngle;
          setRotationY(targetAngle);

          // Update room name
          const room = getCurrentRoomName(resolved.x, resolved.z);
          setCurrentRoom(room);

          // Throttled notification for external multi-sync (8 Hz = 125ms)
          if (time - lastSyncTime.current > 125) {
            lastSyncTime.current = time;
            onPositionChange?.(resolved.x, resolved.z, targetAngle, room);
          }
        } else if (wasMoving) {
          // Broadcast final stop position immediately upon releasing keys
          lastSyncTime.current = time;
          const room = getCurrentRoomName(posRef.current[0], posRef.current[2]);
          onPositionChange?.(posRef.current[0], posRef.current[2], rotRef.current, room);
        }
      } else {
        // Frozen: ensure movement state is cleared
        if (wasMovingRef.current) {
          setIsMoving(false);
          wasMovingRef.current = false;
        }
      }

      // Proximity detection for 3D Stations
      const nearby = findNearbyStation(posRef.current[0], posRef.current[2], 2.4);
      nearbyRef.current = nearby;
      if (nearby) {
        canInteractRef.current = checkCanInteract(nearby.station);
      } else {
        canInteractRef.current = false;
      }
      setNearbyStationInfo(nearby);

      // Body proximity detection for reporting (Phase 4)
      let closestBody: { player: PlayerData; distance: number } | null = null;
      const BODY_REPORT_RANGE = 3.0;
      for (const body of eliminatedBodies) {
        const bdx = posRef.current[0] - (body.x ?? 0);
        const bdz = posRef.current[2] - (body.z ?? 0);
        const bodyDist = Math.hypot(bdx, bdz);
        if (bodyDist < BODY_REPORT_RANGE && (!closestBody || bodyDist < closestBody.distance)) {
          closestBody = { player: body, distance: bodyDist };
        }
      }
      nearbyBodyRef.current = closestBody;
      setNearbyBody(closestBody);

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, [isAlive, frozen, onPositionChange, checkCanInteract, eliminatedBodies]);

  const activeCanInteract = nearbyStationInfo ? checkCanInteract(nearbyStationInfo.station) : false;
  const activePromptLabel = nearbyStationInfo
    ? getStationActionLabel(nearbyStationInfo.station)
    : "";

  return (
    <div
      ref={canvasContainerRef}
      className="relative w-full h-[520px] md:h-[620px] rounded-3xl overflow-hidden border-2 border-cyan-500/40 bg-gradient-to-b from-[#0c1433] via-[#080d21] to-[#040714] shadow-[0_0_50px_rgba(6,182,212,0.25)] select-none"
    >
      <Canvas
        shadows
        camera={{ position: [0, 8, 9.5], fov: 48 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        className="w-full h-full"
      >
        <color attach="background" args={["#0c142e"]} />
        <fog attach="fog" args={["#0c142e", 26, 62]} />
        <Stars radius={65} depth={45} count={2200} factor={4} saturation={1} fade speed={1.5} />
        <CameraController
          targetPosition={pos}
          onYawChange={(yaw) => {
            cameraYawRef.current = yaw;
          }}
        />
        <CampusMap sabotageActive={sabotageActive} sabotageType={sabotageType} />

        {/* 3D Interactive Task Stations */}
        {CAMPUS_STATIONS.map((station) => {
          const isCompleted = station.taskId ? completedTasks.includes(station.taskId) : false;
          const isNearby = nearbyStationInfo?.station.id === station.id;
          const isSabotaged = isStationSabotaged(station);
          const canInteract = checkCanInteract(station);

          return (
            <TaskStation
              key={station.id}
              station={{
                ...station,
                actionLabel: getStationActionLabel(station),
              }}
              isCompleted={isCompleted}
              isNearby={isNearby}
              isSabotaged={isSabotaged}
              canInteract={canInteract}
              onInteract={() => {
                if (canInteract) {
                  handleExecuteInteraction(station);
                }
              }}
            />
          );
        })}

        {/* Local Player Character */}
        <PlayerCharacter
          position={pos}
          rotationY={rotationY}
          isMoving={isMoving}
          color={playerColor}
          name={playerName}
          isSpeaking={isSpeaking}
        />

        {/* Remote Players (Smoothed with LERP) */}
        {remotePlayers.map((remotePlayer, index) => {
          const angle = (index * 2 * Math.PI) / Math.max(1, remotePlayers.length);
          const defaultSpawnOffset: [number, number, number] = [
            Math.cos(angle) * 3.5,
            0,
            Math.sin(angle) * 3.5,
          ];
          return (
            <RemotePlayer
              key={remotePlayer.id}
              player={remotePlayer}
              defaultSpawnOffset={defaultSpawnOffset}
            />
          );
        })}
      </Canvas>

      {/* Floating 3D HUD: Room Navigator (Glowing Cyan/Indigo) */}
      <div className="absolute top-3 left-3 flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-cyan-950/90 via-blue-950/90 to-indigo-950/90 backdrop-blur-xl border border-cyan-400/50 text-xs font-mono shadow-[0_0_20px_rgba(6,182,212,0.35)]">
        <Compass className="w-4 h-4 text-cyan-300 animate-spin" style={{ animationDuration: "8s" }} />
        <span className="text-cyan-300/80 font-bold">ZONE:</span>
        <span className="text-white font-black tracking-wider uppercase drop-shadow-[0_0_8px_rgba(255,255,255,0.5)]">{currentRoom}</span>
      </div>

      {/* Floating 3D HUD: Objectives Summary (Electric Violet Glass Card) */}
      <div className="absolute top-12 left-3 hidden md:flex flex-col gap-1.5 p-3 rounded-2xl bg-gradient-to-br from-indigo-950/90 via-purple-950/85 to-slate-900/90 backdrop-blur-xl border border-purple-500/40 text-[11px] font-mono shadow-[0_0_25px_rgba(168,85,247,0.25)] max-w-[250px]">
        <div className="flex items-center justify-between gap-2 border-b border-purple-500/30 pb-1.5 text-purple-200">
          <span className="flex items-center gap-1.5 font-bold text-white">
            <Radio className="w-3.5 h-3.5 text-pink-400 animate-pulse" /> MISSION LOG
          </span>
          <span className="text-emerald-300 font-black px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/30">
            {completedTasks.length} / 3
          </span>
        </div>
        <div className="flex items-center gap-2 text-slate-200">
          <CheckCircle2
            className={`w-3.5 h-3.5 ${
              completedTasks.includes("task_id_scan") ? "text-emerald-400" : "text-slate-500"
            }`}
          />
          <span className={completedTasks.includes("task_id_scan") ? "line-through text-slate-500" : "text-cyan-200"}>
            ID Scanner (MedBay)
          </span>
        </div>
        <div className="flex items-center gap-2 text-slate-200">
          <CheckCircle2
            className={`w-3.5 h-3.5 ${
              completedTasks.includes("task_audio_frequency") ? "text-emerald-400" : "text-slate-500"
            }`}
          />
          <span className={completedTasks.includes("task_audio_frequency") ? "line-through text-slate-500" : "text-cyan-200"}>
            Audio Console (Command)
          </span>
        </div>
        <div className="flex items-center gap-2 text-slate-200">
          <CheckCircle2
            className={`w-3.5 h-3.5 ${
              completedTasks.includes("task_power_grid") ? "text-emerald-400" : "text-slate-500"
            }`}
          />
          <span className={completedTasks.includes("task_power_grid") ? "line-through text-slate-500" : "text-cyan-200"}>
            Circuit Breakers (Power)
          </span>
        </div>
      </div>

      {/* ─── 2D MINI-MAP RADAR HUD (Phase 6) ─── */}
      <MiniMap
        localPosition={pos}
        localRotationY={rotationY}
        remotePlayers={remotePlayers}
        sabotageActive={sabotageActive}
        sabotageType={sabotageType}
        currentRoom={currentRoom}
      />

      {/* Floating 3D HUD: Player count & Engine Status (Top Center-Right) */}
      <div className="absolute top-3 right-56 hidden md:flex items-center gap-2">
        <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-pink-950/90 to-purple-950/90 backdrop-blur-xl border border-pink-500/40 text-xs font-mono shadow-[0_0_15px_rgba(236,72,153,0.3)] text-pink-200">
          <Users className="w-3.5 h-3.5 text-pink-400" />
          <span className="font-bold">{players.length || 1} ONLINE</span>
        </div>
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-950/90 to-teal-950/90 backdrop-blur-xl border border-emerald-500/40 text-[11px] font-mono text-emerald-300 shadow-[0_0_15px_rgba(16,185,129,0.3)]">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shadow-[0_0_8px_#34d399]" />
          <span className="font-bold">3D ENGINE ACTIVE</span>
        </div>
      </div>

      {/* ─── MOBILE TOUCH VIRTUAL D-PAD (Phase 6) ─── */}
      {touchControls && !frozen && isAlive && (
        <div className="absolute bottom-16 left-4 z-30 flex flex-col items-center pointer-events-auto select-none">
          {/* Up */}
          <button
            onPointerDown={(e) => {
              e.preventDefault();
              keysDown.current["KeyW"] = true;
            }}
            onPointerUp={(e) => {
              e.preventDefault();
              keysDown.current["KeyW"] = false;
            }}
            onPointerLeave={() => {
              keysDown.current["KeyW"] = false;
            }}
            className="w-11 h-11 rounded-xl bg-gradient-to-br from-cyan-900/90 to-blue-950/90 hover:from-cyan-800 hover:to-blue-900 active:from-cyan-500 active:to-blue-600 border border-cyan-400/50 backdrop-blur-xl flex items-center justify-center text-cyan-200 shadow-[0_0_15px_rgba(6,182,212,0.3)] active:scale-95 transition"
            title="Move Up"
          >
            <ChevronUp className="w-6 h-6" />
          </button>
          <div className="flex items-center gap-1.5 my-1">
            {/* Left */}
            <button
              onPointerDown={(e) => {
                e.preventDefault();
                keysDown.current["KeyA"] = true;
              }}
              onPointerUp={(e) => {
                e.preventDefault();
                keysDown.current["KeyA"] = false;
              }}
              onPointerLeave={() => {
                keysDown.current["KeyA"] = false;
              }}
              className="w-11 h-11 rounded-xl bg-gradient-to-br from-cyan-900/90 to-blue-950/90 hover:from-cyan-800 hover:to-blue-900 active:from-cyan-500 active:to-blue-600 border border-cyan-400/50 backdrop-blur-xl flex items-center justify-center text-cyan-200 shadow-[0_0_15px_rgba(6,182,212,0.3)] active:scale-95 transition"
              title="Move Left"
            >
              <ChevronLeft className="w-6 h-6" />
            </button>
            {/* Down */}
            <button
              onPointerDown={(e) => {
                e.preventDefault();
                keysDown.current["KeyS"] = true;
              }}
              onPointerUp={(e) => {
                e.preventDefault();
                keysDown.current["KeyS"] = false;
              }}
              onPointerLeave={() => {
                keysDown.current["KeyS"] = false;
              }}
              className="w-11 h-11 rounded-xl bg-gradient-to-br from-cyan-900/90 to-blue-950/90 hover:from-cyan-800 hover:to-blue-900 active:from-cyan-500 active:to-blue-600 border border-cyan-400/50 backdrop-blur-xl flex items-center justify-center text-cyan-200 shadow-[0_0_15px_rgba(6,182,212,0.3)] active:scale-95 transition"
              title="Move Down"
            >
              <ChevronDown className="w-6 h-6" />
            </button>
            {/* Right */}
            <button
              onPointerDown={(e) => {
                e.preventDefault();
                keysDown.current["KeyD"] = true;
              }}
              onPointerUp={(e) => {
                e.preventDefault();
                keysDown.current["KeyD"] = false;
              }}
              onPointerLeave={() => {
                keysDown.current["KeyD"] = false;
              }}
              className="w-11 h-11 rounded-xl bg-gradient-to-br from-cyan-900/90 to-blue-950/90 hover:from-cyan-800 hover:to-blue-900 active:from-cyan-500 active:to-blue-600 border border-cyan-400/50 backdrop-blur-xl flex items-center justify-center text-cyan-200 shadow-[0_0_15px_rgba(6,182,212,0.3)] active:scale-95 transition"
              title="Move Right"
            >
              <ChevronRight className="w-6 h-6" />
            </button>
          </div>
          {/* Sprint Toggle */}
          <button
            onClick={() => {
              const nextSprint = !isTouchSprinting;
              setIsTouchSprinting(nextSprint);
              keysDown.current["ShiftLeft"] = nextSprint;
            }}
            className={`px-3 py-1 rounded-lg text-[10px] font-mono font-bold flex items-center gap-1 border shadow-lg backdrop-blur-md transition ${
              isTouchSprinting
                ? "bg-amber-500/40 text-amber-300 border-amber-400"
                : "bg-black/60 text-slate-300 border-white/20"
            }`}
          >
            <Zap className="w-3 h-3" />
            {isTouchSprinting ? "SPRINT ON" : "SPRINT"}
          </button>
        </div>
      )}

      {/* ─── BODY REPORT PROMPT (Phase 4 — takes priority over station) ─── */}
      {nearbyBody && isAlive && !frozen && (
        <div className="absolute bottom-16 inset-x-0 flex justify-center pointer-events-auto px-4 z-30">
          <button
            onClick={() => handleReportBody(nearbyBody.player)}
            className="group relative flex items-center gap-3 px-6 py-3 rounded-2xl bg-gradient-to-r from-rose-500/90 to-red-700/90 hover:from-rose-400 hover:to-red-600 text-white font-black text-sm tracking-wider uppercase shadow-[0_0_30px_rgba(244,63,94,0.5)] border border-rose-300 transition-all transform hover:scale-105 active:scale-95 animate-bounce cursor-pointer"
            style={{ animationDuration: "1.8s" }}
          >
            <span className="px-2 py-0.5 rounded-lg bg-black/50 text-rose-300 border border-rose-400/40 text-xs font-mono group-hover:bg-rose-950">
              [E]
            </span>
            <span>REPORT BODY — {nearbyBody.player.name}</span>
            <AlertTriangle className="w-4 h-4 text-rose-200" />
          </button>
        </div>
      )}

      {/* ─── PROMINENT INTERACTION PROMPT (DESKTOP & MOBILE CLICKABLE) ─── */}
      {nearbyStationInfo && activeCanInteract && !nearbyBody && (
        <div className="absolute bottom-16 inset-x-0 flex justify-center pointer-events-auto px-4 z-30">
          <button
            onClick={() => handleExecuteInteraction(nearbyStationInfo.station)}
            className="group relative flex items-center gap-3 px-6 py-3 rounded-2xl bg-gradient-to-r from-cyan-500/90 to-blue-600/90 hover:from-cyan-400 hover:to-blue-500 text-white font-black text-sm tracking-wider uppercase shadow-[0_0_30px_rgba(6,182,212,0.5)] border border-cyan-300 transition-all transform hover:scale-105 active:scale-95 animate-bounce cursor-pointer"
            style={{ animationDuration: "2.2s" }}
          >
            <span className="px-2 py-0.5 rounded-lg bg-black/50 text-cyan-300 border border-cyan-400/40 text-xs font-mono group-hover:bg-cyan-950">
              [E]
            </span>
            <span>{activePromptLabel}</span>
            <Sparkles className="w-4 h-4 text-cyan-200" />
          </button>
        </div>
      )}

      {/* Bottom Controls Bar */}
      <div className="absolute bottom-3 inset-x-3 flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 rounded-2xl bg-gradient-to-r from-[#0d173b]/95 via-[#131135]/95 to-[#091b2b]/95 backdrop-blur-xl border border-cyan-500/35 text-xs font-mono text-slate-200 z-10 pointer-events-auto shadow-[0_0_25px_rgba(6,182,212,0.2)]">
        <div className="flex items-center gap-2">
          <Footprints className="w-4 h-4 text-pink-400" />
          <span className="hidden sm:inline text-slate-300 font-bold">Controls:</span>
          <span className="px-2 py-0.5 rounded bg-cyan-500/25 border border-cyan-400/50 text-cyan-200 font-bold shadow-[0_0_8px_rgba(6,182,212,0.3)]">
            W A S D
          </span>
          <span className="text-slate-400 text-[11px] hidden sm:inline">Move</span>
          <span className="px-2 py-0.5 rounded bg-pink-500/25 border border-pink-400/50 text-pink-200 font-bold text-[10px] shadow-[0_0_8px_rgba(236,72,153,0.3)]">
            E
          </span>
          <span className="text-slate-400 text-[11px] hidden sm:inline">Interact</span>
          <span className="px-1.5 py-0.5 rounded bg-amber-500/25 border border-amber-400/50 text-amber-200 font-bold text-[10px] shadow-[0_0_8px_rgba(245,158,11,0.3)]">
            Shift
          </span>
          <span className="text-slate-400 text-[11px] hidden sm:inline">Sprint</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={togglePointerLock}
            className={`hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-mono transition ${
              isPointerLocked
                ? "bg-cyan-500/25 border-cyan-400 text-cyan-200 shadow-[0_0_12px_rgba(6,182,212,0.4)]"
                : "bg-white/5 hover:bg-white/10 border-white/15 text-slate-200 hover:text-white"
            }`}
            title="Lock Mouse for direct 360° Mouse Look"
          >
            <MousePointer className="w-3.5 h-3.5 text-cyan-400" />
            <span>{isPointerLocked ? "Locked (ESC)" : "Mouse Look"}</span>
          </button>

          <button
            onClick={() => setTouchControls((prev) => !prev)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-950/60 hover:bg-cyan-900/60 border border-cyan-500/40 text-cyan-300 hover:text-cyan-200 text-[11px] font-mono transition shadow-[0_0_10px_rgba(6,182,212,0.2)]"
            title="Toggle Virtual D-Pad for Touch/Mobile"
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            <span>{touchControls ? "Hide D-Pad" : "Touch D-Pad"}</span>
          </button>

          <span className="text-[11px] text-cyan-300/80 hidden lg:inline">
            Drag to Orbit • Mouse Follow Active
          </span>
        </div>
      </div>
    </div>
  );
}
