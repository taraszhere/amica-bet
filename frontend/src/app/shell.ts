// What every screen inside the app shell can use.
import { createContext, useContext } from "react";
import type { AmicaApi, BettorId } from "../api/types";

export interface Shell {
  api: AmicaApi;
  /** Goes up by one after anything changes data (a bet sent, accepted, voted), so screens reload. */
  version: number;
  changed: () => void;
  openNewBet: (friendId?: BettorId) => void;
  toast: (message: string) => void;
}

export const ShellContext = createContext<Shell | null>(null);

export function useShell(): Shell {
  const shell = useContext(ShellContext);
  if (!shell) throw new Error("useShell must be used inside AppShell");
  return shell;
}
