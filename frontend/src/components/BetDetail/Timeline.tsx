// What happened to a bet, in order, plus the one step that comes next.
// Only the reader's own vote is known before the end (myVote), so the friend's vote is never shown.
import type { Bet, BettorId } from "../../api/types";
import { firstName, otherSide, stageOf, timeAgo } from "../../bets";
import { CheckIcon, MinusIcon } from "./icons";
import { tokens } from "./tokens";

/** done: it happened. next: it comes next. you: it comes next and waits on the reader. won / off: how it ended. */
type Kind = "done" | "next" | "you" | "won" | "off";

interface Step {
  text: string;
  detail?: string;
  when?: string;
  kind: Kind;
}

const voteRule = "Same answer settles it. Different answers void it.";

export function stepsOf(bet: Bet, me: BettorId): Step[] {
  const name = firstName(otherSide(bet, me));
  const iCreated = bet.creator.id === me;
  const stage = stageOf(bet, me);
  const steps: Step[] = [{ text: iCreated ? `You challenged ${name}` : `${name} challenged you`, when: bet.createdAt, kind: "done" }];

  if (stage === "answer") return [...steps, { text: "Your answer", kind: "you" }];
  if (stage === "sent") return [...steps, { text: `Waiting for ${name} to accept`, kind: "next" }];
  if (stage === "rejected") return [...steps, { text: iCreated ? `${name} said no` : "You said no", when: bet.resolvedAt, kind: "off" }];
  if (stage === "cancelled") return [...steps, { text: iCreated ? "You cancelled it" : `${name} cancelled it`, detail: iCreated ? `${tokens(bet.wager)} back to you` : undefined, kind: "off" }];

  steps.push({ text: iCreated ? `${name} accepted` : "You accepted", detail: `${tokens(bet.wager)} held from each of you`, kind: "done" });

  if (stage === "vote") return [...steps, { text: "Your vote", detail: voteRule, kind: "you" }];

  const myVote: Step = bet.myVote
    ? { text: bet.myVote === me ? "You voted that you won" : `You voted ${name} won`, kind: "done" }
    : { text: "You both voted", kind: "done" }; // settled or void bets may not carry myVote
  steps.push(myVote);
  if (stage === "voted") return [...steps, { text: `Waiting on ${name}'s vote`, detail: voteRule, kind: "next" }];

  const pool = bet.wager * 2;
  if (stage === "won") return [...steps, { text: `You won ${tokens(pool)}`, when: bet.resolvedAt, kind: "won" }];
  if (stage === "lost") return [...steps, { text: `${name} won ${tokens(pool)}`, when: bet.resolvedAt, kind: "done" }];
  return [...steps, { text: "Votes didn't match", detail: `Void. ${tokens(bet.wager)} back to each of you`, when: bet.resolvedAt, kind: "off" }];
}

export function Timeline({ bet, me }: { bet: Bet; me: BettorId }) {
  return (
    <ol className="bd-steps">
      {stepsOf(bet, me).map((step) => (
        <li key={step.text} className={`bd-step ${step.kind}`} aria-current={step.kind === "you" || step.kind === "next" ? "step" : undefined}>
          <span className="bd-mark" aria-hidden="true">{(step.kind === "done" || step.kind === "won") && <CheckIcon />}{step.kind === "off" && <MinusIcon />}</span>
          <div className="bd-step-body">
            <span className="bd-step-text">
              {(step.kind === "next" || step.kind === "you") && <span className="visually-hidden">Next: </span>}
              {step.text}
            </span>
            {step.detail && <span className="bd-step-detail">{step.detail}</span>}
          </div>
          {step.when && <time className="bd-step-when" dateTime={step.when}>{timeAgo(step.when)}</time>}
        </li>
      ))}
    </ol>
  );
}
