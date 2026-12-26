import type { Answer, Bettor } from "../../api/types";
import { Avatar } from "../Avatar";

interface Props {
  sender: Bettor;
  /** Which answer is being sent, so only that button shows a spinner. */
  busy: Answer | null;
  disabled: boolean;
  onAnswer: (answer: Answer) => void;
}

// A friend request waits on the user, so its avatar gets the coral ring (DESIGN.md, One Warm Color Rule).
export function RequestCard({ sender, busy, disabled, onAnswer }: Props) {
  return (
    <article className="card request">
      <div className="person">
        <span className="ring-hot"><Avatar bettor={sender} size={44} /></span>
        <div className="person-text">
          <b className="person-name truncate">{sender.displayName}</b>
          <span className="person-sub">wants to be friends</span>
        </div>
      </div>
      <div className="row request-actions">
        <button className="btn primary" disabled={disabled} onClick={() => onAnswer("accept")}
          aria-label={`Accept ${sender.displayName}`}>
          {busy === "accept" ? <span className="spinner" aria-label="Accepting" /> : "Accept"}
        </button>
        <button className="btn secondary" disabled={disabled} onClick={() => onAnswer("reject")}
          aria-label={`Decline ${sender.displayName}`}>
          {busy === "reject" ? <span className="spinner" aria-label="Declining" /> : "Decline"}
        </button>
      </div>
    </article>
  );
}

export function RequestCardSkeleton() {
  return (
    <div className="card request" aria-hidden="true">
      <div className="person">
        <span className="sk sk-circle" style={{ width: 54, height: 54 }} />
        <div className="person-text">
          <span className="sk" style={{ width: 110, height: 16 }} />
          <span className="sk" style={{ width: 140, height: 13 }} />
        </div>
      </div>
      <div className="row request-actions">
        <span className="sk" style={{ flex: 1, height: 46 }} />
        <span className="sk" style={{ flex: 1, height: 46 }} />
      </div>
    </div>
  );
}
