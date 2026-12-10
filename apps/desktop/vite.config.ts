import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  base: "/",
  envDir: "../..",
  plugins: [react()],
  publicDir: "../web/public",
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: true,
  },
});
