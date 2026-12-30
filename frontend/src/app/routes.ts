// Routes live in the URL hash as plain names, such as #friends or #bet-42,
// so the app works from any static host and from a preview page.

export type Route =
  | { name: "bets" }
  | { name: "friends" }
  | { name: "stats" }
  | { name: "you" }
  | { name: "tokens" }
  | { name: "bet"; betId: string }
  | { name: "login" }
  | { name: "register" };

export function parseRoute(hash: string): Route {
  const value = hash.replace(/^#/, "");
  if (value.startsWith("bet-")) return { name: "bet", betId: value.slice(4) };
  if (value === "friends" || value === "stats" || value === "you" || value === "tokens" || value === "login" || value === "register") return { name: value };
  return { name: "bets" };
}

export function href(route: Route): string {
  return route.name === "bet" ? `#bet-${route.betId}` : `#${route.name}`;
}
