import { defineConfig } from "vite";

export default defineConfig({
  server: { port: 5174 },
  // three.js alone is ~500 kB minified; expected for this scene.
  build: { chunkSizeWarningLimit: 900 },
});
