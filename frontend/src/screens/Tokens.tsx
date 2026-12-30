import { useCallback, useEffect, useRef, useState } from "react";
import { useShell } from "../app/shell";
import type { TokenTransaction } from "../api/types";
import { Avatar } from "../components/Avatar";
import { LogoMark, RetryIcon } from "../components/Icons";
import { ReasonBadge } from "../components/Tokens/ReasonBadge";
import { BalanceLine } from "../components/Tokens/BalanceLine";
import "./tokens.css";

type Load = "loading" | "error" | "ready";

// Every change to your own tokens, newest first. Only you can see it: the API takes
// the bettor from the login cookie, never from the page.
export function Tokens() {
  const { api, version } = useShell();
  const [load, setLoad] = useState<Load>("loading");
  const [rows, setRows] = useState<TokenTransaction[]>([]);
  const firstLoad = useRef(true);

  const loadAll = useCallback(() => {
    setLoad("loading");
    api.listMyTransactions().then((r) => { setRows(r); setLoad("ready"); }, () => setLoad("error"));
  }, [api]);

  useEffect(loadAll, [loadAll]);

  // Reload quietly when something changed elsewhere, such as a bet sent from the sheet.
  useEffect(() => {
    if (version > 0) api.listMyTransactions().then((r) => { setRows(r); setLoad("ready"); }, () => {});
  }, [version, api]);

  // The balance line draws in on the first load only; later reloads just update.
  useEffect(() => { if (load === "ready") firstLoad.current = false; });

  return (
    <main className="screen tokens-page" aria-busy={load === "loading"}>
      <header className="tk-head">
        <h1 className="screen-title">Tokens</h1>
        <p className="tk-lede">Every token in and out of your account. Only you can see this page.</p>
      </header>

      {load === "loading" && <TokensSkeleton />}
      {load === "error" && (
        <section className="tk-state">
          <h2>Couldn't load your tokens</h2>
          <p>Check your connection and try again.</p>
          <button className="btn secondary" onClick={loadAll}><RetryIcon />Try again</button>
        </section>
      )}
      {load === "ready" && rows.length === 0 && (
        <section className="tk-state">
          <h2>No token moves yet</h2>
          <p>When you make, accept or win a bet, it shows up here.</p>
        </section>
      )}
      {load === "ready" && rows.length > 0 && (
        <div className="tk-grid">
          <Summary rows={rows} draw={firstLoad.current} />
          <History rows={rows} />
        </div>
      )}
    </main>
  );
}

/** The balance now, a line of how it got there, and two facts that explain the gap from the start. */
function Summary({ rows, draw }: { rows: TokenTransaction[]; draw: boolean }) {
  const balance = rows[0].balanceAfter;
  const start = rows.filter((r) => r.reason === "start").reduce((sum, r) => sum + r.amount, 0);
  const held = heldInBets(rows);
  const sinceStart = balance + held - start;
  return (
    <section className="card tk-summary" aria-labelledby="tk-balance">
      <h2 id="tk-balance" className="tk-label">Balance</h2>
      <p className="tk-big"><span className="num">{fmt(balance)}</span><small>tokens</small></p>
      {rows.length > 1
        ? <BalanceLine points={[...rows].reverse().map((r) => r.balanceAfter)} start={start} draw={draw} />
        : <p className="tk-hint">Make or accept a bet, and a line of your balance shows up here.</p>}
      <dl className="tk-facts">
        <div>
          <dt><span className="tk-dot held" aria-hidden="true" />Held in bets</dt>
          <dd className="num">{fmt(held)}</dd>
        </div>
        <div>
          <dt><span className={`tk-dot ${sinceStart > 0 ? "up" : ""}`} aria-hidden="true" />Net from finished bets</dt>
          <dd className={`num ${sinceStart > 0 ? "up" : ""}`}>{signed(sinceStart)}</dd>
        </div>
      </dl>
    </section>
  );
}

/** The rows, grouped by day, newest first. */
function History({ rows }: { rows: TokenTransaction[] }) {
  const won = new Set(rows.filter((r) => r.reason === "win").map((r) => r.bet?.id));
  return (
    <section className="tk-history" aria-labelledby="tk-history-title">
      <h2 id="tk-history-title" className="section-title">History</h2>
      {byDay(rows).map(([day, dayRows]) => (
        <div key={day} className="tk-day">
          <h3 className="tk-day-title">{day}</h3>
          <ul className="card tk-list">
            {dayRows.map((row) => <Row key={row.id} row={row} won={won.has(row.bet?.id)} />)}
          </ul>
        </div>
      ))}
      <p className="tk-note">
        A wager leaves your balance when you make or accept a bet. It comes back if the bet is passed,
        cancelled or void. The winner gets both wagers.
      </p>
    </section>
  );
}

function Row({ row, won }: { row: TokenTransaction; won: boolean }) {
  const body = (
    <>
      <span className="tk-who">
        {row.bet ? <Avatar bettor={row.bet.friend} size={40} /> : <span className="tk-start"><LogoMark /></span>}
        <ReasonBadge reason={row.reason} />
      </span>
      <span className="tk-text">
        <span className="tk-what">{headline(row)}</span>
        <span className="tk-detail">{row.bet ? `“${row.bet.title}”` : startDetail(row.amount)}</span>
        <span className="tk-meta">
          {time(row.createdAt)}
          {row.reason === "wager" && row.bet && <span className={`tk-chip ${chipOf(row, won).tone}`}>{chipOf(row, won).text}</span>}
        </span>
      </span>
      <span className="tk-amount">
        <span className={`num ${row.amount > 0 ? "in" : ""}`}>{signed(row.amount)}</span>
        <small>Balance <span className="num">{fmt(row.balanceAfter)}</span></small>
      </span>
    </>
  );
  return (
    <li>
      {row.bet ? <a className="tk-row" href={`#bet-${row.bet.id}`}>{body}</a> : <div className="tk-row">{body}</div>}
    </li>
  );
}

/** The row's first line, from your side. */
function headline(row: TokenTransaction): string {
  const friend = row.bet?.friend.displayName ?? "";
  switch (row.reason) {
    case "start": return "Start tokens";
    case "wager": return `Wager on a bet with ${friend}`;
    case "win": return `You won against ${friend}`;
    case "refund":
      if (row.bet?.status === "rejected") return `${friend} passed. Wager back`;
      if (row.bet?.status === "cancelled") return `You cancelled. Wager back`;
      if (row.bet?.status === "void") return `Votes didn't match with ${friend}. Wager back`;
      return `Wager back from a bet with ${friend}`;
  }
}

/** Bettors who joined before the history existed start from their balance at that time. */
function startDetail(amount: number): string {
  return amount === 100 ? "Every bettor gets 100 on joining." : "Your balance when your token history began.";
}

/** Where a wager is now: still in play, won, lost, or given back. */
function chipOf(row: TokenTransaction, won: boolean): { text: string; tone: string } {
  switch (row.bet?.status) {
    case "pending": return { text: "Waiting for an answer", tone: "" };
    case "active": return { text: "Live", tone: "live" };
    case "settled": return won ? { text: "Won", tone: "won" } : { text: "Lost", tone: "" };
    default: return { text: "Given back", tone: "" };
  }
}

/** Wagers still out: bets that are waiting for an answer or live. */
function heldInBets(rows: TokenTransaction[]): number {
  return rows
    .filter((r) => r.reason === "wager" && (r.bet?.status === "pending" || r.bet?.status === "active"))
    .reduce((sum, r) => sum - r.amount, 0);
}

function byDay(rows: TokenTransaction[]): [string, TokenTransaction[]][] {
  const days = new Map<string, TokenTransaction[]>();
  for (const row of rows) {
    const day = dayLabel(row.createdAt);
    days.set(day, [...(days.get(day) ?? []), row]);
  }
  return [...days];
}

function dayLabel(iso: string): string {
  const date = new Date(iso);
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return "Today";
  if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
  const sameYear = date.getFullYear() === today.getFullYear();
  return date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", year: sameYear ? undefined : "numeric" });
}

const time = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const fmt = (n: number) => n.toLocaleString("en-US");
const signed = (n: number) => (n > 0 ? `+${fmt(n)}` : n < 0 ? `−${fmt(-n)}` : "0");

function TokensSkeleton() {
  return (
    <div className="tk-grid" aria-hidden="true">
      <div className="card tk-summary">
        <span className="sk" style={{ width: 64, height: 14 }} />
        <span className="sk" style={{ width: 150, height: 46 }} />
        <span className="sk" style={{ width: "100%", height: 96 }} />
        <span className="sk" style={{ width: "70%", height: 16 }} />
      </div>
      <div className="tk-history">
        <span className="sk" style={{ width: 110, height: 24 }} />
        <div className="card tk-list">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="tk-row">
              <span className="sk sk-circle" style={{ width: 40, height: 40 }} />
              <span className="tk-text"><span className="sk" style={{ width: "80%", height: 16 }} /><span className="sk" style={{ width: "55%", height: 14 }} /></span>
              <span className="sk" style={{ width: 40, height: 18 }} />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
