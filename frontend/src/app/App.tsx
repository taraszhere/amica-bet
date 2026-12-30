import { useEffect, useState } from "react";
import type { AmicaApi } from "../api/types";
import { BetDetail } from "../screens/BetDetail";
import { Friends } from "../screens/Friends";
import { Home } from "../screens/Home";
import { SignIn } from "../screens/SignIn";
import { Stats } from "../screens/Stats";
import { Tokens } from "../screens/Tokens";
import { You } from "../screens/You";
import { AppShell } from "./AppShell";
import { parseRoute } from "./routes";

export function App({ api }: { api: AmicaApi }) {
  const [route, setRoute] = useState(() => parseRoute(location.hash));

  useEffect(() => {
    const onHash = () => { setRoute(parseRoute(location.hash)); scrollTo(0, 0); };
    addEventListener("hashchange", onHash);
    return () => removeEventListener("hashchange", onHash);
  }, []);

  if (route.name === "login" || route.name === "register") return <SignIn api={api} mode={route.name} />;

  return (
    <AppShell api={api} route={route}>
      {route.name === "bets" && <Home />}
      {route.name === "friends" && <Friends />}
      {route.name === "stats" && <Stats />}
      {route.name === "you" && <You />}
      {route.name === "tokens" && <Tokens />}
      {route.name === "bet" && <BetDetail betId={route.betId} />}
    </AppShell>
  );
}
