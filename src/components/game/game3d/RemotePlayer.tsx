"use client";

import React, { useRef, useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Text, Billboard } from "@react-three/drei";
import { PlayerData } from "../types";
import { getPlayerPalette } from "./palettes";

interface RemotePlayerProps {
  player: PlayerData;
  color?: string;
  defaultSpawnOffset?: [number, number, number];
}

export default function RemotePlayer({
  player,
  color,
  defaultSpawnOffset = [0, 0, 0],
}: RemotePlayerProps) {
  const palette = useMemo(() => {
    if (color) {
      return {
        name: "Custom",
        suit: color,
        helmet: color,
        arms: color,
        legs: color,
        visor: "#67e8f9",
        glow: color,
        thruster: "#38bdf8",
        aura: color,
        text: "text-cyan-400",
      };
    }
    return getPlayerPalette(player.id);
  }, [player.id, color]);

  const groupRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Mesh>(null);
  const rightLegRef = useRef<THREE.Mesh>(null);
  const leftArmRef = useRef<THREE.Mesh>(null);
  const rightArmRef = useRef<THREE.Mesh>(null);
  const visorGlowRef = useRef<THREE.MeshStandardMaterial>(null);

  // Position & rotation refs for smooth interpolation (LERP)
  const hasValidPos =
    player.x !== undefined &&
    player.z !== undefined &&
    (Math.abs(player.x) > 0.05 || Math.abs(player.z) > 0.05);

  const initialSpawnX = hasValidPos ? player.x! : defaultSpawnOffset[0];
  const initialSpawnZ = hasValidPos ? player.z! : defaultSpawnOffset[2];
  const initialSpawnRot = player.rotationY ?? Math.atan2(-initialSpawnX, -initialSpawnZ);

  const currentPos = useRef<[number, number, number]>([initialSpawnX, 0, initialSpawnZ]);
  const currentRot = useRef<number>(initialSpawnRot);
  const isMovingRef = useRef<boolean>(false);

  useFrame((state, delta) => {
    if (!groupRef.current) return;

    const isPosValid =
      player.x !== undefined &&
      player.z !== undefined &&
      (Math.abs(player.x) > 0.05 || Math.abs(player.z) > 0.05);

    const targetX = isPosValid ? player.x! : defaultSpawnOffset[0];
    const targetZ = isPosValid ? player.z! : defaultSpawnOffset[2];
    const targetRot = player.rotationY ?? Math.atan2(-targetX, -targetZ);

    const dx = targetX - currentPos.current[0];
    const dz = targetZ - currentPos.current[2];
    const dist = Math.hypot(dx, dz);

    // If tele-distance is large (spawn, meeting reset), snap immediately
    if (dist > 7) {
      currentPos.current[0] = targetX;
      currentPos.current[2] = targetZ;
      currentRot.current = targetRot;
    } else {
      // Smooth lerp (10x delta factor gives snappy responsiveness without jitter)
      const lerpFactor = Math.min(1, delta * 9);
      currentPos.current[0] = THREE.MathUtils.lerp(currentPos.current[0], targetX, lerpFactor);
      currentPos.current[2] = THREE.MathUtils.lerp(currentPos.current[2], targetZ, lerpFactor);

      // Shortest angle rotation lerp
      let rotDiff = (targetRot - currentRot.current) % (Math.PI * 2);
      if (rotDiff < -Math.PI) rotDiff += Math.PI * 2;
      if (rotDiff > Math.PI) rotDiff -= Math.PI * 2;
      currentRot.current += rotDiff * Math.min(1, delta * 11);
    }

    // Apply interpolated transform
    groupRef.current.position.set(currentPos.current[0], 0, currentPos.current[2]);
    groupRef.current.rotation.y = currentRot.current;

    // Movement detection for procedural walking animation
    const isMoving = dist > 0.04;
    isMovingRef.current = isMoving;

    const time = state.clock.elapsedTime * 12;

    if (!player.isAlive) {
      // Downed / Eliminated pose: prone on floor
      if (bodyRef.current) {
        bodyRef.current.position.y = 0.25;
        bodyRef.current.rotation.x = -Math.PI / 2;
        bodyRef.current.rotation.z = 0;
      }
      if (visorGlowRef.current) {
        visorGlowRef.current.emissiveIntensity = 0.2 + Math.sin(state.clock.elapsedTime * 2) * 0.15;
      }
      return;
    }

    if (isMoving) {
      // Walking bob & swing
      if (bodyRef.current) {
        bodyRef.current.position.y = Math.abs(Math.sin(time)) * 0.12;
        bodyRef.current.rotation.z = Math.sin(time * 0.5) * 0.08;
        bodyRef.current.rotation.x = 0.12;
      }

      if (leftLegRef.current && rightLegRef.current) {
        leftLegRef.current.rotation.x = Math.sin(time) * 0.65;
        rightLegRef.current.rotation.x = -Math.sin(time) * 0.65;
      }

      if (leftArmRef.current && rightArmRef.current) {
        leftArmRef.current.rotation.x = -Math.sin(time) * 0.5;
        rightArmRef.current.rotation.x = Math.sin(time) * 0.5;
      }
    } else {
      // Idle breathing
      if (bodyRef.current) {
        bodyRef.current.position.y = Math.sin(state.clock.elapsedTime * 2.5) * 0.03;
        bodyRef.current.rotation.z = 0;
        bodyRef.current.rotation.x = 0;
      }

      if (leftLegRef.current && rightLegRef.current) {
        leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, 0, delta * 10);
        rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, 0, delta * 10);
      }

      if (leftArmRef.current && rightArmRef.current) {
        leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, 0, delta * 10);
        rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, 0, delta * 10);
      }
    }

    // Visor subtle glow pulse
    if (visorGlowRef.current) {
      visorGlowRef.current.emissiveIntensity = 0.7 + Math.sin(state.clock.elapsedTime * 3) * 0.25;
    }
  });

  const isEliminated = !player.isAlive;

  return (
    <group ref={groupRef} position={[initialSpawnX, 0, initialSpawnZ]}>
      {/* Floating Overhead Billboard HUD (Always faces camera) */}
      <Billboard position={[0, isEliminated ? 1.0 : 2.35, 0]}>
        <Text
          fontSize={0.26}
          color={isEliminated ? "#ef4444" : "#ffffff"}
          anchorX="center"
          anchorY="middle"
          outlineWidth={0.03}
          outlineColor="#000000"
        >
          {isEliminated ? `[ELIMINATED] ${player.name}` : player.name}
        </Text>

        {/* Voice Chat Speaking Pulse Ring */}
        {player.isSpeaking && (
          <mesh position={[0, 0, -0.01]}>
            <ringGeometry args={[0.34, 0.42, 24]} />
            <meshBasicMaterial color="#34d399" />
          </mesh>
        )}
      </Billboard>

      {/* Main Stylized Body Model */}
      <group ref={bodyRef}>
        {/* Helmet / Head (Vibrant match to player suit) */}
        <mesh position={[0, 1.45, 0]} castShadow>
          <sphereGeometry args={[0.42, 20, 20]} />
          <meshStandardMaterial
            color={isEliminated ? "#475569" : palette.helmet || palette.suit}
            metalness={0.3}
            roughness={0.35}
          />
        </mesh>

        {/* Curved Cybernetic Visor */}
        <mesh position={[0, 1.46, 0.22]} castShadow>
          <boxGeometry args={[0.55, 0.26, 0.25]} />
          <meshStandardMaterial
            ref={visorGlowRef}
            color={isEliminated ? "#ef4444" : palette.visor}
            emissive={isEliminated ? "#ef4444" : palette.visor}
            emissiveIntensity={isEliminated ? 0.3 : 1.2}
            roughness={0.1}
            metalness={0.9}
          />
        </mesh>

        {/* Visor Glare / Highlight Accent */}
        {!isEliminated && (
          <mesh position={[0.12, 1.52, 0.35]}>
            <boxGeometry args={[0.14, 0.04, 0.02]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.8} />
          </mesh>
        )}

        {/* Top Antenna & Glowing Beacon Tip */}
        <mesh position={[0, 1.95, -0.05]} castShadow>
          <cylinderGeometry args={[0.02, 0.03, 0.25, 8]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.2} />
        </mesh>
        <mesh position={[0, 2.1, -0.05]}>
          <sphereGeometry args={[0.07, 12, 12]} />
          <meshStandardMaterial
            color="#ffffff"
            emissive={isEliminated ? "#991b1b" : palette.glow || palette.suit}
            emissiveIntensity={isEliminated ? 0.3 : 2.5}
          />
        </mesh>

        {/* Torso / Spacesuit */}
        <mesh position={[0, 0.85, 0]} castShadow receiveShadow>
          <capsuleGeometry args={[0.38, 0.45, 8, 16]} />
          <meshStandardMaterial
            color={isEliminated ? "#334155" : palette.suit}
            roughness={0.35}
            metalness={0.25}
          />
        </mesh>

        {/* Cyber Utility Belt */}
        <mesh position={[0, 0.65, 0]}>
          <cylinderGeometry args={[0.4, 0.4, 0.08, 16]} />
          <meshStandardMaterial color="#0b1329" roughness={0.4} metalness={0.8} />
        </mesh>
        <mesh position={[0, 0.65, 0.4]}>
          <boxGeometry args={[0.16, 0.09, 0.04]} />
          <meshStandardMaterial
            color={isEliminated ? "#64748b" : palette.glow || "#38bdf8"}
            emissive={isEliminated ? "#000000" : palette.glow || "#38bdf8"}
            emissiveIntensity={isEliminated ? 0 : 1.0}
          />
        </mesh>

        {/* Chest Utility Badge */}
        <mesh position={[0, 0.96, 0.38]} castShadow>
          <boxGeometry args={[0.22, 0.14, 0.05]} />
          <meshStandardMaterial
            color={isEliminated ? "#64748b" : "#38bdf8"}
            emissive={isEliminated ? "#000000" : "#38bdf8"}
            emissiveIntensity={isEliminated ? 0 : 0.9}
          />
        </mesh>

        {/* Oxygen Backpack / Jetpack */}
        <group position={[0, 0.92, -0.38]}>
          <mesh castShadow>
            <boxGeometry args={[0.46, 0.56, 0.22]} />
            <meshStandardMaterial
              color={isEliminated ? "#1e293b" : palette.suit}
              metalness={0.4}
              roughness={0.3}
            />
          </mesh>
          <mesh position={[-0.14, -0.32, 0]}>
            <cylinderGeometry args={[0.07, 0.09, 0.15, 8]} />
            <meshStandardMaterial color="#64748b" metalness={0.9} />
          </mesh>
          <mesh position={[0.14, -0.32, 0]}>
            <cylinderGeometry args={[0.07, 0.09, 0.15, 8]} />
            <meshStandardMaterial color="#64748b" metalness={0.9} />
          </mesh>

          {!isEliminated && (
            <>
              <mesh position={[-0.14, -0.44, 0]}>
                <coneGeometry args={[0.06, 0.16, 8]} />
                <meshBasicMaterial color={palette.thruster || "#38bdf8"} />
              </mesh>
              <mesh position={[0.14, -0.44, 0]}>
                <coneGeometry args={[0.06, 0.16, 8]} />
                <meshBasicMaterial color={palette.thruster || "#38bdf8"} />
              </mesh>
            </>
          )}
        </group>

        {/* Left Arm with Cyber Cuff */}
        <group ref={leftArmRef} position={[-0.48, 0.85, 0]}>
          <mesh castShadow>
            <capsuleGeometry args={[0.1, 0.4, 6, 8]} />
            <meshStandardMaterial
              color={isEliminated ? "#334155" : palette.arms || palette.suit}
              roughness={0.4}
            />
          </mesh>
          {!isEliminated && (
            <mesh position={[0, -0.1, 0]}>
              <cylinderGeometry args={[0.11, 0.11, 0.05, 12]} />
              <meshStandardMaterial
                color="#ffffff"
                emissive={palette.glow || "#38bdf8"}
                emissiveIntensity={0.8}
              />
            </mesh>
          )}
        </group>

        {/* Right Arm with Cyber Cuff */}
        <group ref={rightArmRef} position={[0.48, 0.85, 0]}>
          <mesh castShadow>
            <capsuleGeometry args={[0.1, 0.4, 6, 8]} />
            <meshStandardMaterial
              color={isEliminated ? "#334155" : palette.arms || palette.suit}
              roughness={0.4}
            />
          </mesh>
          {!isEliminated && (
            <mesh position={[0, -0.1, 0]}>
              <cylinderGeometry args={[0.11, 0.11, 0.05, 12]} />
              <meshStandardMaterial
                color="#ffffff"
                emissive={palette.glow || "#38bdf8"}
                emissiveIntensity={0.8}
              />
            </mesh>
          )}
        </group>
      </group>

      {/* Left Leg & Stylized Boot */}
      <group ref={leftLegRef} position={[-0.2, 0.3, 0]}>
        <mesh castShadow>
          <capsuleGeometry args={[0.12, 0.35, 6, 8]} />
          <meshStandardMaterial
            color={isEliminated ? "#1e293b" : palette.legs || palette.suit}
            roughness={0.4}
          />
        </mesh>
        <mesh position={[0, -0.22, 0.04]}>
          <boxGeometry args={[0.18, 0.06, 0.28]} />
          <meshStandardMaterial color="#0f172a" roughness={0.5} />
        </mesh>
      </group>

      {/* Right Leg & Stylized Boot */}
      <group ref={rightLegRef} position={[0.2, 0.3, 0]}>
        <mesh castShadow>
          <capsuleGeometry args={[0.12, 0.35, 6, 8]} />
          <meshStandardMaterial
            color={isEliminated ? "#1e293b" : palette.legs || palette.suit}
            roughness={0.4}
          />
        </mesh>
        <mesh position={[0, -0.22, 0.04]}>
          <boxGeometry args={[0.18, 0.06, 0.28]} />
          <meshStandardMaterial color="#0f172a" roughness={0.5} />
        </mesh>
      </group>

      {/* Ground Shadow or Eliminated Caution Circle */}
      {isEliminated ? (
        <group position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <mesh>
            <ringGeometry args={[0.6, 0.75, 24]} />
            <meshBasicMaterial color="#ef4444" transparent opacity={0.6} />
          </mesh>
          <mesh>
            <circleGeometry args={[0.6, 24]} />
            <meshBasicMaterial color="#ef4444" transparent opacity={0.12} />
          </mesh>
        </group>
      ) : (
        <group position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <mesh>
            <ringGeometry args={[0.5, 0.65, 32]} />
            <meshBasicMaterial color={palette.aura || palette.suit} transparent opacity={0.7} />
          </mesh>
          <mesh>
            <ringGeometry args={[0.3, 0.42, 32]} />
            <meshBasicMaterial color="#ffffff" transparent opacity={0.35} />
          </mesh>
          <mesh>
            <circleGeometry args={[0.5, 32]} />
            <meshBasicMaterial color={palette.aura || palette.suit} transparent opacity={0.15} />
          </mesh>
        </group>
      )}
    </group>
  );
}
