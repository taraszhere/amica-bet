import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useShell } from "../app/shell";
import { ApiError } from "../api/types";
import { Avatar } from "../components/Avatar";
import { FriendsIcon, HistoryIcon, RetryIcon, StatsIcon } from "../components/Icons";
import { ChevronIcon, FriendStep, HoldStep, VoteStep, WriteStep } from "../components/You/StepIcons";
import "./you.css";

type Load = "loading" | "error" | "ready";

interface Tokens {
  balance: number;
  held: number;
  liveBets: number;
}

const steps: { icon: ReactNode; title: string; text: string }[] = [
  { icon: <FriendStep />, title: "Add a friend", text: "Find them by email and send a request. You can bet once they accept." },
  { icon: <WriteStep />, title: "Make a bet", text: "Give it a title, add details if you like, and pick a wager in tokens." },
  { icon: <HoldStep />, title: "They accept or pass", text: "When they accept, the app holds the wager from each of you." },
  { icon: <VoteStep />, title: "You both vote", text: "After the event, each of you picks the winner. Same pick: the winner takes the pool. Different picks: the bet is void and you both get your wager back." },
];

const format = (n: number) => n.toLocaleString("en-US");

export function You() {
  const { api, version, toast } = useShell();
  const [load, setLoad] = useState<Load>("loading");
  const [tokens, setTokens] = useState<Tokens>({ balance: 0, held: 0, liveBets: 0 });
  const [leaving, setLeaving] = useState(false);

  // The balance and the held tokens show together, so they load together.
  const refresh = useCallback(async () => {
    const [balance, bets] = await Promise.all([api.getMyBalance(), api.listMyBets()]);
    const live = bets.filter((b) => b.status === "active");
    setTokens({ balance, held: live.reduce((sum, b) => sum + b.wager, 0), liveBets: live.length });
  }, [api]);

  const loadAll = useCallback(() => {
    setLoad("loading");
    refresh().then(() => setLoad("ready"), () => setLoad("error"));
  }, [refresh]);

  useEffect(loadAll, [loadAll]);

  // Reload quietly when something changed elsewhere, such as a bet sent from the sheet.
  useEffect(() => { if (version > 0) refresh().then(() => setLoad("ready"), () => {}); }, [version, refresh]);

  async function logOut() {
    setLeaving(true);
    try {
      await api.logout();
      location.hash = "#login";
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Couldn't log out. Try again.");
      setLeaving(false);
    }
  }

  return (
    <main className="screen you">
      <header className="you-head">
        <Avatar bettor={{ id: api.me() || "me", displayName: "You" }} size={52} />
        <h1 className="screen-title">You</h1>
      </header>

      <div className="you-grid">
          <section className="card tokens" aria-labelledby="tokens-title" aria-live="polite" aria-busy={load === "loading"}>
            <h2 id="tokens-title" className="tokens-label">Your tokens</h2>
            {load === "loading" && <TokensSkeleton />}
            {load === "error" && (
              <div className="tokens-error">
                <p className="tokens-error-title">Couldn't load your tokens</p>
                <p>Check your connection and try again.</p>
                <button className="btn secondary" onClick={loadAll}><RetryIcon />Try again</button>
              </div>
            )}
            {load === "ready" && <TokenSplit tokens={tokens} />}
            <p className="tokens-note">Everyone starts with 100 tokens. Tokens have no money value and can't be bought.</p>
          </section>

          <nav className="card links" aria-label="More about you">
            <a className="link-row" href="#tokens"><span className="link-icon"><HistoryIcon /></span>Token history<ChevronIcon /></a>
            <a className="link-row" href="#stats"><span className="link-icon"><StatsIcon /></span>See your stats<ChevronIcon /></a>
            <a className="link-row" href="#friends"><span className="link-icon"><FriendsIcon /></span>Friends<ChevronIcon /></a>
          </nav>

        <section className="how" aria-labelledby="how-title">
          <h2 id="how-title" className="section-title">How a bet works</h2>
          <ol className="steps-list">
            {steps.map((s, i) => (
              <li key={s.title} className="step">
                <span className="step-icon">{s.icon}</span>
                <div>
                  <h3><span className="step-num num">{i + 1}.</span> {s.title}</h3>
                  <p>{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <button className="btn secondary logout" onClick={logOut} disabled={leaving} aria-busy={leaving}>
          {leaving ? <span className="spinner" aria-label="Logging out" /> : "Log out"}
        </button>
      </div>
    </main>
  );
}

/** What you can bet now, what live bets hold, and a bar that shows the split. */
function TokenSplit({ tokens }: { tokens: Tokens }) {
  const { balance, held, liveBets } = tokens;
  const total = balance + held;
  const share = total === 0 ? 1 : balance / total;
  return (
    <>
      <p className="tokens-big">
        <span className="num">{format(balance)}</span>
        <small>tokens to bet</small>
      </p>
      {/* The authored moment: the bar grows to the share you can still bet. */}
      <div className="split" aria-hidden="true"><span className="split-free" style={{ transform: `scaleX(${share})` }} /></div>
      <p className="tokens-held">
        <span className={`held-dot ${held === 0 ? "none" : ""}`} aria-hidden="true" />
        <span>
          {held === 0
            ? "Nothing held right now. Accepted bets hold their wager here."
            : <><b className="num">{format(held)} tokens</b> held in {liveBets} live {liveBets === 1 ? "bet" : "bets"}</>}
        </span>
      </p>
    </>
  );
}

function TokensSkeleton() {
  return (
    <div className="tokens-skeleton" aria-hidden="true">
      <span className="sk" style={{ width: 132, height: 46 }} />
      <span className="sk" style={{ width: "100%", height: 10, borderRadius: 999 }} />
      <span className="sk" style={{ width: 210, height: 16 }} />
    </div>
  );
}
