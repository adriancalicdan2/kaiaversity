export type Role = "MAFIA" | "AGENT";

export type GameStatus =
  | "LOBBY"
  | "REVEAL"
  | "PLAYING"
  | "MEETING"
  | "VOTING"
  | "EJECTED"
  | "GAME_OVER";

export interface TaskDefinition {
  id: string;
  name: string;
  location: string;
  description: string;
  type: "id_scan" | "frequency" | "power_grid";
}

export interface SabotageState {
  active: boolean;
  type: "COMMUNICATIONS" | "POWER_OUTAGE";
  deadline: number; // Unix timestamp in ms
  resolvedBy?: string[];
}

export interface PlayerData {
  id: string;
  name: string;
  role?: Role;
  isAlive: boolean;
  mic: boolean;
  isSpeaking?: boolean;
  taskIds?: string[];
  completedTasks?: string[];
  emergencyMeetingsLeft: number;
  avatar?: string;
  joinedAt?: number;
  x?: number;
  z?: number;
  rotationY?: number;
  currentRoom?: string;
}

export interface RoomData {
  hostId: string;
  status: GameStatus;
  createdAt: number;
  meetingCallerId?: string | null;
  meetingCallerName?: string | null;
  meetingEndTime?: number; // Unix timestamp in ms
  reportedBodyId?: string | null;
  reportedBodyName?: string | null;
  votes?: Record<string, string>; // voterId -> targetPlayerId | "SKIP"
  ejectedPlayerId?: string | null;
  ejectedPlayerName?: string | null;
  ejectedPlayerRole?: Role | null;
  winner?: "AGENTS" | "MAFIA" | null;
  winReason?: string | null;
  sabotage?: SabotageState | null;
  lastSabotageAt?: number; // Unix timestamp ms — for cooldown enforcement
  totalTasksRequired?: number;
  totalTasksDone?: number;
}

export interface VoiceSignal {
  from: string;
  to: string;
  type: "offer" | "answer" | "candidate";
  sdp?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
  timestamp: number;
}

export const CAMPUS_TASKS: TaskDefinition[] = [
  {
    id: "task_id_scan",
    name: "Scan ZAIA Student ID",
    location: "Campus Gate Reader",
    description: "Hold your Student ID against the RFID scanner until authorized.",
    type: "id_scan",
  },
  {
    id: "task_audio_frequency",
    name: "Calibrate Stage Audio Console",
    location: "KAIA Main Auditorium",
    description: "Tune the audio oscillator slider to align with the concert frequency.",
    type: "frequency",
  },
  {
    id: "task_power_grid",
    name: "Reset Campus Circuit Breakers",
    location: "Electrical Substation",
    description: "Align and engage the 4 backup power switches to stabilize voltage.",
    type: "power_grid",
  },
];
