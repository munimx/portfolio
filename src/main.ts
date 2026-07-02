import "./styles/main.css";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ControlPlaneScene } from "./webgl/ControlPlaneScene";
import { Hud } from "./ui/hud";
import { renderApp } from "./dom/render";
import { initChoreography, initInteractions, initPerfGovernor } from "./ui/animations";

const canvas = document.createElement("canvas");
canvas.className = "webgl";
canvas.setAttribute("aria-hidden", "true");
document.body.prepend(canvas);

// The site must remain a complete, readable document even when WebGL is
// unavailable (hardware acceleration off, restrictive browsers).
let scene: ControlPlaneScene | null = null;
try {
  scene = new ControlPlaneScene(canvas);
} catch {
  canvas.remove();
  document.body.classList.add("no-webgl");
}

renderApp(document.getElementById("app")!, {
  nodes: scene?.topo.count ?? 0,
  edges: scene?.topo.edges.length ?? 0,
});

if (scene) {
  const hud = new Hud();
  const boot = initChoreography(scene, hud);
  initInteractions(scene, hud);
  initPerfGovernor(scene, hud);

  if (import.meta.env.DEV) {
    // Deterministic driving hooks for headless verification.
    (window as unknown as Record<string, unknown>).__cp = { scene, boot, hud, gsap, ScrollTrigger };
  }

  const frame = () => {
    scene!.update();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
