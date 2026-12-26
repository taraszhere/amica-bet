import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, type AmicaApi, type Bet, type Bettor, type BettorId, type CreateBetInput } from "../api/types";
import { emptyLine, needsMe, otherSide, stageOf, tabsOf, type Tab } from "../bets";
import { Avatar } from "../components/Avatar";
import { BetCard } from "../components/BetCard";
import { FriendsIcon, HomeIcon, LogoMark, PlusIcon, RetryIcon, StatsIcon } from "../components/Icons";
import { NewBetSheet } from "../components/NewBetSheet";
import { CardSkeleton, FriendSkeleton } from "../components/Skeletons";
import "./home.css";

type Load = "loading" | "error" | "ready";

const tabs: { id: Tab; label: string }[] = [
  { id: "move", label: "Your move" },
  { id: "live", label: "Live" },
  { id: "waiting", label: "Waiting" },
  { id: "done", label: "Done" },
];

export function Home({ api }: { api: AmicaApi }) {
  const me = api.me();
  const [load, setLoad] = useState<Load>("loading");
  const [bets, setBets] = useState<Bet[]>([]);
  const [friends, setFriends] = useState<Bettor[]>([]);
  const [balance, setBalance] = useState<number | null>(null);
  const [tab, setTab] = useState<Tab>("move");
  const [friendFilter, setFriendFilter] = useState<BettorId | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [busyBet, setBusyBet] = useState<string | null>(null);
  const [toast, setToast] = useState("");
  const firstLoad = useRef(true);
  const friendRow = useRef<HTMLDivElement>(null);

  const toastTimer = useRef(0);
  const showToast = useCallback((message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 2600);
  }, []);

  // Friends and balance load on their own, so they still show when the bets fail.
  const refresh = useCallback(async () => {
    api.listFriends().then(setFriends, () => {});
    api.getMyBalance().then(setBalance, () => {});
    setBets(await api.listMyBets());
  }, [api]);

  const loadAll = useCallback(() => {
    setLoad("loading");
    refresh().then(() => setLoad("ready"), () => setLoad("error"));
  }, [refresh]);

  useEffect(loadAll, [loadAll]);

  // The demo API settles a bet a moment after you vote; show it when it happens.
  useEffect(() => {
    const onChange = (e: Event) => { refresh(); showToast((e as CustomEvent<string>).detail); };
    addEventListener("demo:changed", onChange);
    return () => removeEventListener("demo:changed", onChange);
  }, [refresh, showToast]);

  // The authored moment: the friend row shrinks and fades as it scrolls under the header.
  useEffect(() => {
    const row = friendRow.current;
    if (!row || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const onScroll = () => row.style.setProperty("--fold", Math.min(1, scrollY / 110).toFixed(3));
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    return () => removeEventListener("scroll", onScroll);
  }, [load]);

  useEffect(() => { if (load === "ready") firstLoad.current = false; });

  async function act(bet: Bet, run: () => Promise<Bet>, done: (b: Bet) => string) {
    setBusyBet(bet.id);
    try {
      const updated = await run();
      await refresh();
      showToast(done(updated));
    } catch (e) {
      showToast(e instanceof ApiError ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusyBet(null);
    }
  }

  const onAnswer = (bet: Bet, answer: "accept" | "reject") =>
    act(bet, () => api.answerBet(bet.id, answer), (b) =>
      answer === "accept" ? `Bet on. ${b.wager} tokens held from each of you` : `You passed on ${otherSide(b, me).displayName}'s bet`);

  const onVote = (bet: Bet, winnerId: BettorId) =>
    act(bet, () => api.vote(bet.id, winnerId), (b) => `Vote in. Waiting on ${otherSide(b, me).displayName}`);

  async function onSend(input: CreateBetInput): Promise<string> {
    try {
      await api.createBet(input);
      await refresh();
      setSheetOpen(false);
      setTab("waiting");
      showToast(`Sent to ${friends.find((f) => f.id === input.opponentId)?.displayName}`);
      return "";
    } catch (e) {
      return e instanceof ApiError ? e.message : "Couldn't send. Try again.";
    }
  }

  const stageCount = (t: Tab) => bets.filter((b) => tabsOf(stageOf(b, me)).includes(t)).length;
  const waitingOnMe = new Set(bets.filter((b) => needsMe(stageOf(b, me))).map((b) => otherSide(b, me).id));
  const visible = bets.filter((b) => tabsOf(stageOf(b, me)).includes(tab) && (!friendFilter || otherSide(b, me).id === friendFilter));
  const filterName = friends.find((f) => f.id === friendFilter)?.displayName;

  return (
    <div className="home">
      <header className="topbar">
        <div className="brand"><LogoMark />AmicaBet</div>
        <div className="balance" aria-label={balance === null ? "Loading balance" : `Balance ${balance} tokens`}>
          {balance === null ? <span className="sk sk-on-ink" style={{ width: 34, height: 14 }} /> : <span className="num">{balance.toLocaleString("en-US")}</span>}
          <small>tokens</small>
        </div>
      </header>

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
            <button className="friend">
              <span className="ring"><span className="all add"><PlusIcon size={22} /></span></span>
              <span className="friend-name">Add friend</span>
            </button>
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
            <button className="btn primary" onClick={() => setSheetOpen(true)}>Make your first bet</button>
          </section>
        )}

        {load === "ready" && bets.length > 0 && visible.length === 0 && (
          <section className="state small">
            <p>{filterName ? `Nothing here with ${filterName}.` : emptyLine[tab]}</p>
            <button className="btn secondary" onClick={() => setSheetOpen(true)}>New bet</button>
          </section>
        )}

        {load === "ready" && visible.map((b, i) => (
          <BetCard key={b.id} bet={b} me={me} index={i} animate={firstLoad.current} busy={busyBet === b.id}
            onAnswer={onAnswer} onVote={onVote} />
        ))}
      </main>

      <nav className="bottombar" aria-label="Main">
        <button className="navitem" aria-current="page"><HomeIcon />Bets</button>
        <button className="navitem"><FriendsIcon />Friends</button>
        <button className="newbet" aria-label="New bet" onClick={() => setSheetOpen(true)} disabled={load !== "loading" && friends.length === 0}><PlusIcon /></button>
        <button className="navitem"><StatsIcon />Stats</button>
        <button className="navitem"><Avatar bettor={{ id: me, displayName: "You" }} size={24} />You</button>
      </nav>

      <NewBetSheet open={sheetOpen} friends={friends} friendsLoading={friends.length === 0 && load === "loading"} balance={balance ?? 0} startWith={friendFilter}
        onClose={() => setSheetOpen(false)} onSend={onSend} />

      <div className={`toast ${toast ? "show" : ""}`} role="status" aria-live="polite">{toast}</div>
    </div>
  );
}
