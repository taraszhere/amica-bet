// One stroke icon set: 24px box, 2px stroke, round caps (DESIGN.md, Don'ts).
import type { ReactNode } from "react";

function Icon({ children, size = 24 }: { children: ReactNode; size?: number }) {
  return (
    <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

export const HomeIcon = () => <Icon><path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></Icon>;
export const FriendsIcon = () => <Icon><circle cx="9" cy="8" r="4" /><path d="M2 21a7 7 0 0 1 14 0M17 4a4 4 0 0 1 0 8M22 21a7 7 0 0 0-4-6.3" /></Icon>;
export const StatsIcon = () => <Icon><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></Icon>;
export const PlusIcon = ({ size }: { size?: number }) => <Icon size={size}><path d="M12 5v14M5 12h14" /></Icon>;
export const CloseIcon = () => <Icon size={20}><path d="M6 6l12 12M18 6L6 18" /></Icon>;
export const HistoryIcon = () => <Icon><path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2" /></Icon>;
export const RetryIcon = () => <Icon size={20}><path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5" /></Icon>;

export function LogoMark() {
  return (
    <svg width="34" height="24" viewBox="0 0 40 28" aria-hidden="true">
      <circle cx="13" cy="14" r="11" fill="var(--coral)" />
      <circle cx="27" cy="14" r="11" fill="var(--periwinkle)" />
      <path d="M20 5.5a11 11 0 0 1 0 17a11 11 0 0 1 0-17z" fill="var(--ink)" />
    </svg>
  );
}
