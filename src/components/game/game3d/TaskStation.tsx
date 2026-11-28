"use client";

import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Billboard, Text } from "@react-three/drei";
import { StationConfig } from "./stations";

interface TaskStationProps {
  station: StationConfig;
  isCompleted?: boolean;
  isNearby?: boolean;
  isSabotaged?: boolean;
  canInteract?: boolean;
  onInteract?: () => void;
}

export default function TaskStation({
  station,
  isCompleted = false,
  isNearby = false,
  isSabotaged = false,
  canInteract = true,
  onInteract,
}: TaskStationProps) {
  const beaconRef = useRef<THREE.Mesh>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame((state, delta) => {
    // Floating beacon animation
    if (beaconRef.current) {
      beaconRef.current.rotation.y += delta * 1.5;
      beaconRef.current.position.y = 1.3 + Math.sin(state.clock.elapsedTime * 3) * 0.08;
    }
    if (ringRef.current) {
      ringRef.current.rotation.z += delta * 0.8;
    }
  });

  // Color scheme based on station state
  let beaconColor = "#06b6d4"; // default cyan
  let statusText = "TASK STATION";

  if (station.type === "emergency") {
    beaconColor = "#ef4444";
    statusText = "EMERGENCY BUTTON";
  } else if (isSabotaged) {
    beaconColor = "#f43f5e";
    statusText = "CRITICAL SABOTAGE";
  } else if (isCompleted) {
    beaconColor = "#10b981";
    statusText = "TASK COMPLETED";
  } else {
    beaconColor = "#f59e0b"; // yellow/amber for pending task
    statusText = "PENDING TASK";
  }

  return (
    <group position={station.position} onClick={onInteract}>
      {/* ─── PHYSICAL TERMINAL PEDESTAL ─── */}
      {station.type === "emergency" ? (
        // Central Emergency Button Pedestal
        <group>
          {/* Base Stand */}
          <mesh position={[0, -0.3, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.7, 0.9, 0.6, 16]} />
            <meshStandardMaterial color="#2d3d63" metalness={0.5} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.75, 0.88, 24]} />
            <meshBasicMaterial color="#ef4444" />
          </mesh>
          {/* Glass Dome */}
          <mesh position={[0, 0.1, 0]}>
            <sphereGeometry args={[0.45, 16, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
            <meshStandardMaterial
              color="#ffffff"
              transparent
              opacity={0.35}
              roughness={0.1}
              metalness={0.9}
            />
          </mesh>
          {/* Big Red Emergency Button */}
          <mesh position={[0, 0.05, 0]} castShadow>
            <cylinderGeometry args={[0.3, 0.32, 0.15, 16]} />
            <meshStandardMaterial
              color="#ef4444"
              emissive="#ef4444"
              emissiveIntensity={canInteract ? 1.2 : 0.3}
              roughness={0.2}
            />
          </mesh>
        </group>
      ) : (
        // Sci-Fi Console Terminal Pedestal
        <group>
          {/* Main Terminal Column (Sleek High-Tech Ceramic Cobalt) */}
          <mesh position={[0, 0.2, 0]} castShadow receiveShadow>
            <boxGeometry args={[0.9, 1.0, 0.7]} />
            <meshStandardMaterial color="#2d3f6a" metalness={0.4} roughness={0.3} />
          </mesh>
          {/* Slanted Screen Face */}
          <mesh position={[0, 0.72, 0.1]} rotation={[-0.4, 0, 0]} castShadow>
            <boxGeometry args={[0.75, 0.45, 0.05]} />
            <meshStandardMaterial
              color={beaconColor}
              emissive={beaconColor}
              emissiveIntensity={isNearby ? 1.0 : 0.5}
              roughness={0.2}
            />
          </mesh>
          {/* Side Neon Conduits */}
          <mesh position={[-0.46, 0.2, 0]}>
            <boxGeometry args={[0.04, 0.9, 0.5]} />
            <meshStandardMaterial color={beaconColor} emissive={beaconColor} emissiveIntensity={0.8} />
          </mesh>
          <mesh position={[0.46, 0.2, 0]}>
            <boxGeometry args={[0.04, 0.9, 0.5]} />
            <meshStandardMaterial color={beaconColor} emissive={beaconColor} emissiveIntensity={0.8} />
          </mesh>
        </group>
      )}

      {/* ─── HOLOGRAPHIC FLOATING BEACON ─── */}
      <mesh ref={beaconRef} position={[0, 1.3, 0]}>
        {isCompleted ? (
          // Completed: Emerald Diamond
          <octahedronGeometry args={[0.22, 0]} />
        ) : station.type === "emergency" ? (
          // Emergency: Pulsing Torus Ring
          <torusGeometry args={[0.3, 0.05, 8, 24]} />
        ) : (
          // Active Task / Sabotage: Dual Pyramids
          <octahedronGeometry args={[0.28, 0]} />
        )}
        <meshStandardMaterial
          color={beaconColor}
          emissive={beaconColor}
          emissiveIntensity={isNearby ? 1.4 : 0.8}
          wireframe={!isCompleted}
        />
      </mesh>

      {/* ─── PROXIMITY FLOOR RING (ACTIVE WHEN NEARBY) ─── */}
      {isNearby && canInteract && (
        <group position={[0, -0.55, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <mesh ref={ringRef}>
            <ringGeometry args={[1.5, 1.65, 32]} />
            <meshBasicMaterial color={beaconColor} transparent opacity={0.8} />
          </mesh>
          <mesh>
            <circleGeometry args={[1.5, 32]} />
            <meshBasicMaterial color={beaconColor} transparent opacity={0.15} />
          </mesh>
        </group>
      )}

      {/* ─── BILLBOARD OVERHEAD INTERACTION PROMPT ─── */}
      <Billboard position={[0, 2.0, 0]}>
        {isNearby && canInteract ? (
          // Nearby interactive prompt: large and prominent
          <group>
            <mesh position={[0, 0, -0.02]}>
              <planeGeometry args={[2.6, 0.65]} />
              <meshBasicMaterial color="#000000" transparent opacity={0.85} />
            </mesh>
            <mesh position={[0, 0, -0.01]}>
              <ringGeometry args={[1.28, 1.3, 4]} />
              <meshBasicMaterial color={beaconColor} />
            </mesh>
            <Text
              fontSize={0.22}
              color="#ffffff"
              anchorX="center"
              anchorY="middle"
              outlineWidth={0.02}
              outlineColor="#000000"
            >
              {`[E] ${station.actionLabel}`}
            </Text>
          </group>
        ) : (
          // Distant status tag
          <group>
            <Text
              fontSize={0.16}
              color={beaconColor}
              anchorX="center"
              anchorY="middle"
              outlineWidth={0.02}
              outlineColor="#000000"
            >
              {station.name}
            </Text>
            <Text
              position={[0, -0.2, 0]}
              fontSize={0.11}
              color="#94a3b8"
              anchorX="center"
              anchorY="middle"
            >
              {statusText}
            </Text>
          </group>
        )}
      </Billboard>
    </group>
  );
}
