import { StrictMode, useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { createApi } from "./api/client";
import { App } from "./app/App";
import { createDemoApi, demoStates, isDemoState, type DemoState } from "./demo/demoApi";
import "./styles/tokens.css";
import "./styles/base.css";
import "./styles/components.css";
import "./demo/demo.css";

// The app talks to the real API through the gateway. `npm run dev:demo` runs it on sample data instead,
// with a bar to switch between the loading, empty, error and long states.
const useDemo = import.meta.env.VITE_DEMO === "true";

function readDemoState(): DemoState {
  try {
    const saved = sessionStorage.getItem("amicabet-demo-state");
    return isDemoState(saved) ? saved : "normal";
  } catch {
    return "normal";
  }
}

function DemoApp() {
  const [state, setState] = useState(readDemoState);
  // A new API per state, so each demo state starts from its own data.
  const api = useMemo(() => createDemoApi(state), [state]);

  function pick(next: DemoState) {
    try { sessionStorage.setItem("amicabet-demo-state", next); } catch { /* private mode: keep it in memory */ }
    setState(next);
  }

  return (
    <>
      <App key={state} api={api} />
      <nav className="demo-states" aria-label="Demo states">
        {demoStates.map((s) => (
          <button key={s} onClick={() => pick(s)} aria-pressed={s === state}>{s}</button>
        ))}
      </nav>
    </>
  );
}

const root = createRoot(document.getElementById("root")!);
root.render(<StrictMode>{useDemo ? <DemoApp /> : <App api={createApi()} />}</StrictMode>);
