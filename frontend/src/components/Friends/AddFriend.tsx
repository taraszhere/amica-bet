import { useState, type FormEvent, type RefObject } from "react";
import { useShell } from "../../app/shell";
import { ApiError, type Bettor } from "../../api/types";
import { firstName } from "../../bets";
import { Avatar } from "../Avatar";
import { CheckIcon } from "./CheckIcon";

type Search =
  | { step: "idle" }
  | { step: "searching" }
  | { step: "missing" }
  | { step: "failed" }
  | { step: "found"; bettor: Bettor; sending: boolean; error: string }
  | { step: "sent"; bettor: Bettor };

interface Props {
  friends: Bettor[];
  /** The empty state focuses this field. */
  inputRef: RefObject<HTMLInputElement | null>;
}

/** Find someone by their exact email (PRODUCT.md: no browsing strangers) and send a request. */
export function AddFriend({ friends, inputRef }: Props) {
  const { api, openNewBet } = useShell();
  const [email, setEmail] = useState("");
  const [search, setSearch] = useState<Search>({ step: "idle" });

  async function find(e: FormEvent) {
    e.preventDefault();
    if (!email.trim()) return;
    setSearch({ step: "searching" });
    try {
      const bettor = await api.searchBettor(email.trim());
      setSearch({ step: "found", bettor, sending: false, error: "" });
    } catch (err) {
      setSearch({ step: err instanceof ApiError && err.name === "NotFound" ? "missing" : "failed" });
    }
  }

  async function send(bettor: Bettor) {
    setSearch({ step: "found", bettor, sending: true, error: "" });
    try {
      await api.sendFriendRequest(bettor.id);
      setSearch({ step: "sent", bettor });
    } catch {
      setSearch({ step: "found", bettor, sending: false, error: "Couldn't send the request. Try again." });
    }
  }

  // Typing a new email clears the old result, so a result never belongs to a different address.
  function edit(value: string) {
    setEmail(value);
    if (search.step !== "searching") setSearch({ step: "idle" });
  }

  return (
    <section className="card add-friend" aria-labelledby="add-title">
      <div>
        <h2 id="add-title" className="add-title">Add a friend</h2>
        <p className="add-hint">You can bet with anyone who accepts your request.</p>
      </div>
      <form className="add-form" onSubmit={find} noValidate>
        <label htmlFor="friend-email" className="field-label">Their email</label>
        <div className="add-row">
          <input ref={inputRef} id="friend-email" name="email" className="field" type="email" inputMode="email"
            autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="name@example.com"
            value={email} onChange={(e) => edit(e.target.value)}
            aria-describedby="add-result" aria-invalid={search.step === "missing" || undefined} />
          <button className="btn primary find" type="submit" disabled={!email.trim() || search.step === "searching"}>
            {search.step === "searching" ? <span className="spinner" aria-label="Searching…" /> : "Find"}
          </button>
        </div>
      </form>

      <div id="add-result" aria-live="polite">
        {search.step === "missing" && <p className="add-message">No one with that email yet. Ask them to sign up.</p>}
        {search.step === "failed" && <p className="add-message">Couldn't search right now. Try again.</p>}
        {search.step === "found" && <Found search={search} friends={friends} me={api.me()} onSend={send} onChallenge={openNewBet} />}
        {search.step === "sent" && (
          <div className="found">
            <span className="sent-mark"><CheckIcon /></span>
            <div className="person-text">
              <b className="person-name truncate">Request sent to {firstName(search.bettor)}</b>
              <span className="person-sub">They show up in your friends once they accept.</span>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

interface FoundProps {
  search: Extract<Search, { step: "found" }>;
  friends: Bettor[];
  me: string;
  onSend: (bettor: Bettor) => void;
  onChallenge: (friendId: string) => void;
}

function Found({ search, friends, me, onSend, onChallenge }: FoundProps) {
  const { bettor, sending, error } = search;
  const isMe = bettor.id === me;
  const isFriend = friends.some((f) => f.id === bettor.id);

  return (
    <>
      <div className="found">
        <Avatar bettor={bettor} size={44} />
        <div className="person-text">
          <b className="person-name truncate">{bettor.displayName}</b>
          <span className="person-sub">{isMe ? "That's you" : isFriend ? "Already your friend" : "On AmicaBet"}</span>
        </div>
        {!isMe && isFriend && (
          <button className="btn secondary found-btn" onClick={() => onChallenge(bettor.id)}>Challenge</button>
        )}
        {!isMe && !isFriend && (
          <button className="btn primary found-btn" disabled={sending} onClick={() => onSend(bettor)}>
            {sending ? <span className="spinner" aria-label="Sending" /> : "Send request"}
          </button>
        )}
      </div>
      {error && <p className="add-message">{error}</p>}
    </>
  );
}
