import type { TokenReason } from "../../api/types";

// A small round mark on the avatar that says which way the tokens went (DESIGN.md stroke icons).
const paths: Record<TokenReason, string> = {
  start: "M12 6v12M6 12h12",
  wager: "M12 18V6M7 11l5-5 5 5",
  win: "M12 6v12M7 13l5 5 5-5",
  refund: "M9 6L5 10l4 4M5 10h9a4 4 0 0 1 0 8h-3",
};

const labels: Record<TokenReason, string> = {
  start: "Start tokens",
  wager: "Tokens out",
  win: "Tokens in",
  refund: "Tokens back",
};

export function ReasonBadge({ reason }: { reason: TokenReason }) {
  return (
    <span className={`tk-badge ${reason}`} role="img" aria-label={labels[reason]}>
      <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="3"
        strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={paths[reason]} />
      </svg>
    </span>
  );
}
