/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the KrakenD gateway. Leave unset to run on demo data. */
  readonly VITE_API_URL?: string;
}
