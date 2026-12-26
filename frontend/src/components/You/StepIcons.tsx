// Drawn icons for "How a bet works", in the same stroke style as components/Icons
// (24px box, 2px stroke, round caps). Steps 1 and 4 reuse the logo's two circles.
import type { ReactNode } from "react";

function Step({ children }: { children: ReactNode }) {
  return (
    <svg className="icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

/** 1. Two friends, apart, joined by a line: a friend request. */
export const FriendStep = () => <Step><circle cx="6" cy="12" r="4" /><circle cx="18" cy="12" r="4" /><path d="M10 12h4" /></Step>;

/** 2. A bet card being written. */
export const WriteStep = () => <Step><rect x="4" y="3" width="16" height="18" rx="3" /><path d="M8 8h8M8 12h8M8 16h4" /></Step>;

/** 3. A lock: both wagers held until the vote. */
export const HoldStep = () => <Step><rect x="5" y="10" width="14" height="11" rx="3" /><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14.5v2" /></Step>;

/** 4. The logo: two circles with a check where they overlap. */
export const VoteStep = () => <Step><circle cx="8.5" cy="12" r="6.5" /><circle cx="15.5" cy="12" r="6.5" /><path d="M10 12.2l1.6 1.6 2.6-3" /></Step>;

export const ChevronIcon = () => <Step><path d="M9 6l6 6-6 6" /></Step>;
