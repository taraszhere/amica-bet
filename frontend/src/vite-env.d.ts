/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the KrakenD gateway. Leave unset to call the page's own origin (the Vite proxy in dev). */
  readonly VITE_API_URL?: string;
  /** "true" runs the app on sample data, with no backend. */
  readonly VITE_DEMO?: string;
}
