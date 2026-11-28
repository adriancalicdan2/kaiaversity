import { doc, FieldPath, runTransaction, type DocumentReference } from "firebase/firestore";
import type { PlayerData, RoomData } from "./types";

export function isMeeting(status: RoomData["status"] | undefined) {
  return status === "MEETING" || status === "VOTING";
}

export async function castMeetingVote(
  roomRef: DocumentReference,
  meetingEndTime: number | undefined,
  playerId: string,
  targetId: string
) {
  await runTransaction(roomRef.firestore, async (tx) => {
    const room = (await tx.get(roomRef)).data() as RoomData | undefined;
    if (!room || !isMeeting(room.status) || room.meetingEndTime !== meetingEndTime) return;
    if (room.votes?.[playerId] || (meetingEndTime && Date.now() >= meetingEndTime)) return;
    tx.update(roomRef, new FieldPath("votes", playerId), targetId);
  });
}

export function getMeetingOutcome(players: PlayerData[], votes: Record<string, string>) {
  const alive = players.filter((player) => player.isAlive);
  const tally = new Map<string, number>();
  for (const voter of alive) {
    const target = votes[voter.id];
    if (target === "SKIP" || alive.some((player) => player.id === target)) {
      tally.set(target, (tally.get(target) ?? 0) + 1);
    }
  }

  const ranked = [...tally].sort((a, b) => b[1] - a[1]);
  const top = ranked[0];
  const ejected = top && top[1] !== ranked[1]?.[1]
    ? alive.find((player) => player.id === top[0])
    : undefined;
  const result = {
    ejectedPlayerId: ejected?.id ?? null,
    ejectedPlayerName: ejected?.name ?? null,
    ejectedPlayerRole: ejected?.role ?? null,
  };
  if (ejected) {
    const remaining = alive.filter((player) => player.id !== ejected.id);
    const mafia = remaining.filter((player) => player.role === "MAFIA").length;
    if (mafia === 0) {
      return {
        ...result,
        status: "GAME_OVER",
        winner: "AGENTS",
        winReason: "All Campus Infiltrators were discovered and ejected!",
      } as const;
    }
    if (mafia >= remaining.length - mafia) {
      return {
        ...result,
        status: "GAME_OVER",
        winner: "MAFIA",
        winReason: "Infiltrators have overpowered the campus guard!",
      } as const;
    }
  }
  return { ...result, status: "EJECTED", winner: null } as const;
}

export async function finishMeeting(
  roomRef: DocumentReference,
  meetingEndTime: number | undefined,
  players: PlayerData[]
) {
  return runTransaction(roomRef.firestore, async (tx) => {
    const room = (await tx.get(roomRef)).data() as RoomData | undefined;
    if (!room || !isMeeting(room.status) || room.meetingEndTime !== meetingEndTime) return;
    const votes = room.votes ?? {};
    const alive = players.filter((player) => player.isAlive);
    if (!alive.length) return;
    if (!alive.every((player) => votes[player.id]) && (!meetingEndTime || Date.now() < meetingEndTime)) return;

    const outcome = getMeetingOutcome(players, votes);
    if (outcome.ejectedPlayerId) {
      tx.update(doc(roomRef, "players", outcome.ejectedPlayerId), { isAlive: false });
    }
    tx.update(roomRef, outcome);
    return outcome.winner;
  });
}
