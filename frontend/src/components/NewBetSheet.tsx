import { useEffect, useRef, useState } from "react";
import type { Bettor, BettorId, CreateBetInput } from "../api/types";
import { Avatar } from "./Avatar";
import { CloseIcon } from "./Icons";
import { FriendSkeleton } from "./Skeletons";

interface Props {
  open: boolean;
  friends: Bettor[];
  friendsLoading: boolean;
  balance: number;
  startWith: BettorId | null;
  onClose: () => void;
  onSend: (input: CreateBetInput) => Promise<string>; // resolves to an error message, or "" when sent
}

const ideas = ["Bears win on Sunday", "I beat you at padel", "You're late to dinner", "It snows before Friday"];
const wagers = [5, 10, 20, 50];

export function NewBetSheet({ open, friends, friendsLoading, balance, startWith, onClose, onSend }: Props) {
  const [step, setStep] = useState(0);
  const [friendId, setFriendId] = useState<BettorId | null>(null);
  const [title, setTitle] = useState("");
  const [wager, setWager] = useState(10);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const friend = friends.find((f) => f.id === friendId);

  // Start fresh each time the sheet opens. A friend picked in the friend row skips step 1.
  useEffect(() => {
    if (!open) return;
    setFriendId(startWith);
    setStep(startWith ? 1 : 0);
    setTitle("");
    setWager(10);
    setError("");
    setTimeout(() => sheet.current?.querySelector<HTMLElement>("button, textarea")?.focus(), 60);
  }, [open, startWith]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => open && e.key === "Escape" && onClose();
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [open, onClose]);

  function next() {
    if (step === 0 && !friendId) return setError("Pick a friend");
    if (step === 1 && !title.trim()) return setError("Say what the bet is");
    setError("");
    if (step < 2) return setStep(step + 1);
    if (wager > balance) return setError(`You have ${balance} tokens`);
    setSending(true);
    onSend({ opponentId: friendId!, title: title.trim(), wager }).then((message) => {
      setSending(false);
      setError(message);
    });
  }

  return (
    <>
      <div className={`scrim ${open ? "open" : ""}`} onClick={onClose} aria-hidden="true" />
      <div ref={sheet} className={`sheet ${open ? "open" : ""}`} role="dialog" aria-modal="true" aria-labelledby="sheet-title"
        aria-hidden={!open} inert={!open}>
        <div className="sheet-top">
          <div className="grab" aria-hidden="true" />
          <button className="icon-btn" aria-label="Close" onClick={onClose}><CloseIcon /></button>
        </div>
        <div className="steps" aria-hidden="true">{[0, 1, 2].map((i) => <i key={i} className={i <= step ? "on" : ""} />)}</div>

        {step === 0 && (
          <>
            <h2 id="sheet-title" className="sheet-title">Who are you betting?</h2>
            <div className="friend-grid">
              {friendsLoading && Array.from({ length: 6 }, (_, i) => <FriendSkeleton key={i} />)}
              {friends.map((f) => (
                <button key={f.id} className="friend-pick" aria-pressed={friendId === f.id}
                  onClick={() => { setFriendId(f.id); setError(""); setStep(1); }}>
                  <Avatar bettor={f} size={48} />
                  <span className="truncate">{f.displayName}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <h2 id="sheet-title" className="sheet-title truncate">What's the bet with {friend?.displayName}?</h2>
            <label htmlFor="bet-title" className="hint">Say it so you both agree who wins.</label>
            <textarea id="bet-title" name="title" autoComplete="off" rows={3} maxLength={100} value={title} placeholder="e.g. I beat you at 5-a-side on Thursday…"
              onChange={(e) => setTitle(e.target.value)} />
            <div className="row hint-row"><span className="hint num">{title.length}/100</span></div>
            <div className="chips">
              {ideas.map((idea) => <button key={idea} className="chip" onClick={() => setTitle(idea)}>{idea}</button>)}
            </div>
          </>
        )}

        {step === 2 && (
          <>
            <h2 id="sheet-title" className="sheet-title">How much?</h2>
            <p className="wager num" aria-live="polite">{wager}<small>tokens each · winner takes {wager * 2}</small></p>
            <div className="chips center">
              {wagers.map((w) => (
                <button key={w} className="chip num" aria-pressed={wager === w} disabled={w > balance} onClick={() => setWager(w)}>{w}</button>
              ))}
            </div>
            <p className="hint center num">You have {balance} tokens</p>
          </>
        )}

        <p className="form-error" role="alert">{error}</p>
        <div className="row actions">
          {step === 0
            ? <button className="btn secondary" onClick={onClose}>Cancel</button>
            : <button className="btn secondary" onClick={() => { setStep(step - 1); setError(""); }}>Back</button>}
          <button className="btn primary" onClick={next} disabled={sending || (step === 0 && !friendId) || (step === 1 && !title.trim())}>
            {sending ? <span className="spinner" aria-label="Sending…" /> : step === 2 ? <span className="truncate">Send to {friend?.displayName}</span> : "Next"}
          </button>
        </div>
      </div>
    </>
  );
}
