"use client";

import React, { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Text, Billboard } from "@react-three/drei";

interface PlayerCharacterProps {
  position: [number, number, number];
  rotationY: number;
  isMoving: boolean;
  color?: string;
  name?: string;
  isSpeaking?: boolean;
}

export default function PlayerCharacter({
  position,
  rotationY,
  isMoving,
  color = "#ec4899",
  name = "Player",
  isSpeaking = false,
}: PlayerCharacterProps) {
  const groupRef = useRef<THREE.Group>(null);
  const bodyRef = useRef<THREE.Group>(null);
  const leftLegRef = useRef<THREE.Mesh>(null);
  const rightLegRef = useRef<THREE.Mesh>(null);
  const leftArmRef = useRef<THREE.Mesh>(null);
  const rightArmRef = useRef<THREE.Mesh>(null);
  const visorGlowRef = useRef<THREE.MeshStandardMaterial>(null);

  useFrame((state, delta) => {
    if (!groupRef.current) return;

    // Smooth position and rotation
    groupRef.current.position.set(position[0], position[1], position[2]);

    // Smooth rotation towards target angle
    groupRef.current.rotation.y = THREE.MathUtils.lerp(
      groupRef.current.rotation.y,
      rotationY,
      Math.min(1, delta * 15)
    );

    const time = state.clock.elapsedTime * 12;

    if (isMoving) {
      // Walking bob & tilt
      if (bodyRef.current) {
        bodyRef.current.position.y = Math.abs(Math.sin(time)) * 0.12;
        bodyRef.current.rotation.z = Math.sin(time * 0.5) * 0.08; // subtle sway
        bodyRef.current.rotation.x = 0.12; // lean forward while running
      }

      // Leg swing
      if (leftLegRef.current && rightLegRef.current) {
        leftLegRef.current.rotation.x = Math.sin(time) * 0.65;
        rightLegRef.current.rotation.x = -Math.sin(time) * 0.65;
      }

      // Arm swing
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

      // Legs return to rest
      if (leftLegRef.current && rightLegRef.current) {
        leftLegRef.current.rotation.x = THREE.MathUtils.lerp(leftLegRef.current.rotation.x, 0, delta * 10);
        rightLegRef.current.rotation.x = THREE.MathUtils.lerp(rightLegRef.current.rotation.x, 0, delta * 10);
      }

      // Arms return to rest
      if (leftArmRef.current && rightArmRef.current) {
        leftArmRef.current.rotation.x = THREE.MathUtils.lerp(leftArmRef.current.rotation.x, 0, delta * 10);
        rightArmRef.current.rotation.x = THREE.MathUtils.lerp(rightArmRef.current.rotation.x, 0, delta * 10);
      }
    }

    // Visor pulse
    if (visorGlowRef.current) {
      visorGlowRef.current.emissiveIntensity = 0.7 + Math.sin(state.clock.elapsedTime * 3) * 0.3;
    }
  });

  return (
    <group ref={groupRef} position={position}>
      {/* Nameplate & Speaking Aura (Billboarded) */}
      <Billboard position={[0, 2.3, 0]}>
        <Text
          fontSize={0.28}
          color="#ffffff"
          anchorX="center"
          anchorY="middle"
          outlineWidth={0.03}
          outlineColor="#000000"
        >
          {name}
        </Text>
        {isSpeaking && (
          <mesh position={[0, 0, -0.01]}>
            <ringGeometry args={[0.35, 0.42, 16]} />
            <meshBasicMaterial color="#34d399" />
          </mesh>
        )}
      </Billboard>

      {/* Main Animated Body Group */}
      <group ref={bodyRef}>
        {/* Stylized Helmet / Head (Matches vibrant player suit color) */}
        <mesh position={[0, 1.45, 0]} castShadow>
          <sphereGeometry args={[0.42, 20, 20]} />
          <meshStandardMaterial color={color} metalness={0.3} roughness={0.35} />
        </mesh>

        {/* Curved Cybernetic Visor */}
        <mesh position={[0, 1.46, 0.22]} castShadow>
          <boxGeometry args={[0.55, 0.26, 0.25]} />
          <meshStandardMaterial
            ref={visorGlowRef}
            color="#67e8f9"
            emissive="#06b6d4"
            emissiveIntensity={1.2}
            roughness={0.1}
            metalness={0.9}
          />
        </mesh>

        {/* Visor Glare / Highlight Accent */}
        <mesh position={[0.12, 1.52, 0.35]}>
          <boxGeometry args={[0.14, 0.04, 0.02]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.8} />
        </mesh>

        {/* Top Antenna & Glowing Beacon Tip */}
        <mesh position={[0, 1.95, -0.05]} castShadow>
          <cylinderGeometry args={[0.02, 0.03, 0.25, 8]} />
          <meshStandardMaterial color="#cbd5e1" metalness={0.8} roughness={0.2} />
        </mesh>
        <mesh position={[0, 2.1, -0.05]}>
          <sphereGeometry args={[0.07, 12, 12]} />
          <meshStandardMaterial color="#ffffff" emissive={color} emissiveIntensity={2.5} />
        </mesh>

        {/* Torso / Spacesuit Jacket */}
        <mesh position={[0, 0.85, 0]} castShadow receiveShadow>
          <capsuleGeometry args={[0.38, 0.45, 8, 16]} />
          <meshStandardMaterial color={color} roughness={0.35} metalness={0.25} />
        </mesh>

        {/* Cyber Utility Belt & Buckle */}
        <mesh position={[0, 0.65, 0]}>
          <cylinderGeometry args={[0.4, 0.4, 0.08, 16]} />
          <meshStandardMaterial color="#0b1329" roughness={0.4} metalness={0.8} />
        </mesh>
        <mesh position={[0, 0.65, 0.4]}>
          <boxGeometry args={[0.16, 0.09, 0.04]} />
          <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={1.0} />
        </mesh>

        {/* Chest Utility Badge */}
        <mesh position={[0, 0.96, 0.38]} castShadow>
          <boxGeometry args={[0.22, 0.14, 0.05]} />
          <meshStandardMaterial color="#38bdf8" emissive="#38bdf8" emissiveIntensity={0.9} />
        </mesh>

        {/* Jetpack / Oxygen Backpack */}
        <group position={[0, 0.92, -0.38]}>
          <mesh castShadow>
            <boxGeometry args={[0.46, 0.56, 0.22]} />
            <meshStandardMaterial color={color} metalness={0.4} roughness={0.3} />
          </mesh>
          {/* Dual Thruster Nozzles */}
          <mesh position={[-0.14, -0.32, 0]}>
            <cylinderGeometry args={[0.07, 0.09, 0.15, 8]} />
            <meshStandardMaterial color="#64748b" metalness={0.9} />
          </mesh>
          <mesh position={[0.14, -0.32, 0]}>
            <cylinderGeometry args={[0.07, 0.09, 0.15, 8]} />
            <meshStandardMaterial color="#64748b" metalness={0.9} />
          </mesh>

          {/* Neon Thruster Flames (Luminous Cyan Exhaust) */}
          <mesh position={[-0.14, -0.44, 0]}>
            <coneGeometry args={[0.06, 0.16, 8]} />
            <meshBasicMaterial color="#38bdf8" />
          </mesh>
          <mesh position={[0.14, -0.44, 0]}>
            <coneGeometry args={[0.06, 0.16, 8]} />
            <meshBasicMaterial color="#38bdf8" />
          </mesh>
        </group>

        {/* Left Arm with Cyber Cuff Accent */}
        <group ref={leftArmRef} position={[-0.48, 0.85, 0]}>
          <mesh castShadow>
            <capsuleGeometry args={[0.1, 0.4, 6, 8]} />
            <meshStandardMaterial color={color} roughness={0.4} />
          </mesh>
          <mesh position={[0, -0.1, 0]}>
            <cylinderGeometry args={[0.11, 0.11, 0.05, 12]} />
            <meshStandardMaterial color="#ffffff" emissive="#38bdf8" emissiveIntensity={0.8} />
          </mesh>
        </group>

        {/* Right Arm with Cyber Cuff Accent */}
        <group ref={rightArmRef} position={[0.48, 0.85, 0]}>
          <mesh castShadow>
            <capsuleGeometry args={[0.1, 0.4, 6, 8]} />
            <meshStandardMaterial color={color} roughness={0.4} />
          </mesh>
          <mesh position={[0, -0.1, 0]}>
            <cylinderGeometry args={[0.11, 0.11, 0.05, 12]} />
            <meshStandardMaterial color="#ffffff" emissive="#38bdf8" emissiveIntensity={0.8} />
          </mesh>
        </group>
      </group>

      {/* Left Leg & Stylized Boot */}
      <group ref={leftLegRef} position={[-0.2, 0.3, 0]}>
        <mesh castShadow>
          <capsuleGeometry args={[0.12, 0.35, 6, 8]} />
          <meshStandardMaterial color={color} roughness={0.4} />
        </mesh>
        {/* Boot Sole Neon Runner */}
        <mesh position={[0, -0.22, 0.04]}>
          <boxGeometry args={[0.18, 0.06, 0.28]} />
          <meshStandardMaterial color="#0f172a" roughness={0.5} />
        </mesh>
      </group>

      {/* Right Leg & Stylized Boot */}
      <group ref={rightLegRef} position={[0.2, 0.3, 0]}>
        <mesh castShadow>
          <capsuleGeometry args={[0.12, 0.35, 6, 8]} />
          <meshStandardMaterial color={color} roughness={0.4} />
        </mesh>
        {/* Boot Sole Neon Runner */}
        <mesh position={[0, -0.22, 0.04]}>
          <boxGeometry args={[0.18, 0.06, 0.28]} />
          <meshStandardMaterial color="#0f172a" roughness={0.5} />
        </mesh>
      </group>

      {/* Vibrant Holographic Aura Halo Ring Under Player */}
      <group position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <mesh>
          <ringGeometry args={[0.5, 0.65, 32]} />
          <meshBasicMaterial color={color} transparent opacity={0.7} />
        </mesh>
        <mesh>
          <ringGeometry args={[0.3, 0.42, 32]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.35} />
        </mesh>
        <mesh>
          <circleGeometry args={[0.5, 32]} />
          <meshBasicMaterial color={color} transparent opacity={0.15} />
        </mesh>
      </group>
    </group>
  );
}
