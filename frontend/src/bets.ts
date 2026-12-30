// What a bet means for the person looking at it.
import type { Bet, Bettor, BettorId } from "./api/types";

export type Stage = "answer" | "sent" | "vote" | "voted" | "won" | "lost" | "void" | "rejected" | "cancelled";
export type Tab = "move" | "live" | "waiting" | "done";

export function otherSide(bet: Bet, me: BettorId): Bettor {
  return bet.creator.id === me ? bet.opponent : bet.creator;
}

export function stageOf(bet: Bet, me: BettorId): Stage {
  switch (bet.status) {
    case "pending":
      return bet.opponent.id === me ? "answer" : "sent";
    case "active":
      return bet.myVote ? "voted" : "vote";
    case "settled":
      return bet.winnerId === me ? "won" : "lost";
    default:
      return bet.status;
  }
}

/** The tabs a bet shows in. A live bet you haven't voted on is in "Your move" and in "Live". */
export function tabsOf(stage: Stage): Tab[] {
  if (stage === "answer") return ["move"];
  if (stage === "vote") return ["move", "live"];
  if (stage === "voted") return ["live"];
  if (stage === "sent") return ["waiting"];
  return ["done"];
}

/** True when the bet waits on the person looking at it. */
export function needsMe(stage: Stage): boolean {
  return stage === "answer" || stage === "vote";
}

/** "1 token", "20 tokens". */
export function tokens(n: number): string {
  return `${n.toLocaleString("en-US")} ${n === 1 ? "token" : "tokens"}`;
}

/** First word of a display name, for short lines like "Jake won". */
export function firstName(bettor: Bettor): string {
  return bettor.displayName.trim().split(/\s+/)[0];
}

/** Who backs the title. The creator says it happens; the opponent says it doesn't. */
export function sidesLine(bet: Bet, me: BettorId): string {
  const name = firstName(otherSide(bet, me));
  return bet.creator.id === me ? `You say yes · ${name} says no` : `${name} says yes · you say no`;
}

export function statusLine(bet: Bet, me: BettorId): string {
  const name = firstName(otherSide(bet, me));
  switch (stageOf(bet, me)) {
    case "answer": return `${name} challenged you`;
    case "sent": return `Waiting for ${name} to accept`;
    case "vote": return "Your vote: who won?";
    case "voted": return `You voted. Waiting on ${name}`;
    case "won": return `You won ${tokens(bet.wager * 2)}`;
    case "lost": return `${name} won`;
    case "void": return "Votes didn't match. Wagers back";
    case "rejected": return `${name} said no`;
    case "cancelled": return bet.creator.id === me ? "You cancelled it. Wager back" : `${name} cancelled it`;
  }
}

export function timeAgo(iso: string, now = Date.now()): string {
  const minutes = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000));
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.round(hours / 24);
  return days === 1 ? "yesterday" : `${days} d`;
}

export const emptyLine: Record<Tab, string> = {
  move: "Nothing waiting on you.",
  live: "No live bets right now.",
  waiting: "No challenges waiting for an answer.",
  done: "Finished bets show up here.",
};
