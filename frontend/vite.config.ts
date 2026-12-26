import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// base "./" lets the built app open from any folder, such as a preview page.
export default defineConfig({
  plugins: [react()],
  base: "./",
});
