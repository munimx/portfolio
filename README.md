# munimahmad.me — "The Control Plane"

Personal portfolio of **Munim Ahmad**, Full-Stack AI Engineer.

A single-page, scroll-driven site built on one persistent WebGL scene: a node-and-edge
control plane that re-orchestrates itself into a new topology for every section
(service mesh → pipeline → deploy column → cache hub → tunnel → registry → single
endpoint). Clicking, tapping, or pressing **P** routes a real breadth-first-search
"ping" through the graph and logs it to the terminal HUD — nothing on screen is canned.

## Stack

- [Three.js](https://threejs.org/) — one scene, 5 draw calls, no lights or postprocessing
- [GSAP](https://gsap.com/) + ScrollTrigger — boot sequence, reveals, scroll → scene coupling
- [Vite](https://vitejs.dev/) + TypeScript — no framework

## Develop

```bash
npm install
npm run dev      # http://localhost:5174
npm run build    # type-check + production build to dist/
npm run preview
```

## Deploy

Continuously deployed to [Netlify](https://www.netlify.com/) from `main`
(`netlify.toml`: `npm run build` → `dist`).

## Structure

```
src/
  data/content.ts          canonical résumé content (single source of truth)
  dom/render.ts            renders the document from content.ts
  webgl/
    ControlPlaneScene.ts   the scene: nodes, edges, packets, per-frame loop
    topology.ts            graph + the 8 per-section layouts, BFS routing
    shaders.ts             GLSL for every pass
  ui/
    animations.ts          GSAP choreography, ping/copy interactions, FPS governor
    hud.ts                 observable-log HUD
  styles/main.css          ink-on-paper theme
```

Accessibility: honors `prefers-reduced-motion` (the scene freezes to a static
schematic), keeps all content in the accessibility tree, and remains a complete,
readable document if WebGL is unavailable.
