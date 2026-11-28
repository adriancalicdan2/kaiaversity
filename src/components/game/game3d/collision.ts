export interface BoundingBox2D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  label?: string;
}

// Campus Obstacles & Walls (AABB)
// Layout:
// Central Hall: [-8, 8] x [-8, 8]
// North (Command Center): [-9, 9] x [-25, -12] connected by corridor [-2.5, 2.5] x [-12, -8]
// South (Power & Reactor Room): [-9, 9] x [12, 25] connected by corridor [-2.5, 2.5] x [8, 12]
// East (Robotics Lab): [12, 25] x [-8, 8] connected by corridor [8, 12] x [-2.5, 2.5]
// West (MedBay): [-25, -12] x [-8, 8] connected by corridor [-12, -8] x [-2.5, 2.5]

export const CAMPUS_WALLS: BoundingBox2D[] = [
  // --- North Command Center Outer Walls ---
  { minX: -10, maxX: -2.5, minZ: -12.5, maxZ: -11.5, label: "Command South Wall Left" },
  { minX: 2.5, maxX: 10, minZ: -12.5, maxZ: -11.5, label: "Command South Wall Right" },
  { minX: -10, maxX: 10, minZ: -26, maxZ: -25, label: "Command North Wall" },
  { minX: -10, maxX: -9, minZ: -26, maxZ: -12, label: "Command West Wall" },
  { minX: 9, maxX: 10, minZ: -26, maxZ: -12, label: "Command East Wall" },

  // --- North Corridor Walls ---
  { minX: -3.5, maxX: -2.5, minZ: -12, maxZ: -8, label: "North Corridor West" },
  { minX: 2.5, maxX: 3.5, minZ: -12, maxZ: -8, label: "North Corridor East" },

  // --- South Power Room Outer Walls ---
  { minX: -10, maxX: -2.5, minZ: 11.5, maxZ: 12.5, label: "Power North Wall Left" },
  { minX: 2.5, maxX: 10, minZ: 11.5, maxZ: 12.5, label: "Power North Wall Right" },
  { minX: -10, maxX: 10, minZ: 25, maxZ: 26, label: "Power South Wall" },
  { minX: -10, maxX: -9, minZ: 12, maxZ: 26, label: "Power West Wall" },
  { minX: 9, maxX: 10, minZ: 12, maxZ: 26, label: "Power East Wall" },

  // --- South Corridor Walls ---
  { minX: -3.5, maxX: -2.5, minZ: 8, maxZ: 12, label: "South Corridor West" },
  { minX: 2.5, maxX: 3.5, minZ: 8, maxZ: 12, label: "South Corridor East" },

  // --- East Robotics Lab Outer Walls ---
  { minX: 11.5, maxX: 12.5, minZ: -9, maxZ: -2.5, label: "Robotics West Wall Top" },
  { minX: 11.5, maxX: 12.5, minZ: 2.5, maxZ: 9, label: "Robotics West Wall Bottom" },
  { minX: 25, maxX: 26, minZ: -9, maxZ: 9, label: "Robotics East Wall" },
  { minX: 12, maxX: 26, minZ: -9.5, maxZ: -8.5, label: "Robotics North Wall" },
  { minX: 12, maxX: 26, minZ: 8.5, maxZ: 9.5, label: "Robotics South Wall" },

  // --- East Corridor Walls ---
  { minX: 8, maxX: 12, minZ: -3.5, maxZ: -2.5, label: "East Corridor North" },
  { minX: 8, maxX: 12, minZ: 2.5, maxZ: 3.5, label: "East Corridor South" },

  // --- West MedBay Outer Walls ---
  { minX: -12.5, maxX: -11.5, minZ: -9, maxZ: -2.5, label: "MedBay East Wall Top" },
  { minX: -12.5, maxX: -11.5, minZ: 2.5, maxZ: 9, label: "MedBay East Wall Bottom" },
  { minX: -26, maxX: -25, minZ: -9, maxZ: 9, label: "MedBay West Wall" },
  { minX: -26, maxX: -12, minZ: -9.5, maxZ: -8.5, label: "MedBay North Wall" },
  { minX: -26, maxX: -12, minZ: 8.5, maxZ: 9.5, label: "MedBay South Wall" },

  // --- West Corridor Walls ---
  { minX: -12, maxX: -8, minZ: -3.5, maxZ: -2.5, label: "West Corridor North" },
  { minX: -12, maxX: -8, minZ: 2.5, maxZ: 3.5, label: "West Corridor South" },

  // --- Central Hall Diagonal Corner Barriers ---
  { minX: -9, maxX: -2.5, minZ: -9, maxZ: -8, label: "Central NW Wall" },
  { minX: 2.5, maxX: 9, minZ: -9, maxZ: -8, label: "Central NE Wall" },
  { minX: -9, maxX: -2.5, minZ: 8, maxZ: 9, label: "Central SW Wall" },
  { minX: 2.5, maxX: 9, minZ: 8, maxZ: 9, label: "Central SE Wall" },
  { minX: -9, maxX: -8, minZ: -8, maxZ: -2.5, label: "Central WN Wall" },
  { minX: -9, maxX: -8, minZ: 2.5, maxZ: 8, label: "Central WS Wall" },
  { minX: 8, maxX: 9, minZ: -8, maxZ: -2.5, label: "Central EN Wall" },
  { minX: 8, maxX: 9, minZ: 2.5, maxZ: 8, label: "Central ES Wall" },

  // --- Interior Obstacles / Console Furniture ---
  // Central Hall Hologram Table:
  { minX: -1.0, maxX: 1.0, minZ: -1.0, maxZ: 1.0, label: "Holo Globe Pedestal" },

  // Command Center Central Console:
  { minX: -2.5, maxX: 2.5, minZ: -21, maxZ: -18, label: "Command Main Console" },

  // Power Room Generator Core:
  { minX: -2.2, maxX: 2.2, minZ: 16.5, maxZ: 20.5, label: "Reactor Core" },

  // Robotics Lab Workbenches:
  { minX: 16, maxX: 21, minZ: -4, maxZ: -2, label: "Lab Workbench 1" },
  { minX: 16, maxX: 21, minZ: 2, maxZ: 4, label: "Lab Workbench 2" },

  // MedBay Diagnostic Beds:
  { minX: -21, maxX: -17, minZ: -4, maxZ: -1.5, label: "MedBay Bed 1" },
  { minX: -21, maxX: -17, minZ: 1.5, maxZ: 4, label: "MedBay Bed 2" },
];

/** Check if a circular bounding shape overlaps any obstacles */
export function checkCollision(x: number, z: number, radius = 0.5): boolean {
  for (const box of CAMPUS_WALLS) {
    // Find closest point on AABB to circle center
    const closestX = Math.max(box.minX, Math.min(x, box.maxX));
    const closestZ = Math.max(box.minZ, Math.min(z, box.maxZ));

    const distX = x - closestX;
    const distZ = z - closestZ;
    const distSq = distX * distX + distZ * distZ;

    if (distSq < radius * radius) {
      return true;
    }
  }
  return false;
}

/** Smooth collision response with wall-sliding and stuck-prevention escape */
export function resolveMovement(
  currentX: number,
  currentZ: number,
  targetX: number,
  targetZ: number,
  radius = 0.45
): { x: number; z: number } {
  // If current position is already inside or touching an obstacle, compute escape vector
  for (const box of CAMPUS_WALLS) {
    if (
      currentX >= box.minX - radius &&
      currentX <= box.maxX + radius &&
      currentZ >= box.minZ - radius &&
      currentZ <= box.maxZ + radius
    ) {
      const centerX = (box.minX + box.maxX) / 2;
      const centerZ = (box.minZ + box.maxZ) / 2;
      const pushX = currentX - centerX;
      let pushZ = currentZ - centerZ;
      if (Math.abs(pushX) < 0.001 && Math.abs(pushZ) < 0.001) {
        pushZ = 1; // Default push south if centered
      }
      const len = Math.hypot(pushX, pushZ);
      return {
        x: currentX + (pushX / len) * 0.2,
        z: currentZ + (pushZ / len) * 0.2,
      };
    }
  }

  // Try full step first
  if (!checkCollision(targetX, targetZ, radius)) {
    return { x: targetX, z: targetZ };
  }

  // Try sliding along X only
  if (!checkCollision(targetX, currentZ, radius)) {
    return { x: targetX, z: currentZ };
  }

  // Try sliding along Z only
  if (!checkCollision(currentX, targetZ, radius)) {
    return { x: currentX, z: targetZ };
  }

  // Blocked on both axes — stay in place
  return { x: currentX, z: currentZ };
}

/** Get room name from coordinates */
export function getCurrentRoomName(x: number, z: number): string {
  if (z <= -12) return "Command Center";
  if (z >= 12) return "Power & Reactor Room";
  if (x >= 12) return "Robotics Lab";
  if (x <= -12) return "Medical Bay";
  if (z >= -8 && z <= 8 && x >= -8 && x <= 8) return "Central Hall";
  if (z < -8) return "North Corridor";
  if (z > 8) return "South Corridor";
  if (x > 8) return "East Corridor";
  if (x < -8) return "West Corridor";
  return "KAIA Campus";
}
