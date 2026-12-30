// The buttons a bet shows on its own page. Same rules as the main screen's BetCard:
// one primary to accept, and two equal choices with a confirm step for the vote (a vote is final).
import { useState } from "react";
import type { Bet, BettorId } from "../../api/types";
import { firstName, otherSide, stageOf } from "../../bets";
import { tokens } from "./tokens";

interface Props {
  bet: Bet;
  me: BettorId;
  busy: boolean;
  onAnswer: (answer: "accept" | "reject") => void;
  onVote: (winnerId: BettorId) => void;
  onCancel: () => void;
}

export function BetActions({ bet, me, busy, onAnswer, onVote, onCancel }: Props) {
  const friend = otherSide(bet, me);
  const stage = stageOf(bet, me);
  const [pick, setPick] = useState<BettorId | null>(null);

  if (stage === "answer") {
    return (
      <div className="bd-actions">
        <p className="bd-ask">{firstName(friend)} wants to bet you <b className="num">{tokens(bet.wager)}</b>.</p>
        <div className="row actions">
          <button className="btn primary" disabled={busy} onClick={() => onAnswer("accept")}>
            {busy ? <span className="spinner" aria-label="Working…" /> : <span className="num">Accept {tokens(bet.wager)}</span>}
          </button>
          <button className="btn secondary" disabled={busy} onClick={() => onAnswer("reject")}>Pass</button>
        </div>
      </div>
    );
  }

  // Only the creator sees a sent bet, and can take it back until the friend answers.
  if (stage === "sent") {
    return (
      <div className="bd-actions">
        <p className="bd-ask">Changed your mind? Cancel it and get your <b className="num">{tokens(bet.wager)}</b> back.</p>
        <div className="row actions">
          <button className="btn secondary" disabled={busy} onClick={onCancel}>
            {busy ? <span className="spinner" aria-label="Cancelling" /> : "Cancel bet"}
          </button>
        </div>
      </div>
    );
  }

  if (stage !== "vote") return null;

  if (!pick) {
    return (
      <div className="bd-actions" role="group" aria-labelledby="bd-who-won">
        <p className="bd-ask" id="bd-who-won"><b>Who won?</b></p>
        <div className="row actions">
          <button className="btn secondary" onClick={() => setPick(me)}>I won</button>
          <button className="btn secondary" onClick={() => setPick(friend.id)}>
            <span className="truncate">{firstName(friend)} won</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bd-actions vote confirm" role="group" aria-label="Confirm your vote">
      <span className="vote-q">Vote <b>{pick === me ? "you" : firstName(friend)}</b> won? You can't change it later.</span>
      <div className="row actions">
        <button className="btn primary" disabled={busy} onClick={() => onVote(pick)}>
          {busy ? <span className="spinner" aria-label="Sending vote" /> : "Confirm vote"}
        </button>
        <button className="btn secondary" disabled={busy} onClick={() => setPick(null)}>Cancel</button>
      </div>
    </div>
  );
}
