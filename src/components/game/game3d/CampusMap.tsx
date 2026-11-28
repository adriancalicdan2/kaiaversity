"use client";

import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";

interface CampusMapProps {
  sabotageActive?: boolean;
  sabotageType?: "COMMUNICATIONS" | "POWER_OUTAGE";
}

export default function CampusMap({ sabotageActive, sabotageType }: CampusMapProps) {
  const holoRingRef = useRef<THREE.Mesh>(null);
  const reactorCoreRef = useRef<THREE.Mesh>(null);
  const sirenLightRef = useRef<THREE.PointLight>(null);
  const sirenBeaconGroupRef = useRef<THREE.Group>(null);

  // Rotate hologram, pulse reactor, and animate emergency sirens
  useFrame((state, delta) => {
    if (holoRingRef.current) {
      holoRingRef.current.rotation.y += delta * 0.8;
      holoRingRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.5) * 0.15;
    }
    if (reactorCoreRef.current) {
      const s = 1 + Math.sin(state.clock.elapsedTime * 3) * 0.05;
      reactorCoreRef.current.scale.set(s, 1, s);
    }
    // Rotating siren beacon during sabotage
    if (sabotageActive) {
      if (sirenBeaconGroupRef.current) {
        sirenBeaconGroupRef.current.rotation.y += delta * 8;
      }
      if (sirenLightRef.current) {
        sirenLightRef.current.intensity = 2.5 + Math.sin(state.clock.elapsedTime * 8) * 1.5;
      }
    }
  });

  const isBlackout = sabotageActive && sabotageType === "POWER_OUTAGE";
  const isCommsJammed = sabotageActive && sabotageType === "COMMUNICATIONS";

  return (
    <group>
      {/* ─── SCENE LIGHTING: VIBRANT & BRIGHT ─── */}
      <ambientLight
        intensity={isBlackout ? 0.25 : sabotageActive ? 0.6 : 1.45}
        color={sabotageActive ? "#ff3355" : "#f8fafc"}
      />
      <directionalLight
        position={[18, 28, 14]}
        intensity={isBlackout ? 0.35 : sabotageActive ? 0.8 : 2.2}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={0.5}
        shadow-camera-far={60}
        shadow-camera-left={-32}
        shadow-camera-right={32}
        shadow-camera-top={32}
        shadow-camera-bottom={-32}
        color={sabotageActive ? "#ff4466" : "#ffffff"}
      />

      {/* Point Lights per Room with rich saturated colors & wider spread */}
      {/* Central Hall Light (Hot Pink / Magenta Glow) */}
      <pointLight
        position={[0, 4.8, 0]}
        intensity={isBlackout ? 0.8 : 4.8}
        color={sabotageActive ? "#f43f5e" : "#ec4899"}
        distance={22}
      />

      {/* Command Center Light (Electric Cyan) */}
      <pointLight
        position={[0, 4.8, -18.5]}
        intensity={isBlackout ? 0.8 : 4.8}
        color={isCommsJammed ? "#ef4444" : "#00d2ff"}
        distance={22}
      />

      {/* Power Room Light (Solar Amber Gold) */}
      <pointLight
        position={[0, 4.8, 18.5]}
        intensity={isBlackout ? 0.8 : 5.5}
        color={isBlackout ? "#dc2626" : "#fbbf24"}
        distance={22}
      />

      {/* Robotics Lab Light (Neon Violet) */}
      <pointLight
        position={[18.5, 4.8, 0]}
        intensity={isBlackout ? 0.8 : 4.8}
        color={sabotageActive ? "#f43f5e" : "#c084fc"}
        distance={22}
      />

      {/* MedBay Light (Healing Mint Jade) */}
      <pointLight
        position={[-18.5, 4.8, 0]}
        intensity={isBlackout ? 0.8 : 4.8}
        color={sabotageActive ? "#f43f5e" : "#34d399"}
        distance={22}
      />

      {/* Emergency Siren Beacons in Central Hall and Corridors */}
      {sabotageActive && (
        <>
          <pointLight
            ref={sirenLightRef}
            position={[0, 4.5, 0]}
            color="#ff0033"
            intensity={4}
            distance={24}
          />
          <group ref={sirenBeaconGroupRef} position={[0, 3.5, 0]}>
            <mesh position={[0.6, 0, 0]}>
              <sphereGeometry args={[0.15, 8, 8]} />
              <meshBasicMaterial color="#ff0044" />
            </mesh>
            <mesh position={[-0.6, 0, 0]}>
              <sphereGeometry args={[0.15, 8, 8]} />
              <meshBasicMaterial color="#ff0044" />
            </mesh>
          </group>
        </>
      )}

      {/* ─── ORBITAL STATION FOUNDATION HULL & CYBER GRID ─── */}
      <mesh position={[0, -0.6, 0]} receiveShadow>
        <boxGeometry args={[68, 0.4, 68]} />
        <meshStandardMaterial color="#172447" roughness={0.4} metalness={0.7} />
      </mesh>
      {/* Station Outer Neon Perimeter Trim */}
      <mesh position={[0, -0.38, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[31.5, 32.2, 48]} />
        <meshBasicMaterial color="#00d2ff" transparent opacity={0.6} />
      </mesh>
      <mesh position={[0, -0.38, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[27.0, 27.4, 48]} />
        <meshBasicMaterial color="#ec4899" transparent opacity={0.5} />
      </mesh>

      {/* ─── COLORFUL SCI-FI FLOORS & NEON ACCENTS ─── */}
      {/* Central Hall Floor (Luminous Sapphire with Glowing Rings) */}
      <mesh position={[0, -0.05, 0]} receiveShadow>
        <boxGeometry args={[16, 0.1, 16]} />
        <meshStandardMaterial color="#263863" roughness={0.25} metalness={0.65} />
      </mesh>

      {/* Central Hub Emblem & Cyber Circuit Rings */}
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[2.3, 2.7, 32]} />
        <meshBasicMaterial color="#f43f5e" />
      </mesh>
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[3.8, 4.1, 32]} />
        <meshBasicMaterial color="#00d2ff" />
      </mesh>
      <mesh position={[0, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[5.8, 6.0, 32]} />
        <meshBasicMaterial color="#a855f7" transparent opacity={0.7} />
      </mesh>

      {/* North Command Center Floor (Azure/Cobalt with Cyan Data Grid) */}
      <mesh position={[0, -0.05, -18.5]} receiveShadow>
        <boxGeometry args={[18, 0.1, 13]} />
        <meshStandardMaterial color="#1a3765" roughness={0.3} metalness={0.6} />
      </mesh>
      {/* Command Center Holo Grid Stripes */}
      <mesh position={[0, 0.01, -18.5]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[4.5, 4.7, 32]} />
        <meshBasicMaterial color="#38bdf8" />
      </mesh>
      <mesh position={[0, 0.01, -18.5]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[14, 0.15]} />
        <meshBasicMaterial color="#06b6d4" transparent opacity={0.8} />
      </mesh>

      {/* South Power Room Floor (Warm Bronze with Hazard Orange Accents) */}
      <mesh position={[0, -0.05, 18.5]} receiveShadow>
        <boxGeometry args={[18, 0.1, 13]} />
        <meshStandardMaterial color="#4f321c" roughness={0.35} metalness={0.6} />
      </mesh>
      {/* Power Room Radiation / Caution Decal Ring */}
      <mesh position={[0, 0.01, 18.5]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[3.2, 3.6, 32]} />
        <meshBasicMaterial color="#f59e0b" />
      </mesh>
      <mesh position={[0, 0.01, 18.5]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[4.8, 5.1, 32]} />
        <meshBasicMaterial color="#ea580c" />
      </mesh>

      {/* East Robotics Lab Floor (Vibrant Violet / Cyber Indigo) */}
      <mesh position={[18.5, -0.05, 0]} receiveShadow>
        <boxGeometry args={[13, 0.1, 18]} />
        <meshStandardMaterial color="#342168" roughness={0.3} metalness={0.6} />
      </mesh>
      {/* Robotics Circuit Line Inlays */}
      <mesh position={[18.5, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[3.4, 3.7, 32]} />
        <meshBasicMaterial color="#c084fc" />
      </mesh>
      <mesh position={[18.5, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.2, 14]} />
        <meshBasicMaterial color="#818cf8" transparent opacity={0.8} />
      </mesh>

      {/* West MedBay Floor (Clean Jade / Bio Emerald) */}
      <mesh position={[-18.5, -0.05, 0]} receiveShadow>
        <boxGeometry args={[13, 0.1, 18]} />
        <meshStandardMaterial color="#19483c" roughness={0.25} metalness={0.5} />
      </mesh>
      {/* MedBay Sanitary Cross & Pulse Circles */}
      <mesh position={[-18.5, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[3.2, 3.5, 32]} />
        <meshBasicMaterial color="#34d399" />
      </mesh>
      <mesh position={[-18.5, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[3.2, 0.8]} />
        <meshBasicMaterial color="#10b981" transparent opacity={0.6} />
      </mesh>
      <mesh position={[-18.5, 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.8, 3.2]} />
        <meshBasicMaterial color="#10b981" transparent opacity={0.6} />
      </mesh>

      {/* Corridors Floors */}
      {/* North Corridor (Azure Sector) */}
      <mesh position={[0, -0.05, -10]} receiveShadow>
        <boxGeometry args={[5, 0.1, 4]} />
        <meshStandardMaterial color="#132342" roughness={0.4} metalness={0.65} />
      </mesh>
      {/* South Corridor (Amber Sector) */}
      <mesh position={[0, -0.05, 10]} receiveShadow>
        <boxGeometry args={[5, 0.1, 4]} />
        <meshStandardMaterial color="#2d1c12" roughness={0.4} metalness={0.65} />
      </mesh>
      {/* East Corridor (Violet Sector) */}
      <mesh position={[10, -0.05, 0]} receiveShadow>
        <boxGeometry args={[4, 0.1, 5]} />
        <meshStandardMaterial color="#221948" roughness={0.4} metalness={0.65} />
      </mesh>
      {/* West Corridor (Emerald Sector) */}
      <mesh position={[-10, -0.05, 0]} receiveShadow>
        <boxGeometry args={[4, 0.1, 5]} />
        <meshStandardMaterial color="#122c22" roughness={0.4} metalness={0.65} />
      </mesh>

      {/* Corridor Floor Light Strips */}
      <mesh position={[0, 0.01, -10]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.2, 4]} />
        <meshBasicMaterial color="#06b6d4" />
      </mesh>
      <mesh position={[0, 0.01, 10]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[0.2, 4]} />
        <meshBasicMaterial color="#f59e0b" />
      </mesh>
      <mesh position={[10, 0.01, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
        <planeGeometry args={[0.2, 4]} />
        <meshBasicMaterial color="#3b82f6" />
      </mesh>
      <mesh position={[-10, 0.01, 0]} rotation={[-Math.PI / 2, 0, Math.PI / 2]}>
        <planeGeometry args={[0.2, 4]} />
        <meshBasicMaterial color="#10b981" />
      </mesh>

      {/* ─── WALLS (Height 3.2m with glowing neon mid-stripes & runners) ─── */}
      {/* Central Hall Walls (Sapphire / Hot Pink) */}
      <WallMesh sabotageActive={sabotageActive} x={-5.5} z={-8} width={5} depth={0.6} theme="central" />
      <WallMesh sabotageActive={sabotageActive} x={5.5} z={-8} width={5} depth={0.6} theme="central" />
      <WallMesh sabotageActive={sabotageActive} x={-5.5} z={8} width={5} depth={0.6} theme="central" />
      <WallMesh sabotageActive={sabotageActive} x={5.5} z={8} width={5} depth={0.6} theme="central" />

      <WallMesh sabotageActive={sabotageActive} x={-8} z={-5.5} width={0.6} depth={5} theme="central" />
      <WallMesh sabotageActive={sabotageActive} x={-8} z={5.5} width={0.6} depth={5} theme="central" />
      <WallMesh sabotageActive={sabotageActive} x={8} z={-5.5} width={0.6} depth={5} theme="central" />
      <WallMesh sabotageActive={sabotageActive} x={8} z={5.5} width={0.6} depth={5} theme="central" />

      {/* North Corridor & Command Center Outer Walls (Cobalt / Cyan) */}
      <WallMesh sabotageActive={sabotageActive} x={-2.8} z={-10} width={0.5} depth={4} theme="command" />
      <WallMesh sabotageActive={sabotageActive} x={2.8} z={-10} width={0.5} depth={4} theme="command" />

      <WallMesh sabotageActive={sabotageActive} x={-5.8} z={-12} width={6.5} depth={0.6} theme="command" />
      <WallMesh sabotageActive={sabotageActive} x={5.8} z={-12} width={6.5} depth={0.6} theme="command" />
      <WallMesh sabotageActive={sabotageActive} x={0} z={-25.5} width={19} depth={0.8} theme="command" />
      <WallMesh sabotageActive={sabotageActive} x={-9.5} z={-18.5} width={0.8} depth={14} theme="command" />
      <WallMesh sabotageActive={sabotageActive} x={9.5} z={-18.5} width={0.8} depth={14} theme="command" />

      {/* South Corridor & Power Room Outer Walls (Industrial Bronze / Amber) */}
      <WallMesh sabotageActive={sabotageActive} x={-2.8} z={10} width={0.5} depth={4} theme="power" />
      <WallMesh sabotageActive={sabotageActive} x={2.8} z={10} width={0.5} depth={4} theme="power" />

      <WallMesh sabotageActive={sabotageActive} x={-5.8} z={12} width={6.5} depth={0.6} theme="power" />
      <WallMesh sabotageActive={sabotageActive} x={5.8} z={12} width={6.5} depth={0.6} theme="power" />
      <WallMesh sabotageActive={sabotageActive} x={0} z={25.5} width={19} depth={0.8} theme="power" />
      <WallMesh sabotageActive={sabotageActive} x={-9.5} z={18.5} width={0.8} depth={14} theme="power" />
      <WallMesh sabotageActive={sabotageActive} x={9.5} z={18.5} width={0.8} depth={14} theme="power" />

      {/* East Corridor & Robotics Lab Outer Walls (Cosmic Violet / Lilac) */}
      <WallMesh sabotageActive={sabotageActive} x={10} z={-2.8} width={4} depth={0.5} theme="robotics" />
      <WallMesh sabotageActive={sabotageActive} x={10} z={2.8} width={4} depth={0.5} theme="robotics" />

      <WallMesh sabotageActive={sabotageActive} x={12} z={-5.8} width={0.6} depth={6.5} theme="robotics" />
      <WallMesh sabotageActive={sabotageActive} x={12} z={5.8} width={0.6} depth={6.5} theme="robotics" />
      <WallMesh sabotageActive={sabotageActive} x={25.5} z={0} width={0.8} depth={19} theme="robotics" />
      <WallMesh sabotageActive={sabotageActive} x={18.5} z={-9.5} width={14} depth={0.8} theme="robotics" />
      <WallMesh sabotageActive={sabotageActive} x={18.5} z={9.5} width={14} depth={0.8} theme="robotics" />

      {/* West Corridor & MedBay Outer Walls (Futuristic Jade / Mint) */}
      <WallMesh sabotageActive={sabotageActive} x={-10} z={-2.8} width={4} depth={0.5} theme="medbay" />
      <WallMesh sabotageActive={sabotageActive} x={-10} z={2.8} width={4} depth={0.5} theme="medbay" />

      <WallMesh sabotageActive={sabotageActive} x={-12} z={-5.8} width={0.6} depth={6.5} theme="medbay" />
      <WallMesh sabotageActive={sabotageActive} x={-12} z={5.8} width={0.6} depth={6.5} theme="medbay" />
      <WallMesh sabotageActive={sabotageActive} x={-25.5} z={0} width={0.8} depth={19} theme="medbay" />
      <WallMesh sabotageActive={sabotageActive} x={-18.5} z={-9.5} width={14} depth={0.8} theme="medbay" />
      <WallMesh sabotageActive={sabotageActive} x={-18.5} z={9.5} width={14} depth={0.8} theme="medbay" />

      {/* ─── INTERIOR FURNITURE & STATION APPARATUS ─── */}
      {/* Central Hall: Hologram Pedestal */}
      <group position={[0, 0, 0]}>
        <mesh position={[0, 0.35, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[1.2, 1.4, 0.7, 16]} />
          <meshStandardMaterial color="#223354" metalness={0.5} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.71, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.05, 1.35, 24]} />
          <meshBasicMaterial color="#ec4899" />
        </mesh>
        {/* Rotating Hologram Globe & Floating Energy Crystal */}
        <mesh ref={holoRingRef} position={[0, 1.5, 0]}>
          <torusGeometry args={[0.75, 0.05, 16, 32]} />
          <meshStandardMaterial color="#ec4899" emissive="#ec4899" emissiveIntensity={1.5} />
        </mesh>
        <mesh position={[0, 1.5, 0]}>
          <octahedronGeometry args={[0.45]} />
          <meshStandardMaterial color="#00d2ff" emissive="#00d2ff" emissiveIntensity={1.4} />
        </mesh>
      </group>

      {/* Command Center: Futuristic Curved Main Console */}
      <group position={[0, 0, -19]}>
        <mesh position={[0, 0.5, 0]} castShadow receiveShadow>
          <boxGeometry args={[4.5, 1, 1.2]} />
          <meshStandardMaterial color="#dbeafe" metalness={0.3} roughness={0.25} />
        </mesh>
        {/* Cobalt Base Panel Accent */}
        <mesh position={[0, 0.1, 0.61]}>
          <boxGeometry args={[4.4, 0.2, 0.05]} />
          <meshStandardMaterial color="#2563eb" emissive="#1d4ed8" emissiveIntensity={0.8} />
        </mesh>
        {/* Glow Screens */}
        <mesh position={[-1.2, 1.1, 0.4]} rotation={[-0.3, 0.2, 0]}>
          <boxGeometry args={[1, 0.6, 0.05]} />
          <meshStandardMaterial
            color={isCommsJammed ? "#ef4444" : "#00d2ff"}
            emissive={isCommsJammed ? "#ef4444" : "#00d2ff"}
            emissiveIntensity={isCommsJammed ? 1.8 : 1.4}
          />
        </mesh>
        <mesh position={[0, 1.2, 0.5]} rotation={[-0.3, 0, 0]}>
          <boxGeometry args={[1.4, 0.8, 0.05]} />
          <meshStandardMaterial
            color={isCommsJammed ? "#f97316" : "#38bdf8"}
            emissive={isCommsJammed ? "#f97316" : "#38bdf8"}
            emissiveIntensity={isCommsJammed ? 1.8 : 1.4}
          />
        </mesh>
        <mesh position={[1.2, 1.1, 0.4]} rotation={[-0.3, -0.2, 0]}>
          <boxGeometry args={[1, 0.6, 0.05]} />
          <meshStandardMaterial
            color={isCommsJammed ? "#ef4444" : "#10b981"}
            emissive={isCommsJammed ? "#ef4444" : "#10b981"}
            emissiveIntensity={isCommsJammed ? 1.8 : 1.4}
          />
        </mesh>
        {/* Command Chair */}
        <mesh position={[0, 0.6, -1]} castShadow>
          <boxGeometry args={[0.8, 1.2, 0.8]} />
          <meshStandardMaterial color="#2563eb" roughness={0.4} />
        </mesh>
      </group>

      {/* Power Room: Pulsing Reactor Core */}
      <group position={[0, 0, 18.5]}>
        {/* Base and Top Caps (Gleaming Industrial Bronze & Gold) */}
        <mesh position={[0, 0.3, 0]} castShadow receiveShadow>
          <cylinderGeometry args={[2.2, 2.4, 0.6, 16]} />
          <meshStandardMaterial color="#b45309" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[0, 2.7, 0]} castShadow>
          <cylinderGeometry args={[2.2, 2.2, 0.4, 16]} />
          <meshStandardMaterial color="#b45309" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh position={[0, 0.62, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[1.8, 2.1, 24]} />
          <meshBasicMaterial color="#f59e0b" />
        </mesh>
        {/* Inner Glowing Plasma Column */}
        <mesh ref={reactorCoreRef} position={[0, 1.5, 0]}>
          <cylinderGeometry args={[1.2, 1.2, 2, 16]} />
          <meshStandardMaterial
            color="#fbbf24"
            emissive="#f59e0b"
            emissiveIntensity={isBlackout ? 0.4 : 2.5}
            roughness={0.2}
          />
        </mesh>
        {/* Reactor Conduits */}
        <mesh position={[-2.8, 1.5, 0]} castShadow>
          <boxGeometry args={[0.8, 2.8, 1.2]} />
          <meshStandardMaterial color="#d97706" metalness={0.5} roughness={0.4} />
        </mesh>
        <mesh position={[2.8, 1.5, 0]} castShadow>
          <boxGeometry args={[0.8, 2.8, 1.2]} />
          <meshStandardMaterial color="#d97706" metalness={0.5} roughness={0.4} />
        </mesh>
      </group>

      {/* Robotics Lab: Workstations & Server Stacks */}
      <group position={[18.5, 0, 0]}>
        {/* Workbench North (Brushed Titanium) */}
        <mesh position={[0, 0.5, -3]} castShadow receiveShadow>
          <boxGeometry args={[4, 1, 1.4]} />
          <meshStandardMaterial color="#475569" metalness={0.5} roughness={0.3} />
        </mesh>
        <mesh position={[-1, 1.2, -3]}>
          <boxGeometry args={[0.8, 0.5, 0.05]} />
          <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={1.2} />
        </mesh>
        {/* Workbench South */}
        <mesh position={[0, 0.5, 3]} castShadow receiveShadow>
          <boxGeometry args={[4, 1, 1.4]} />
          <meshStandardMaterial color="#475569" metalness={0.5} roughness={0.3} />
        </mesh>
        <mesh position={[1, 1.2, 3]}>
          <boxGeometry args={[0.8, 0.5, 0.05]} />
          <meshStandardMaterial color="#c084fc" emissive="#c084fc" emissiveIntensity={1.2} />
        </mesh>
        {/* High-Tech Server Tower */}
        <mesh position={[4.5, 1.5, 0]} castShadow>
          <boxGeometry args={[1, 3, 3]} />
          <meshStandardMaterial color="#311b58" metalness={0.6} roughness={0.3} />
        </mesh>
        {/* Server Matrix Blinkers */}
        <mesh position={[3.98, 1.5, 0]}>
          <planeGeometry args={[0.05, 2.4]} />
          <meshBasicMaterial color="#34d399" />
        </mesh>
      </group>

      {/* MedBay: Bio-Beds & Diagnostic Pods */}
      <group position={[-18.5, 0, 0]}>
        {/* Med Bed North (Pristine Hospital White) */}
        <mesh position={[0, 0.45, -2.5]} castShadow receiveShadow>
          <boxGeometry args={[3, 0.7, 1.2]} />
          <meshStandardMaterial color="#ffffff" roughness={0.2} metalness={0.1} />
        </mesh>
        <mesh position={[0, 0.81, -2.5]}>
          <boxGeometry args={[2.8, 0.05, 1.0]} />
          <meshStandardMaterial color="#a7f3d0" emissive="#34d399" emissiveIntensity={0.6} />
        </mesh>
        <mesh position={[-1.2, 1.1, -2.5]} rotation={[0, 0.3, 0]}>
          <boxGeometry args={[0.6, 0.5, 0.05]} />
          <meshStandardMaterial color="#34d399" emissive="#34d399" emissiveIntensity={1.4} />
        </mesh>
        {/* Med Bed South */}
        <mesh position={[0, 0.45, 2.5]} castShadow receiveShadow>
          <boxGeometry args={[3, 0.7, 1.2]} />
          <meshStandardMaterial color="#ffffff" roughness={0.2} metalness={0.1} />
        </mesh>
        <mesh position={[0, 0.81, 2.5]}>
          <boxGeometry args={[2.8, 0.05, 1.0]} />
          <meshStandardMaterial color="#a7f3d0" emissive="#34d399" emissiveIntensity={0.6} />
        </mesh>
        <mesh position={[-1.2, 1.1, 2.5]} rotation={[0, -0.3, 0]}>
          <boxGeometry args={[0.6, 0.5, 0.05]} />
          <meshStandardMaterial color="#34d399" emissive="#34d399" emissiveIntensity={1.4} />
        </mesh>
        {/* Clean Storage Cabinets */}
        <mesh position={[-4.5, 1.5, 0]} castShadow>
          <boxGeometry args={[1, 3, 3]} />
          <meshStandardMaterial color="#f8fafc" roughness={0.25} />
        </mesh>
      </group>
    </group>
  );
}

/** Modular Sci-Fi Wall Piece */
type WallTheme = "central" | "command" | "power" | "robotics" | "medbay";

const THEME_STYLES: Record<
  WallTheme,
  { wall: string; trim: string; dataLine: string; base: string }
> = {
  central: {
    wall: "#2e3f6d",      // Vibrant sapphire alloy (bright, clean, modern)
    trim: "#ec4899",      // Glowing neon magenta top
    dataLine: "#38bdf8",  // Glowing cyber cyan data-line
    base: "#3b82f6",      // Radiant blue base runner
  },
  command: {
    wall: "#25447b",      // Crisp high-tech cobalt
    trim: "#00d2ff",      // Glowing sky cyan top
    dataLine: "#38bdf8",  // Azure data-line
    base: "#1d4ed8",      // Blue base
  },
  power: {
    wall: "#5a3a1e",      // Warm industrial copper/bronze
    trim: "#f59e0b",      // Amber hazard top
    dataLine: "#fb923c",  // Glowing flame orange data-line
    base: "#d97706",      // Copper base
  },
  robotics: {
    wall: "#422874",      // Deep vibrant violet
    trim: "#c084fc",      // Lilac neon top
    dataLine: "#f472b6",  // Hot pink / fuchsia data-line
    base: "#7c3aed",      // Violet base
  },
  medbay: {
    wall: "#234e43",      // Crisp futuristic jade/teal
    trim: "#34d399",      // Glowing mint green top
    dataLine: "#10b981",  // Emerald data-line
    base: "#059669",      // Jade base
  },
};

function WallMesh({
  x,
  z,
  width,
  depth,
  height = 3.2,
  theme = "central",
  sabotageActive = false,
}: {
  x: number;
  z: number;
  width: number;
  depth: number;
  height?: number;
  theme?: WallTheme;
  sabotageActive?: boolean;
}) {
  const style = THEME_STYLES[theme] || THEME_STYLES.central;

  return (
    <group position={[x, height / 2, z]}>
      {/* Main Wall Bulkhead */}
      <mesh castShadow receiveShadow>
        <boxGeometry args={[width, height, depth]} />
        <meshStandardMaterial
          color={sabotageActive ? "#3f1c24" : style.wall}
          metalness={0.35}
          roughness={0.35}
        />
      </mesh>

      {/* Mid-Wall Glowing Data Line (Runs across the wall horizontally) */}
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[width * 1.002, 0.08, depth * 1.04]} />
        <meshStandardMaterial
          color={sabotageActive ? "#ef4444" : style.dataLine}
          emissive={sabotageActive ? "#ef4444" : style.dataLine}
          emissiveIntensity={sabotageActive ? 1.5 : 1.2}
          roughness={0.2}
        />
      </mesh>

      {/* Top Neon Accent Trim */}
      <mesh position={[0, height / 2 - 0.05, 0]}>
        <boxGeometry args={[width * 0.99, 0.12, depth * 1.06]} />
        <meshStandardMaterial
          color={sabotageActive ? "#ef4444" : style.trim}
          emissive={sabotageActive ? "#ef4444" : style.trim}
          emissiveIntensity={sabotageActive ? 1.5 : 1.3}
          roughness={0.2}
        />
      </mesh>

      {/* Base Floor Runner Trim */}
      <mesh position={[0, -height / 2 + 0.05, 0]}>
        <boxGeometry args={[width * 0.99, 0.1, depth * 1.05]} />
        <meshStandardMaterial
          color={sabotageActive ? "#b91c1c" : style.base}
          emissive={sabotageActive ? "#b91c1c" : style.base}
          emissiveIntensity={0.8}
          roughness={0.25}
        />
      </mesh>
    </group>
  );
}
