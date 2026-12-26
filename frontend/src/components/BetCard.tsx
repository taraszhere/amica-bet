import { useState } from "react";
import type { Bet, BettorId } from "../api/types";
import { otherSide, stageOf, statusLine, timeAgo } from "../bets";
import { Avatar } from "./Avatar";

interface Props {
  bet: Bet;
  me: BettorId;
  index: number;
  animate: boolean;
  busy: boolean;
  onAnswer: (bet: Bet, answer: "accept" | "reject") => void;
  onVote: (bet: Bet, winnerId: BettorId) => void;
}

export function BetCard({ bet, me, index, animate, busy, onAnswer, onVote }: Props) {
  const friend = otherSide(bet, me);
  const stage = stageOf(bet, me);
  const [expanded, setExpanded] = useState(false);
  const longDescription = (bet.description?.length ?? 0) > 140;

  return (
    <article className={`card bet stage-${stage} ${animate ? "enter" : ""}`} style={{ "--i": Math.min(index, 5) } as React.CSSProperties}
      aria-busy={busy}>
      <header className="row who">
        <Avatar bettor={friend} size={34} />
        <span className="who-text"><b>{friend.displayName}</b><span> · {timeAgo(bet.createdAt)}</span></span>
      </header>

      <h3 className="bet-title">{bet.title}</h3>

      {bet.description && (
        <div>
          <p className={`bet-desc ${expanded ? "" : "clamp"}`}>{bet.description}</p>
          {longDescription && (
            <button className="link" onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
              {expanded ? "Less" : "More"}
            </button>
          )}
        </div>
      )}

      <div className="row meta">
        <span className="pool num">{bet.wager} each · pool {bet.wager * 2}</span>
        <span className="status"><span className="dot" aria-hidden="true" />{statusLine(bet, me)}</span>
      </div>

      {stage === "answer" && (
        <div className="row actions">
          <button className="btn primary" disabled={busy} onClick={() => onAnswer(bet, "accept")}>
            {busy ? <span className="spinner" aria-label="Working" /> : <>Accept <span className="num">{bet.wager}</span></>}
          </button>
          <button className="btn secondary" disabled={busy} onClick={() => onAnswer(bet, "reject")}>Pass</button>
        </div>
      )}

      {stage === "vote" && (
        <div className="row actions">
          <button className="btn primary" disabled={busy} onClick={() => onVote(bet, me)}>
            {busy ? <span className="spinner" aria-label="Working" /> : "I won"}
          </button>
          <button className="btn secondary" disabled={busy} onClick={() => onVote(bet, friend.id)}>
            <span className="truncate">{friend.displayName} won</span>
          </button>
        </div>
      )}
    </article>
  );
}
