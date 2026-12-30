import { useCallback, useEffect, useRef, useState } from "react";
import { useShell } from "../app/shell";
import { ApiError, type Bet, type Bettor, type BettorId } from "../api/types";
import { otherSide, stageOf, statusLine, timeAgo } from "../bets";
import { Avatar } from "../components/Avatar";
import { RetryIcon } from "../components/Icons";
import { BetActions } from "../components/BetDetail/BetActions";
import { BetDetailSkeleton } from "../components/BetDetail/BetDetailSkeleton";
import { BackIcon } from "../components/BetDetail/icons";
import { Timeline } from "../components/BetDetail/Timeline";
import { tokens } from "../components/BetDetail/tokens";
import "./bet-detail.css";

type Load = { state: "loading" } | { state: "ready"; bet: Bet } | { state: "error"; notFound: boolean };

/** Everything about one bet: the terms, who says what, what happened, and the next step. */
export function BetDetail({ betId }: { betId: string }) {
  const { api, version, changed, toast } = useShell();
  const me = api.me();
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [busy, setBusy] = useState(false);
  // The face-off animates only the first time a bet appears, not on quiet reloads.
  const entered = useRef(false);

  const fetchBet = useCallback(() =>
    api.getBet(betId).then(
      (bet) => setLoad({ state: "ready", bet }),
      (e) => setLoad({ state: "error", notFound: e instanceof ApiError && e.name === "NotFound" })),
  [api, betId]);

  const loadFresh = useCallback(() => {
    entered.current = false;
    setLoad({ state: "loading" });
    fetchBet();
  }, [fetchBet]);

  useEffect(loadFresh, [loadFresh]);

  // Reload quietly when something changed, such as the friend's vote settling the bet.
  useEffect(() => { if (version > 0) fetchBet(); }, [version, fetchBet]);

  useEffect(() => { if (load.state === "ready") entered.current = true; });

  async function act(run: () => Promise<Bet>, done: (b: Bet) => string) {
    setBusy(true);
    try {
      const bet = await run();
      setLoad({ state: "ready", bet });
      changed();
      toast(done(bet));
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  const onAnswer = (answer: "accept" | "reject") =>
    act(() => api.answerBet(betId, answer), (b) =>
      answer === "accept" ? `Bet on. ${tokens(b.wager)} held from each of you` : `You passed on ${otherSide(b, me).displayName}'s bet`);

  const onVote = (winnerId: BettorId) =>
    act(() => api.vote(betId, winnerId), (b) => `Vote in. Waiting on ${otherSide(b, me).displayName}`);

  const onCancel = () =>
    act(() => api.cancelBet(betId), (b) => `Bet cancelled. ${tokens(b.wager)} back`);

  return (
    <main className="screen bd" aria-busy={load.state === "loading"}>
      <a className="bd-back" href="#bets"><BackIcon />Bets</a>

      {load.state === "loading" && <BetDetailSkeleton />}

      {load.state === "error" && (load.notFound ? (
        <section className="bd-state">
          <h1>Can't find this bet</h1>
          <p>This bet doesn't exist, or it isn't one of yours.</p>
          <a className="btn secondary" href="#bets">Back to bets</a>
        </section>
      ) : (
        <section className="bd-state">
          <h1>Couldn't load this bet</h1>
          <p>Check your connection and try again.</p>
          <button className="btn secondary" onClick={loadFresh}><RetryIcon />Try again</button>
        </section>
      ))}

      {load.state === "ready" && (
        <BetView bet={load.bet} me={me} animate={!entered.current} busy={busy} onAnswer={onAnswer} onVote={onVote} onCancel={onCancel} />
      )}
    </main>
  );
}

interface ViewProps {
  bet: Bet;
  me: BettorId;
  animate: boolean;
  busy: boolean;
  onAnswer: (answer: "accept" | "reject") => void;
  onVote: (winnerId: BettorId) => void;
  onCancel: () => void;
}

function BetView({ bet, me, animate, busy, onAnswer, onVote, onCancel }: ViewProps) {
  const friend = otherSide(bet, me);
  const stage = stageOf(bet, me);
  const iCreated = bet.creator.id === me;

  return (
    <div className={`bd-layout stage-${stage} ${animate ? "enter" : ""}`}>
      <div className="bd-main">
        <section className="card bd-hero" aria-labelledby="bd-title">
          <p className="status"><span className="dot" aria-hidden="true" /><span>{statusLine(bet, me)}</span></p>
          <h1 className="bd-title" id="bd-title">{bet.title}</h1>
          <p className="bd-by">
            <span className="truncate">{iCreated ? "Your bet" : `${bet.creator.displayName}'s bet`}</span>
            <time className="bd-when" dateTime={bet.createdAt}>· {timeAgo(bet.createdAt)}</time>
          </p>
          {bet.description && <p className="bd-desc">{bet.description}</p>}

          <div className="bd-faceoff">
            <Side bettor={{ ...bet.creator, displayName: iCreated ? "You" : bet.creator.displayName }} says="yes" won={bet.winnerId === bet.creator.id} />
            <div className="bd-pool">
              <span className="visually-hidden">{tokens(bet.wager)} each · pool {bet.wager * 2}</span>
              <span aria-hidden="true" className="bd-pool-label">pool</span>
              <b aria-hidden="true" className="bd-pool-num num">{bet.wager * 2}</b>
              <span aria-hidden="true" className="bd-pool-label num">{tokens(bet.wager)} each</span>
            </div>
            <Side bettor={{ ...bet.opponent, displayName: iCreated ? friend.displayName : "You" }} says="no" won={bet.winnerId === bet.opponent.id} />
          </div>

          <BetActions bet={bet} me={me} busy={busy} onAnswer={onAnswer} onVote={onVote} onCancel={onCancel} />
        </section>
      </div>

      <section className="card bd-history" aria-labelledby="bd-history-title">
        <h2 className="bd-history-title" id="bd-history-title">What happened</h2>
        <Timeline bet={bet} me={me} />
      </section>
    </div>
  );
}

/** One person in the face-off. The creator backs the title ("says yes"); the opponent says no. */
function Side({ bettor, says, won }: { bettor: Bettor; says: "yes" | "no"; won: boolean }) {
  return (
    <div className={`bd-side ${says} ${won ? "won" : ""}`}>
      <span className="bd-ring">
        <Avatar bettor={bettor} size={60} />
        {won && <span className="bd-won">Won</span>}
      </span>
      <b className="bd-side-name truncate" title={bettor.displayName}>{bettor.displayName}</b>
      <span className="bd-says">says {says}</span>
    </div>
  );
}
