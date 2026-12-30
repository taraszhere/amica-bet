import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// In dev, the API paths go to the KrakenD gateway from compose.yaml. The browser then sees
// one origin, so the amicabet_token cookie works without CORS.
const gateway = "http://localhost:8080";
const apiPaths = ["/auth", "/bettors", "/friend-requests", "/friends", "/bets", "/me", "/.well-known"];

// base "./" lets the built app open from any folder, such as a preview page.
export default defineConfig({
  plugins: [react()],
  base: "./",
  server: {
    proxy: Object.fromEntries(apiPaths.map((path) => [path, gateway])),
  },
});
