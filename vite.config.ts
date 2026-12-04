import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  // Keep built assets relative so dist/ also works beneath a static server root.
  base: "./",
  plugins: [react()],
});
