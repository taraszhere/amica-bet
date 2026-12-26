import type { AmicaApi } from "../api/types";

// Placeholder. Built in its own branch (phase 5).
export function SignIn({ mode }: { api: AmicaApi; mode: "login" | "register" }) {
  return <main className="screen"><h1 className="screen-title">{mode === "login" ? "Log in" : "Create account"}</h1></main>;
}
