import { useEffect, useState } from "react";
import { useShell } from "../../app/shell";
import type { Bettor, BettorStats } from "../../api/types";
import { Avatar } from "../Avatar";

interface Props {
  friend: Bettor;
  index: number;
  animate: boolean;
}

/** One friend with their public record and a shortcut into the new-bet sheet. Loads its own stats. */
export function FriendCard({ friend, index, animate }: Props) {
  const { api, openNewBet, version } = useShell();
  const [stats, setStats] = useState<BettorStats>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    api.getBettorStats(friend.id).then(
      (s) => { if (current) { setStats(s); setFailed(false); } },
      () => { if (current) setFailed(true); },
    );
    return () => { current = false; };
  }, [api, friend.id, version]);

  return (
    <article className={`card friend-card ${animate ? "enter" : ""}`} style={{ "--i": Math.min(index, 5) } as React.CSSProperties}>
      <div className="person">
        <Avatar bettor={friend} size={44} />
        <div className="person-text">
          <b className="person-name truncate">{friend.displayName}</b>
          {stats ? <StatsLine stats={stats} />
            : failed ? <span className="person-sub">Stats not available</span>
            : <span className="sk" style={{ width: 132, height: 13 }} aria-label="Loading stats" />}
        </div>
      </div>
      <button className="btn secondary challenge" onClick={() => openNewBet(friend.id)}
        aria-label={`Challenge ${friend.displayName}`}>
        Challenge
      </button>
    </article>
  );
}

function StatsLine({ stats }: { stats: BettorStats }) {
  if (stats.played === 0) return <span className="person-sub">No finished bets yet</span>;
  return (
    <span className="person-sub stats-line">
      <span><b className="num">{stats.won}</b> of <span className="num">{stats.played}</span> won</span>
      {stats.cleanRate !== undefined && (
        <>
          <span className="sep" aria-hidden="true" />
          <span><b className="num">{Math.round(stats.cleanRate * 100)}%</b> clean</span>
        </>
      )}
    </span>
  );
}

export function FriendCardSkeleton() {
  return (
    <div className="card friend-card" aria-hidden="true">
      <div className="person">
        <span className="sk sk-circle" style={{ width: 44, height: 44 }} />
        <div className="person-text">
          <span className="sk" style={{ width: 96, height: 16 }} />
          <span className="sk" style={{ width: 88, height: 13 }} />
          <span className="sk" style={{ width: 72, height: 13 }} />
        </div>
      </div>
      <span className="sk" style={{ width: 112, height: 46 }} />
    </div>
  );
}
