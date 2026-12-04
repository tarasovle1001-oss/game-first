import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// One self-contained index.html that runs from file:// with no server (same as test-city).
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  server: { port: 5183 },
  build: { outDir: "../../dist-castle", emptyOutDir: true },
});
