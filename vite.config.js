import { defineConfig } from "vite";

export default defineConfig({
  server: {
    port: 5174,
  },
  build: {
    // The three.js + GSAP vendor bundle lands around 620 kB; that is expected
    // for this scene, so raise the warning bar rather than see it every build.
    chunkSizeWarningLimit: 900,
  },
});
