import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useShell } from "../app/shell";
import type { MyStats } from "../api/types";
import { Avatar } from "../components/Avatar";
import { RetryIcon } from "../components/Icons";
import "./stats.css";

type Load = "loading" | "error" | "ready";
type HeadToHead = MyStats["headToHead"][number];

// Your own stats, read top to bottom like a short report, not a dashboard.
export function Stats() {
  const { api, version, openNewBet } = useShell();
  const [load, setLoad] = useState<Load>("loading");
  const [stats, setStats] = useState<MyStats | null>(null);
  const firstLoad = useRef(true);

  const loadAll = useCallback(() => {
    setLoad("loading");
    api.getMyStats().then((s) => { setStats(s); setLoad("ready"); }, () => setLoad("error"));
  }, [api]);

  useEffect(loadAll, [loadAll]);

  // Reload quietly when something changed elsewhere, such as a bet settling.
  useEffect(() => {
    if (version > 0) api.getMyStats().then((s) => { setStats(s); setLoad("ready"); }, () => {});
  }, [version, api]);

  // The bars grow in on the first load only; later reloads just update.
  useEffect(() => { if (load === "ready") firstLoad.current = false; });

  return (
    <main className="screen stats" aria-busy={load === "loading"}>
      <h1 className="screen-title">Stats</h1>
      {load === "loading" && <StatsSkeleton />}
      {load === "error" && (
        <section className="st-state">
          <h2>Couldn't load your stats</h2>
          <p>Check your connection and try again.</p>
          <button className="btn secondary" onClick={loadAll}><RetryIcon />Try again</button>
        </section>
      )}
      {load === "ready" && stats && decided(stats) === 0 && <NoStatsYet stats={stats} onNewBet={() => openNewBet()} />}
      {load === "ready" && stats && decided(stats) > 0 && <Report stats={stats} grow={firstLoad.current} />}
    </main>
  );
}

function Report({ stats, grow }: { stats: MyStats; grow: boolean }) {
  const { profit, record, streaks, volume } = stats;
  return (
    <>
      <section className="st-lead" aria-label="Net result">
        <p className="st-kicker">Net after {plural(decided(stats), "finished bet")}</p>
        <p className={`st-net ${profit.net > 0 ? "up" : ""}`}>
          <span className="num">{signed(profit.net)}</span> <span className="st-unit">tokens</span>
        </p>
        <p className="st-sub">
          <span className="num">{fmt(profit.tokensWon)}</span> won, <span className="num">{fmt(profit.tokensLost)}</span> lost
        </p>
      </section>

      <div className="card st-report">
        <Section title="Record">
          <RecordBar wins={record.wins} losses={record.losses} voids={record.voids} grow={grow} />
          <p className="st-text">{recordSentence(stats)}</p>
        </Section>

        <Section title="Streak">
          <p className="st-big">
            {streaks.current
              ? <><span className={`st-dot ${streaks.current.result}`} />{plural(streaks.current.length, streaks.current.result)} in a row</>
              : "No streak going right now"}
          </p>
          <p className="st-text muted">
            Your longest winning run is {plural(streaks.longestWin, "win")}. Your longest losing run is {plural(streaks.longestLoss, "loss")}.
          </p>
        </Section>

        {stats.headToHead.length > 0 && (
          <Section title="Head to head">
            <ul className="st-h2h">
              {stats.headToHead.map((row, i) => (
                <MatchupRow key={row.friend.id} row={row} index={i} grow={grow}
                  tag={row.friend.id === stats.bestMatchup?.id ? "Best matchup" : row.friend.id === stats.nemesis?.id ? "Your nemesis" : undefined} />
              ))}
            </ul>
          </Section>
        )}

        <Section title="What the numbers say">
          <ul className="st-facts">
            {stats.winRateLowerBound !== undefined && (
              <Fact note="Your true rate is somewhere above this. It rises as you finish more bets.">
                You win at least <b className="num">{pct(stats.winRateLowerBound)}</b> of your bets, with 95% confidence.
              </Fact>
            )}
            <Fact note={`Based on ${plural(record.wins, "win")} and ${plural(record.losses, "loss")} so far.`}>
              <b className="num">{pct(stats.chanceBetterThanCoinFlip)}</b> chance you're better than a coin flip.
            </Fact>
            {stats.effectiveFriends !== undefined && (
              <Fact note="1 means all your bets are with one friend. Higher means they're spread more evenly.">
                You spread your bets across about <b className="num">{oneDecimal(stats.effectiveFriends)}</b> {oneDecimal(stats.effectiveFriends) === "1" ? "friend" : "friends"}.
              </Fact>
            )}
            <Fact note="The largest drop from a high point to a later low.">
              {stats.maxDrawdown > 0
                ? <>Your biggest dip was <b className="num">{plural(stats.maxDrawdown, "token")}</b>.</>
                : "No dips yet. You've never dropped below a high point."}
            </Fact>
          </ul>
        </Section>

        <Section title="Tokens in play">
          <p className="st-text">
            You've put <b className="num">{plural(volume.tokensWagered, "token")}</b> into bets so far.{" "}
            {volume.tokensHeld > 0
              ? <><b className="num">{fmt(volume.tokensHeld)}</b> are held in live bets right now.</>
              : "None are held in live bets right now."}
          </p>
        </Section>
      </div>
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="st-section">
      <h2 className="st-h">{title}</h2>
      <div className="st-body">{children}</div>
    </section>
  );
}

function Fact({ note, children }: { note: string; children: ReactNode }) {
  return (
    <li className="st-fact">
      <p className="st-text">{children}</p>
      <p className="st-note">{note}</p>
    </li>
  );
}

// One bar split into won, lost and void. Each part is as wide as its share, but never too narrow for its label.
function RecordBar({ wins, losses, voids, grow }: { wins: number; losses: number; voids: number; grow: boolean }) {
  const total = wins + losses + voids;
  const parts = [
    { kind: "win", count: wins, label: "won" },
    { kind: "loss", count: losses, label: "lost" },
    { kind: "void", count: voids, label: "void" },
  ].filter((p) => p.count > 0);
  return (
    <div className={`st-bar ${grow ? "grow" : ""}`} role="img" aria-label={`${wins} won, ${losses} lost, ${voids} void`}>
      {parts.map((p) => (
        <span key={p.kind} className={`st-seg ${p.kind}`} style={{ width: `${(p.count / total) * 100}%` }}>
          <span className="num">{fmt(p.count)}</span>&nbsp;{p.label}
        </span>
      ))}
    </div>
  );
}

function MatchupRow({ row, index, tag, grow }: { row: HeadToHead; index: number; tag?: string; grow: boolean }) {
  const total = row.wins + row.losses + row.voids;
  const meta = [tag, row.voids > 0 ? `${row.voids} void` : undefined].filter(Boolean).join(" · ");
  const part = (n: number) => ({ width: `${(n / total) * 100}%` });
  return (
    <li className="st-row">
      <Avatar bettor={row.friend} size={36} />
      <div className="st-who">
        <span className="st-name truncate" title={row.friend.displayName}>{row.friend.displayName}</span>
        {meta && <span className={`st-tag truncate ${tag === "Best matchup" ? "best" : ""}`}>{meta}</span>}
      </div>
      <span className={`st-mini ${grow ? "grow" : ""}`} style={{ "--i": Math.min(index, 5) } as CSSProperties} aria-hidden="true">
        {row.wins > 0 && <i className="win" style={part(row.wins)} />}
        {row.losses > 0 && <i className="loss" style={part(row.losses)} />}
        {row.voids > 0 && <i className="void" style={part(row.voids)} />}
      </span>
      <span className="st-score num" aria-label={`${plural(row.wins, "win")}, ${plural(row.losses, "loss")}`}>
        {row.wins}–{row.losses}
      </span>
    </li>
  );
}

function NoStatsYet({ stats, onNewBet }: { stats: MyStats; onNewBet: () => void }) {
  return (
    <section className="st-state">
      <h2>No finished bets yet</h2>
      <p>
        Your stats start once a bet is decided. Challenge a friend, then come back after you both vote.
        {stats.volume.tokensHeld > 0 && ` You have ${plural(stats.volume.tokensHeld, "token")} in live bets.`}
      </p>
      <button className="btn primary" onClick={onNewBet}>Make a bet</button>
    </section>
  );
}

// Same shape as the report, so nothing jumps when the numbers arrive.
function StatsSkeleton() {
  const bar = (width: string | number, height: number) => <span className="sk" style={{ width, height }} />;
  return (
    <div className="st-skeleton" aria-hidden="true">
      <div className="st-lead">{bar(150, 14)}{bar(180, 36)}{bar(130, 16)}</div>
      <div className="card st-report">
        <div className="st-section"><div className="st-h">{bar(76, 20)}</div><div className="st-body">{bar("100%", 40)}{bar("85%", 16)}{bar("60%", 16)}</div></div>
        <div className="st-section"><div className="st-h">{bar(70, 20)}</div><div className="st-body">{bar(170, 22)}{bar("90%", 16)}</div></div>
        <div className="st-section">
          <div className="st-h">{bar(120, 20)}</div>
          <ul className="st-h2h">
            {[0, 1, 2].map((i) => (
              <li className="st-row" key={i}>
                <span className="sk sk-circle" style={{ width: 36, height: 36 }} />
                <div className="st-who">{bar("60%", 16)}</div>
                <span className="sk st-mini" />
                {bar(28, 16)}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

const decided = (s: MyStats) => s.record.wins + s.record.losses + s.record.voids;
const fmt = (n: number) => n.toLocaleString("en-US");
const pct = (x: number) => `${Math.round(x * 100)}%`;
const oneDecimal = (x: number) => String(Number(x.toFixed(1)));
// A real minus sign, and a plus for gains, so the direction reads at a glance.
const signed = (n: number) => (n > 0 ? `+${fmt(n)}` : n < 0 ? `−${fmt(-n)}` : "0");

const plurals: Record<string, string> = { loss: "losses" };
function plural(n: number, word: string): string {
  return `${fmt(n)} ${n === 1 ? word : plurals[word] ?? `${word}s`}`;
}

function recordSentence({ record }: MyStats): string {
  const parts: string[] = [];
  if (record.winRate !== undefined) parts.push(`You win ${pct(record.winRate)} of the bets that get decided.`);
  if (record.cleanRate !== undefined) parts.push(`${pct(record.cleanRate)} of your bets end clean, with both of you agreeing on the winner.`);
  return parts.join(" ");
}
