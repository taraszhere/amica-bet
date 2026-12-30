import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ApiError, type AmicaApi, type Bettor, type BettorId, type CreateBetInput } from "../api/types";
import { Avatar } from "../components/Avatar";
import { FriendsIcon, HomeIcon, LogoMark, PlusIcon, RetryIcon, StatsIcon } from "../components/Icons";
import { NewBetSheet } from "../components/NewBetSheet";
import { href, type Route } from "./routes";
import { ShellContext, type Shell } from "./shell";
import "./shell.css";

interface Props {
  api: AmicaApi;
  route: Route;
  children: ReactNode;
}

/** Header with the balance, bottom bar, new-bet sheet and toast: the frame around every signed-in screen. */
export function AppShell({ api, route, children }: Props) {
  const [balance, setBalance] = useState<number | null>(null);
  const [balanceFailed, setBalanceFailed] = useState(false);
  const [friends, setFriends] = useState<Bettor[] | null>(null);
  const [version, setVersion] = useState(0);
  const [sheet, setSheet] = useState<{ open: boolean; friendId: BettorId | null }>({ open: false, friendId: null });
  const [message, setMessage] = useState("");
  const timer = useRef(0);

  const toast = useCallback((text: string) => {
    setMessage(text);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setMessage(""), 2600);
  }, []);

  // The balance also tells who is signed in (api.me()), which every screen needs.
  useEffect(() => {
    setBalanceFailed(false);
    api.getMyBalance().then(setBalance, () => setBalanceFailed(true));
    api.listFriends().then(setFriends, () => {});
  }, [api, version]);

  // The demo API settles a bet a moment after you vote; show it when it happens.
  useEffect(() => {
    const onChange = (e: Event) => { setVersion((v) => v + 1); toast((e as CustomEvent<string>).detail); };
    addEventListener("demo:changed", onChange);
    return () => removeEventListener("demo:changed", onChange);
  }, [toast]);

  const shell: Shell = useMemo(() => ({
    api,
    version,
    changed: () => setVersion((v) => v + 1),
    openNewBet: (friendId?: BettorId) => setSheet({ open: true, friendId: friendId ?? null }),
    toast,
  }), [api, version, toast]);

  async function send(input: CreateBetInput): Promise<string> {
    try {
      await api.createBet(input);
      setSheet({ open: false, friendId: null });
      shell.changed();
      toast(`Sent to ${friends?.find((f) => f.id === input.opponentId)?.displayName}`);
      if (route.name !== "bets") location.hash = href({ name: "bets" });
      return "";
    } catch (e) {
      return e instanceof ApiError ? e.message : "Couldn't send. Try again.";
    }
  }

  const tab = (name: Route["name"], label: string, icon: ReactNode) => (
    <a className="navitem" href={href({ name } as Route)} aria-current={route.name === name ? "page" : undefined}>{icon}{label}</a>
  );

  return (
    <ShellContext.Provider value={shell}>
      <div className="shell">
        <a className="skip-link" href="#main" onClick={(e) => { e.preventDefault(); document.getElementById("main")?.focus(); }}>Skip to content</a>
        <header className="topbar">
          <a className="brand" href={href({ name: "bets" })} translate="no"><LogoMark />AmicaBet</a>
          <a className="balance" href={href({ name: "tokens" })} aria-current={route.name === "tokens" ? "page" : undefined}
            aria-label={balance === null ? "Loading balance" : `Balance ${balance} tokens. See your token history`}>
            {balance === null ? <span className="sk sk-on-ink" style={{ width: 34, height: 14 }} /> : <span className="num">{balance.toLocaleString("en-US")}</span>}
            <small>tokens</small>
          </a>
        </header>

        <div id="main" tabIndex={-1}>
          {api.me() ? children : balanceFailed ? (
            <section className="state">
              <h2>Couldn't reach AmicaBet</h2>
              <p>Check your connection and try again.</p>
              <button className="btn secondary" onClick={shell.changed}><RetryIcon />Try again</button>
            </section>
          ) : null}
        </div>

        <nav className="bottombar" aria-label="Main">
          {tab("bets", "Bets", <HomeIcon />)}
          {tab("friends", "Friends", <FriendsIcon />)}
          <button className="newbet" aria-label="New bet" onClick={() => shell.openNewBet()} disabled={friends !== null && friends.length === 0}><PlusIcon /></button>
          {tab("stats", "Stats", <StatsIcon />)}
          {tab("you", "You", <Avatar bettor={{ id: api.me() || "me", displayName: "You" }} size={24} />)}
        </nav>

        <NewBetSheet open={sheet.open} friends={friends ?? []} friendsLoading={friends === null} balance={balance ?? 0}
          startWith={sheet.friendId} onClose={() => setSheet({ open: false, friendId: null })} onSend={send} />

        <div className={`toast ${message ? "show" : ""}`} role="status" aria-live="polite">{message}</div>
      </div>
    </ShellContext.Provider>
  );
}
