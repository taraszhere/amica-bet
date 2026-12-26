import { useCallback, useEffect, useRef, useState } from "react";
import { useShell } from "../app/shell";
import { ApiError, type Answer, type Bettor } from "../api/types";
import { firstName } from "../bets";
import { AddFriend } from "../components/Friends/AddFriend";
import { FriendCard, FriendCardSkeleton } from "../components/Friends/FriendCard";
import { RequestCard, RequestCardSkeleton } from "../components/Friends/RequestCard";
import { RetryIcon } from "../components/Icons";
import "./friends.css";

type Load = "loading" | "error" | "ready";

export function Friends() {
  const { api, version, changed, toast } = useShell();
  const [load, setLoad] = useState<Load>("loading");
  const [requests, setRequests] = useState<Bettor[]>([]);
  const [friends, setFriends] = useState<Bettor[]>([]);
  const [busy, setBusy] = useState<{ id: string; answer: Answer } | null>(null);
  const [newFriendId, setNewFriendId] = useState<string | null>(null);
  const emailField = useRef<HTMLInputElement>(null);
  const firstLoad = useRef(true);

  const refresh = useCallback(async () => {
    const [r, f] = await Promise.all([api.listFriendRequests(), api.listFriends()]);
    setRequests(r);
    setFriends(f);
  }, [api]);

  // Skeletons only on the first load. Reloads after a change elsewhere swap the data quietly,
  // and a failed quiet reload keeps what is already on screen.
  useEffect(() => {
    let current = true;
    refresh().then(
      () => current && setLoad("ready"),
      () => current && setLoad((l) => (l === "ready" ? l : "error")),
    );
    return () => { current = false; };
  }, [refresh, version]);

  useEffect(() => { if (load === "ready") firstLoad.current = false; });

  function retry() {
    setLoad("loading");
    refresh().then(() => setLoad("ready"), () => setLoad("error"));
  }

  async function answer(sender: Bettor, choice: Answer) {
    setBusy({ id: sender.id, answer: choice });
    try {
      await api.answerFriendRequest(sender.id, choice);
      // Update the lists now so the card doesn't flash back while the reload runs.
      setRequests((rs) => rs.filter((r) => r.id !== sender.id));
      if (choice === "accept") {
        setFriends((fs) => [...fs, sender]);
        setNewFriendId(sender.id);
      }
      changed();
      toast(choice === "accept" ? `You and ${firstName(sender)} are friends now` : `Request from ${firstName(sender)} declined`);
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(null);
    }
  }

  function pointAtEmail() {
    emailField.current?.focus();
    emailField.current?.scrollIntoView({ block: "center", behavior: "smooth" });
  }

  return (
    <main className="screen friends" aria-busy={load === "loading"}>
      <h1 className="screen-title">Friends</h1>

      {load === "loading" && (
        <section className="friends-section" aria-label="Loading friend requests">
          <div className="requests-list"><RequestCardSkeleton /></div>
        </section>
      )}

      {load === "ready" && requests.length > 0 && (
        <section className="friends-section" aria-labelledby="requests-title">
          <h2 id="requests-title" className="section-title friends-heading">
            Requests <span className="count-badge num" aria-label={`${requests.length} waiting on you`}>{requests.length}</span>
          </h2>
          <div className="requests-list">
            {requests.map((r) => (
              <RequestCard key={r.id} sender={r} busy={busy?.id === r.id ? busy.answer : null}
                disabled={busy !== null} onAnswer={(choice) => answer(r, choice)} />
            ))}
          </div>
        </section>
      )}

      <AddFriend friends={friends} inputRef={emailField} />

      <section className="friends-section" aria-labelledby="friends-title">
        <h2 id="friends-title" className="section-title friends-heading">
          Your friends {load === "ready" && friends.length > 0 && <span className="friends-count num">{friends.length}</span>}
        </h2>

        {load === "loading" && (
          <div className="friends-grid">{Array.from({ length: 4 }, (_, i) => <FriendCardSkeleton key={i} />)}</div>
        )}

        {load === "error" && (
          <div className="card friends-state" role="alert">
            <h3>Couldn't load your friends</h3>
            <p>Check your connection and try again. You can still add someone by email.</p>
            <button className="btn secondary" onClick={retry}><RetryIcon />Try again</button>
          </div>
        )}

        {load === "ready" && friends.length === 0 && (
          <div className="card friends-state">
            <h3>No friends yet</h3>
            <p>A bet needs a friend on the other side. Add someone by their email, and once they accept you can challenge them.</p>
            <button className="btn primary" onClick={pointAtEmail}>Add by email</button>
          </div>
        )}

        {load === "ready" && friends.length > 0 && (
          <div className="friends-grid">
            {friends.map((f, i) => (
              <FriendCard key={f.id} friend={f} index={i} animate={firstLoad.current || f.id === newFriendId} />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
