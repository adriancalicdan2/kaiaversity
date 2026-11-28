export interface StationConfig {
  id: string;
  name: string;
  room: string;
  position: [number, number, number];
  type: "task" | "emergency" | "sabotage";
  taskId?: string;
  actionLabel: string;
}

export const CAMPUS_STATIONS: StationConfig[] = [
  {
    id: "station_emergency",
    name: "Central Emergency Alert Hub",
    room: "Central Hall",
    position: [0, 0.8, 0],
    type: "emergency",
    actionLabel: "Call Emergency Meeting",
  },
  {
    id: "station_audio_frequency",
    name: "Audio & Comms Console",
    room: "Command Center",
    position: [0, 0.6, -18.2],
    type: "task",
    taskId: "task_audio_frequency",
    actionLabel: "Calibrate Audio Console",
  },
  {
    id: "station_power_breakers",
    name: "Substation Circuit Breakers",
    room: "Power Room",
    position: [0, 0.6, 15.6],
    type: "task",
    taskId: "task_power_grid",
    actionLabel: "Reset Circuit Breakers",
  },
  {
    id: "station_id_gate",
    name: "RFID Student ID Gate Reader",
    room: "MedBay",
    position: [-16.2, 0.6, -2.8],
    type: "task",
    taskId: "task_id_scan",
    actionLabel: "Scan Student ID",
  },
  {
    id: "station_robotics_terminal",
    name: "Robotics Diagnostics Terminal",
    room: "Robotics Lab",
    position: [16.2, 0.6, -2.8],
    type: "task",
    taskId: "task_audio_frequency",
    actionLabel: "Access Diagnostics Terminal",
  },
];

export function findNearbyStation(
  playerX: number,
  playerZ: number,
  maxDistance = 2.4
): { station: StationConfig; distance: number } | null {
  let closest: StationConfig | null = null;
  let minDistance = maxDistance;

  for (const station of CAMPUS_STATIONS) {
    const dx = playerX - station.position[0];
    const dz = playerZ - station.position[2];
    const dist = Math.hypot(dx, dz);

    if (dist < minDistance) {
      minDistance = dist;
      closest = station;
    }
  }

  return closest ? { station: closest, distance: minDistance } : null;
}
