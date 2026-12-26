import type { Bettor } from "../api/types";

// Six tones from DESIGN.md, each 4.5:1 or more with white initials.
const tones = ["#5b5fe0", "#2e7a69", "#b44a35", "#8a5bd6", "#2a72a0", "#94612f"];

function toneFor(id: string): string {
  let sum = 0;
  for (const ch of id) sum = (sum + ch.charCodeAt(0)) % 997;
  return tones[sum % tones.length];
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase();
}

export function Avatar({ bettor, size = 40 }: { bettor: Bettor; size?: number }) {
  return (
    <span className="avatar" aria-hidden="true"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38), background: toneFor(bettor.id) }}>
      {initials(bettor.displayName)}
    </span>
  );
}
