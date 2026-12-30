import { useState } from "react";
import type { Bet, BettorId } from "../api/types";
import { firstName, otherSide, sidesLine, stageOf, statusLine, timeAgo, tokens } from "../bets";
import { Avatar } from "./Avatar";

interface Props {
  bet: Bet;
  me: BettorId;
  index: number;
  animate: boolean;
  busy: boolean;
  onAnswer: (bet: Bet, answer: "accept" | "reject") => void;
  onVote: (bet: Bet, winnerId: BettorId) => void;
  onCancel: (bet: Bet) => void;
}

export function BetCard({ bet, me, index, animate, busy, onAnswer, onVote, onCancel }: Props) {
  const friend = otherSide(bet, me);
  const stage = stageOf(bet, me);
  const [expanded, setExpanded] = useState(false);
  const [pick, setPick] = useState<BettorId | null>(null);
  const longDescription = (bet.description?.length ?? 0) > 140;

  return (
    <article className={`card bet stage-${stage} ${animate ? "enter" : ""}`} style={{ "--i": Math.min(index, 5) } as React.CSSProperties}
      aria-busy={busy}>
      <header className="row who">
        <Avatar bettor={friend} size={34} />
        <b className="who-name">{friend.displayName}</b>
        <span className="who-time">· {timeAgo(bet.createdAt)}</span>
      </header>

      <h3 className="bet-title"><a href={`#bet-${bet.id}`}>{bet.title}</a></h3>
      {bet.status !== "pending" && bet.status !== "rejected" && bet.status !== "cancelled" && <p className="sides">{sidesLine(bet, me)}</p>}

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
        <span className="pool num">{tokens(bet.wager)} each · pool {bet.wager * 2}</span>
        <span className="status"><span className="dot" aria-hidden="true" /><span className="truncate">{statusLine(bet, me)}</span></span>
      </div>

      {stage === "answer" && (
        <div className="row actions">
          <button className="btn primary" disabled={busy} onClick={() => onAnswer(bet, "accept")}>
            {busy ? <span className="spinner" aria-label="Working…" /> : <>Accept <span className="num">{bet.wager}</span></>}
          </button>
          <button className="btn secondary" disabled={busy} onClick={() => onAnswer(bet, "reject")}>Pass</button>
        </div>
      )}

      {stage === "sent" && (
        <div className="row actions">
          <button className="btn secondary" disabled={busy} onClick={() => onCancel(bet)}>
            {busy ? <span className="spinner" aria-label="Cancelling" /> : "Cancel bet"}
          </button>
        </div>
      )}

      {stage === "vote" && !pick && (
        <div className="vote">
          <div className="row actions">
            <button className="btn secondary" onClick={() => setPick(me)}>I won</button>
            <button className="btn secondary" onClick={() => setPick(friend.id)}>
              <span className="truncate">{firstName(friend)} won</span>
            </button>
          </div>
        </div>
      )}

      {stage === "vote" && pick && (
        <div className="vote confirm" role="group" aria-label="Confirm your vote">
          <span className="vote-q">Vote <b>{pick === me ? "you" : firstName(friend)}</b> won? You can't change it later.</span>
          <div className="row actions">
            <button className="btn primary" disabled={busy} onClick={() => onVote(bet, pick)}>
              {busy ? <span className="spinner" aria-label="Sending vote…" /> : "Confirm vote"}
            </button>
            <button className="btn secondary" disabled={busy} onClick={() => setPick(null)}>Cancel</button>
          </div>
        </div>
      )}
    </article>
  );
}
