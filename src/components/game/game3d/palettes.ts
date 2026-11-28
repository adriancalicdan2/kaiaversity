export interface PlayerColorPalette {
  name: string;
  suit: string;
  helmet: string;
  arms: string;
  legs: string;
  visor: string;
  glow: string;
  thruster: string;
  aura: string;
  text: string;
}

export const PLAYER_PALETTES: PlayerColorPalette[] = [
  {
    name: "Cyan",
    suit: "#06b6d4",
    helmet: "#0891b2",
    arms: "#06b6d4",
    legs: "#0e7490",
    visor: "#67e8f9",
    glow: "#22d3ee",
    thruster: "#38bdf8",
    aura: "#06b6d4",
    text: "text-cyan-400",
  },
  {
    name: "Rose",
    suit: "#f43f5e",
    helmet: "#e11d48",
    arms: "#f43f5e",
    legs: "#be123c",
    visor: "#fda4af",
    glow: "#fb7185",
    thruster: "#fb7185",
    aura: "#f43f5e",
    text: "text-rose-400",
  },
  {
    name: "Amber",
    suit: "#f59e0b",
    helmet: "#d97706",
    arms: "#f59e0b",
    legs: "#b45309",
    visor: "#fde68a",
    glow: "#fbbf24",
    thruster: "#f97316",
    aura: "#f59e0b",
    text: "text-amber-400",
  },
  {
    name: "Emerald",
    suit: "#10b981",
    helmet: "#059669",
    arms: "#10b981",
    legs: "#047857",
    visor: "#6ee7b7",
    glow: "#34d399",
    thruster: "#2dd4bf",
    aura: "#10b981",
    text: "text-emerald-400",
  },
  {
    name: "Violet",
    suit: "#8b5cf6",
    helmet: "#7c3aed",
    arms: "#8b5cf6",
    legs: "#6d28d9",
    visor: "#c4b5fd",
    glow: "#a78bfa",
    thruster: "#ec4899",
    aura: "#8b5cf6",
    text: "text-violet-400",
  },
  {
    name: "Blue",
    suit: "#3b82f6",
    helmet: "#2563eb",
    arms: "#3b82f6",
    legs: "#1d4ed8",
    visor: "#93c5fd",
    glow: "#60a5fa",
    thruster: "#06b6d4",
    aura: "#3b82f6",
    text: "text-blue-400",
  },
  {
    name: "Orange",
    suit: "#f97316",
    helmet: "#ea580c",
    arms: "#f97316",
    legs: "#c2410c",
    visor: "#fed7aa",
    glow: "#fb923c",
    thruster: "#facc15",
    aura: "#f97316",
    text: "text-orange-400",
  },
  {
    name: "Teal",
    suit: "#14b8a6",
    helmet: "#0d9488",
    arms: "#14b8a6",
    legs: "#0f766e",
    visor: "#5eead4",
    glow: "#2dd4bf",
    thruster: "#38bdf8",
    aura: "#14b8a6",
    text: "text-teal-400",
  },
];

export function getPlayerPalette(playerId: string, index = 0): PlayerColorPalette {
  if (!playerId) return PLAYER_PALETTES[index % PLAYER_PALETTES.length];
  let hash = 0;
  for (let i = 0; i < playerId.length; i++) {
    hash = (hash << 5) - hash + playerId.charCodeAt(i);
    hash |= 0;
  }
  const positiveHash = Math.abs(hash);
  return PLAYER_PALETTES[positiveHash % PLAYER_PALETTES.length];
}
