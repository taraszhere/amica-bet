import { StrictMode, useEffect, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { createDemoApi, demoStateFromHash, type DemoState } from "./demo/demoApi";
import { Home } from "./screens/Home";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/components.css";
import "./demo/demo.css";

const states: DemoState[] = ["normal", "loading", "empty", "error", "long"];

function App() {
  const [state, setState] = useState(() => demoStateFromHash(location.hash));
  useEffect(() => {
    const onHash = () => setState(demoStateFromHash(location.hash));
    addEventListener("hashchange", onHash);
    return () => removeEventListener("hashchange", onHash);
  }, []);
  // A new API per state, so each demo state starts from its own data.
  const api = useMemo(() => createDemoApi(state), [state]);

  return (
    <>
      <Home key={state} api={api} />
      <nav className="demo-states" aria-label="Demo states">
        {states.map((s) => (
          <a key={s} href={`#${s}`} aria-current={s === state ? "page" : undefined}>{s}</a>
        ))}
      </nav>
    </>
  );
}

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
