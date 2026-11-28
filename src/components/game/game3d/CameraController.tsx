"use client";

import { useEffect, useRef } from "react";
import { useThree, useFrame } from "@react-three/fiber";
import * as THREE from "three";

interface CameraControllerProps {
  targetPosition: [number, number, number];
  onYawChange?: (yaw: number) => void;
}

export default function CameraController({ targetPosition, onYawChange }: CameraControllerProps) {
  const { camera, gl } = useThree();
  const currentPos = useRef(
    new THREE.Vector3(targetPosition[0], targetPosition[1] + 8, targetPosition[2] + 9)
  );
  const currentLookAt = useRef(
    new THREE.Vector3(targetPosition[0], targetPosition[1] + 1, targetPosition[2])
  );

  // Orbit angles
  const yawAngle = useRef(0); // Horizontal base rotation in radians
  const pitchAngle = useRef(0.65); // Vertical pitch angle (~37 deg elevation)
  const distance = useRef(9.5); // Camera distance from player

  // Interactive mouse follow / parallax offset (when hovering over canvas)
  const mouseHoverYaw = useRef(0);
  const mouseHoverPitch = useRef(0);
  const edgePanSpeed = useRef(0);

  const isDragging = useRef(false);
  const previousMousePosition = useRef({ x: 0, y: 0 });
  const touchStartPos = useRef({ x: 0, y: 0 });

  useEffect(() => {
    const canvas = gl.domElement;

    // Mouse Down (Left click, right click, middle click all work for orbiting)
    const handleMouseDown = (e: MouseEvent) => {
      // Don't drag if clicking UI buttons
      if ((e.target as HTMLElement).tagName === "BUTTON") return;
      isDragging.current = true;
      previousMousePosition.current = { x: e.clientX, y: e.clientY };
    };

    // Mouse Move — both drag orbit AND hover follow
    const handleMouseMove = (e: MouseEvent) => {
      // 1. Pointer Lock mode (if active)
      if (document.pointerLockElement === canvas) {
        yawAngle.current -= e.movementX * 0.0035;
        pitchAngle.current = Math.max(0.18, Math.min(1.25, pitchAngle.current + e.movementY * 0.003));
        return;
      }

      // 2. Drag Orbit (holding Left or Right click)
      if (isDragging.current) {
        const deltaX = e.clientX - previousMousePosition.current.x;
        const deltaY = e.clientY - previousMousePosition.current.y;

        yawAngle.current -= deltaX * 0.0055;
        pitchAngle.current = Math.max(0.18, Math.min(1.25, pitchAngle.current + deltaY * 0.004));

        previousMousePosition.current = { x: e.clientX, y: e.clientY };
      }

      // 3. Smooth Mouse Hover Follow / Edge Panning
      const rect = canvas.getBoundingClientRect();
      const normX = ((e.clientX - rect.left) / rect.width) * 2 - 1; // -1 (left) to +1 (right)
      const normY = ((e.clientY - rect.top) / rect.height) * 2 - 1; // -1 (top) to +1 (bottom)

      if (normX >= -1 && normX <= 1 && normY >= -1 && normY <= 1) {
        // Subtle proportional swivel towards mouse pointer
        mouseHoverYaw.current = -normX * 0.35;
        mouseHoverPitch.current = normY * 0.15;

        // When mouse is near the left or right edges, continuous pan
        if (Math.abs(normX) > 0.72) {
          const sign = Math.sign(normX);
          const intensity = (Math.abs(normX) - 0.72) / 0.28;
          edgePanSpeed.current = -sign * intensity * 1.5;
        } else {
          edgePanSpeed.current = 0;
        }
      } else {
        mouseHoverYaw.current = 0;
        mouseHoverPitch.current = 0;
        edgePanSpeed.current = 0;
      }
    };

    const handleMouseLeave = () => {
      isDragging.current = false;
      mouseHoverYaw.current = 0;
      mouseHoverPitch.current = 0;
      edgePanSpeed.current = 0;
    };

    const handleMouseUp = () => {
      isDragging.current = false;
    };

    const handleWheel = (e: WheelEvent) => {
      distance.current = Math.max(4.5, Math.min(14, distance.current + e.deltaY * 0.006));
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault(); // Prevent context menu to allow smooth right-click orbiting
    };

    // Touch Support for mobile drag orbit
    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches.length === 1) {
        isDragging.current = true;
        touchStartPos.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
      }
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isDragging.current || e.touches.length !== 1) return;
      const touch = e.touches[0];
      const deltaX = touch.clientX - touchStartPos.current.x;
      const deltaY = touch.clientY - touchStartPos.current.y;

      yawAngle.current -= deltaX * 0.006;
      pitchAngle.current = Math.max(0.18, Math.min(1.25, pitchAngle.current + deltaY * 0.005));

      touchStartPos.current = { x: touch.clientX, y: touch.clientY };
    };

    const handleTouchEnd = () => {
      isDragging.current = false;
    };

    canvas.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    canvas.addEventListener("mouseleave", handleMouseLeave);
    canvas.addEventListener("wheel", handleWheel, { passive: true });
    canvas.addEventListener("contextmenu", handleContextMenu);

    canvas.addEventListener("touchstart", handleTouchStart, { passive: true });
    window.addEventListener("touchmove", handleTouchMove, { passive: true });
    window.addEventListener("touchend", handleTouchEnd);

    return () => {
      canvas.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      canvas.removeEventListener("mouseleave", handleMouseLeave);
      canvas.removeEventListener("wheel", handleWheel);
      canvas.removeEventListener("contextmenu", handleContextMenu);

      canvas.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleTouchEnd);
    };
  }, [gl]);

  useFrame((_, delta) => {
    // Apply continuous edge pan if mouse is near screen edge
    if (edgePanSpeed.current !== 0) {
      yawAngle.current += edgePanSpeed.current * delta;
    }

    // Effective angles combining base orbit + mouse follow offset
    const effectiveYaw = yawAngle.current + mouseHoverYaw.current;
    const effectivePitch = Math.max(
      0.15,
      Math.min(1.3, pitchAngle.current + mouseHoverPitch.current)
    );

    // Notify parent for camera-relative movement
    onYawChange?.(effectiveYaw);

    // Calculate ideal camera position based on orbit angles & distance
    const targetX = targetPosition[0];
    const targetY = targetPosition[1] + 1; // player chest height
    const targetZ = targetPosition[2];

    const cosPitch = Math.cos(effectivePitch);
    const sinPitch = Math.sin(effectivePitch);
    const sinYaw = Math.sin(effectiveYaw);
    const cosYaw = Math.cos(effectiveYaw);

    const desiredCamX = targetX + distance.current * cosPitch * sinYaw;
    const desiredCamY = targetY + distance.current * sinPitch;
    const desiredCamZ = targetZ + distance.current * cosPitch * cosYaw;

    // Smooth lerp camera position (8x delta factor provides buttery response)
    const lerpFactor = Math.min(1, delta * 8);
    currentPos.current.x = THREE.MathUtils.lerp(currentPos.current.x, desiredCamX, lerpFactor);
    currentPos.current.y = THREE.MathUtils.lerp(currentPos.current.y, desiredCamY, lerpFactor);
    currentPos.current.z = THREE.MathUtils.lerp(currentPos.current.z, desiredCamZ, lerpFactor);

    camera.position.copy(currentPos.current);

    // Smooth lerp look-at point
    currentLookAt.current.x = THREE.MathUtils.lerp(currentLookAt.current.x, targetX, lerpFactor);
    currentLookAt.current.y = THREE.MathUtils.lerp(currentLookAt.current.y, targetY, lerpFactor);
    currentLookAt.current.z = THREE.MathUtils.lerp(currentLookAt.current.z, targetZ, lerpFactor);

    camera.lookAt(currentLookAt.current);
  });

  return null;
}
