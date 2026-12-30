import { useCallback, useEffect, useRef, useState } from "react";
import { useShell } from "../app/shell";
import { ApiError, type Bet, type Bettor, type BettorId } from "../api/types";
import { emptyLine, needsMe, otherSide, stageOf, tabsOf, tokens, type Tab } from "../bets";
import { Avatar } from "../components/Avatar";
import { BetCard } from "../components/BetCard";
import { PlusIcon, RetryIcon } from "../components/Icons";
import { CardSkeleton, FriendSkeleton } from "../components/Skeletons";
import "./home.css";

type Load = "loading" | "error" | "ready";

const tabs: { id: Tab; label: string }[] = [
  { id: "move", label: "Your move" },
  { id: "live", label: "Live" },
  { id: "waiting", label: "Waiting" },
  { id: "done", label: "Done" },
];

export function Home() {
  const { api, version, changed, openNewBet, toast: showToast } = useShell();
  const me = api.me();
  const [load, setLoad] = useState<Load>("loading");
  const [bets, setBets] = useState<Bet[]>([]);
  const [friends, setFriends] = useState<Bettor[]>([]);
  const [tab, setTab] = useState<Tab>("move");
  const [friendFilter, setFriendFilter] = useState<BettorId | null>(null);
  const [busyBet, setBusyBet] = useState<string | null>(null);
  const firstLoad = useRef(true);
  const friendRow = useRef<HTMLDivElement>(null);

  // Friends load on their own, so they still show when the bets fail.
  const refresh = useCallback(async () => {
    api.listFriends().then(setFriends, () => {});
    setBets(await api.listMyBets());
  }, [api]);

  const loadAll = useCallback(() => {
    setLoad("loading");
    refresh().then(() => setLoad("ready"), () => setLoad("error"));
  }, [refresh]);

  useEffect(loadAll, [loadAll]);

  // Reload quietly when something changed elsewhere, such as a bet sent from the sheet.
  useEffect(() => { if (version > 0) refresh().then(() => setLoad("ready"), () => {}); }, [version, refresh]);

  // The authored moment: the friend row shrinks and fades as it scrolls under the header.
  useEffect(() => {
    const row = friendRow.current;
    if (!row || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Set opacity and transform on the row itself, once per frame (no CSS variable recalc).
    let frame = 0;
    const apply = () => {
      frame = 0;
      const fold = Math.min(1, scrollY / 110);
      row.style.opacity = String(1 - fold);
      row.style.transform = `scale(${1 - fold * 0.3})`;
      row.style.visibility = fold === 1 ? "hidden" : "";
    };
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(apply); };
    apply();
    addEventListener("scroll", onScroll, { passive: true });
    return () => { removeEventListener("scroll", onScroll); cancelAnimationFrame(frame); };
  }, [load]);

  useEffect(() => { if (load === "ready") firstLoad.current = false; });

  async function act(bet: Bet, run: () => Promise<Bet>, done: (b: Bet) => string) {
    setBusyBet(bet.id);
    try {
      const updated = await run();
      changed();
      showToast(done(updated));
    } catch (e) {
      showToast(e instanceof ApiError ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusyBet(null);
    }
  }

  const onAnswer = (bet: Bet, answer: "accept" | "reject") =>
    act(bet, () => api.answerBet(bet.id, answer), (b) =>
      answer === "accept" ? `Bet on. ${tokens(b.wager)} held from each of you` : `You passed on ${otherSide(b, me).displayName}'s bet`);

  const onVote = (bet: Bet, winnerId: BettorId) =>
    act(bet, () => api.vote(bet.id, winnerId), (b) => `Vote in. Waiting on ${otherSide(b, me).displayName}`);

  const onCancel = (bet: Bet) =>
    act(bet, () => api.cancelBet(bet.id), (b) => `Bet cancelled. ${tokens(b.wager)} back`);

  const stageCount = (t: Tab) => bets.filter((b) => tabsOf(stageOf(b, me)).includes(t)).length;
  const waitingOnMe = new Set(bets.filter((b) => needsMe(stageOf(b, me))).map((b) => otherSide(b, me).id));
  const visible = bets.filter((b) => tabsOf(stageOf(b, me)).includes(tab) && (!friendFilter || otherSide(b, me).id === friendFilter));
  const filterName = friends.find((f) => f.id === friendFilter)?.displayName;

  return (
    <div className="home">
      <h1 className="visually-hidden">Your bets</h1>
      <div className="friend-row" ref={friendRow} role="toolbar" aria-label="Filter by friend">
        {load === "loading" && Array.from({ length: 5 }, (_, i) => <FriendSkeleton key={i} />)}
        {load !== "loading" && (
          <>
            <button className="friend" aria-pressed={!friendFilter} onClick={() => setFriendFilter(null)}>
              <span className="ring"><span className="all">All</span></span>
              <span className="friend-name">Everyone</span>
            </button>
            {friends.map((f) => (
              <button key={f.id} className="friend" aria-pressed={friendFilter === f.id}
                aria-label={`${f.displayName}${waitingOnMe.has(f.id) ? ", has a challenge for you" : ""}`}
                onClick={() => setFriendFilter(friendFilter === f.id ? null : f.id)}>
                <span className={`ring ${waitingOnMe.has(f.id) ? "hot" : ""}`}><Avatar bettor={f} size={58} /></span>
                <span className="friend-name">{f.displayName}</span>
              </button>
            ))}
            <a className="friend" href="#friends">
              <span className="ring"><span className="all add"><PlusIcon size={22} /></span></span>
              <span className="friend-name">Add friend</span>
            </a>
          </>
        )}
      </div>

      <nav className="tabs" role="tablist" aria-label="Bets by status">
        {tabs.map((t) => (
          <button key={t.id} role="tab" className="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>
            {t.label}
            {t.id === "move" && <span className={`badge num ${load === "ready" && stageCount("move") > 0 ? "" : "empty"}`}>{load === "ready" ? stageCount("move") : ""}</span>}
          </button>
        ))}
      </nav>

      <main className="feed" aria-live="polite" aria-busy={load === "loading"}>
        {load === "loading" && <><CardSkeleton /><CardSkeleton /></>}

        {load === "error" && (
          <section className="state">
            <h2>Couldn't load your bets</h2>
            <p>Check your connection and try again.</p>
            <button className="btn secondary" onClick={loadAll}><RetryIcon />Try again</button>
          </section>
        )}

        {load === "ready" && bets.length === 0 && (
          <section className="state">
            <h2>No bets yet</h2>
            <p>Challenge a friend to something you both care about. They accept, you both vote, the winner takes the pool.</p>
            {friends.length > 0
              ? <button className="btn primary" onClick={() => openNewBet(friendFilter ?? undefined)}>Make your first bet</button>
              : <a className="btn primary" href="#friends">Add a friend first</a>}
          </section>
        )}

        {load === "ready" && bets.length > 0 && visible.length === 0 && (
          <section className="state small">
            <p>{filterName ? `Nothing here with ${filterName}.` : emptyLine[tab]}</p>
            <button className="btn secondary" onClick={() => openNewBet(friendFilter ?? undefined)}>New bet</button>
          </section>
        )}

        {load === "ready" && visible.map((b, i) => (
          <BetCard key={b.id} bet={b} me={me} index={i} animate={firstLoad.current} busy={busyBet === b.id}
            onAnswer={onAnswer} onVote={onVote} onCancel={onCancel} />
        ))}
      </main>

    </div>
  );
}
