import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { ControlPlaneScene } from "../webgl/ControlPlaneScene";
import type { Hud } from "./hud";

gsap.registerPlugin(ScrollTrigger);

interface Anchor {
  layout: number;
  y: number;
}

/**
 * Wires scroll, boot, reveals, nav state and the ping/copy interactions.
 * ScrollTrigger only ever writes targets; the scene's rAF loop does the easing.
 */
export function initChoreography(scene: ControlPlaneScene, hud: Hud): gsap.core.Timeline | null {
  const reduced = scene.reducedMotion;
  let anchors: Anchor[] = [];

  const computeAnchors = () => {
    const sections = Array.from(document.querySelectorAll<HTMLElement>("[data-section]"));
    const vh = window.innerHeight;
    anchors = sections
      .map((el) => {
        const rect = el.getBoundingClientRect();
        const top = rect.top + window.scrollY;
        return {
          layout: Number(el.dataset.section),
          // Layout fully formed when the section's centre hits viewport centre
          // (clamped so short pages still reach the last layout).
          y: Math.max(0, top + Math.min(rect.height, vh) * 0.5 - vh * 0.5),
        };
      })
      .sort((a, b) => a.y - b.y);
  };

  const scrollToLayout = (): number => {
    const y = window.scrollY;
    if (!anchors.length) return 0;
    if (y <= anchors[0].y) return anchors[0].layout;
    for (let i = 0; i < anchors.length - 1; i++) {
      const a = anchors[i];
      const b = anchors[i + 1];
      if (y >= a.y && y < b.y) {
        const t = (y - a.y) / Math.max(1, b.y - a.y);
        return a.layout + (b.layout - a.layout) * t;
      }
    }
    return anchors[anchors.length - 1].layout;
  };

  // --- scroll → scene target + velocity-as-load -------------------------
  let lastY = window.scrollY;
  const onScroll = () => {
    scene.setLayoutTarget(scrollToLayout());
    const dy = Math.abs(window.scrollY - lastY);
    lastY = window.scrollY;
    if (!reduced) scene.addLoad(Math.min(dy / 900, 0.28));
  };
  window.addEventListener("scroll", onScroll, { passive: true });

  computeAnchors();
  onScroll();
  let resizeTimer: number | undefined;
  window.addEventListener("resize", () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      computeAnchors();
      ScrollTrigger.refresh();
      onScroll(); // re-apply the layout target for the new geometry
    }, 150);
  });
  document.fonts?.ready.then(() => {
    computeAnchors();
    ScrollTrigger.refresh();
    onScroll();
  });

  // --- scene → HUD -------------------------------------------------------
  scene.onLayoutChange = (layout) => {
    hud.log(scene.topo.meta[layout].hudLine);
    document.querySelectorAll<HTMLElement>("[data-nav-link]").forEach((a) => {
      const k = Number(a.dataset.navLink);
      // Project sections 3–5 all belong to the "projects" nav item.
      const active = k === layout || (k === 3 && layout >= 3 && layout <= 5);
      a.classList.toggle("is-active", active);
    });
  };

  // --- section reveals -----------------------------------------------------
  // opacity only, never autoAlpha: visibility:hidden would drop the content
  // from the accessibility tree and tab order until scrolled into view.
  gsap.utils.toArray<HTMLElement>("[data-reveal]").forEach((el) => {
    if (reduced) {
      gsap.set(el, { opacity: 1 });
      return;
    }
    gsap.fromTo(
      el,
      { opacity: 0, y: 26 },
      {
        opacity: 1,
        y: 0,
        duration: 0.9,
        ease: "power3.out",
        scrollTrigger: { trigger: el, start: "top 84%", once: true },
      },
    );
  });

  // --- boot sequence -------------------------------------------------------
  const letters = document.querySelectorAll(".hero__letter");
  const fades = document.querySelectorAll("[data-boot-fade]");
  const n = scene.topo.count;
  const e = scene.topo.edges.length;

  if (reduced) {
    scene.bootProgress = 1;
    gsap.set([letters, fades], { autoAlpha: 1 });
    hud.log(`[boot] control plane online · ${n} nodes · ${e} edges`, "ok");
    return null;
  }

  gsap.set(letters, { yPercent: 110, autoAlpha: 0 });
  gsap.set(fades, { autoAlpha: 0, y: 14 });

  const boot = gsap.timeline({ defaults: { ease: "power2.out" } });
  boot
    .to(scene, { bootProgress: 1, duration: 2.3, ease: "power2.inOut" }, 0)
    .call(() => hud.log("[boot] control-plane v1.0.0 · starting scheduler"), undefined, 0.05)
    .call(() => hud.log(`[boot] scheduling ${n} nodes across the fabric`), undefined, 0.7)
    .call(() => hud.log(`[boot] mesh links up · ${e} edges verified`), undefined, 1.4)
    .call(() => hud.log(`[boot] ${n}/${n} nodes ready`, "ok"), undefined, 2.1)
    .to(letters, { yPercent: 0, autoAlpha: 1, duration: 0.9, ease: "power3.out", stagger: 0.035 }, 1.0)
    .to(fades, { autoAlpha: 1, y: 0, duration: 0.7, stagger: 0.1 }, 1.6)
    .call(() => hud.log("[ok] system nominal — every click is routed, nothing is canned"), undefined, 2.8);
  return boot;
}

/** Ping interactions, copy-to-clipboard, project-hover coupling, idle traffic. */
export function initInteractions(scene: ControlPlaneScene, hud: Hud): void {
  let pinged = false;
  let lastPingAt = 0;

  const firePing = (x?: number, y?: number) => {
    const res = scene.pingFrom(x, y);
    lastPingAt = performance.now();
    const bfs = res.bfsMs < 0.05 ? "<0.1ms" : `${res.bfsMs.toFixed(2)}ms`;
    hud.log(
      `[ping] node ${res.from} → node ${res.to} · ${res.hops} hops · bfs ${bfs} · transit ${res.transitMs}ms`,
      "hot",
    );
    if (!pinged) {
      pinged = true;
      window.setTimeout(
        () => hud.log("[observer] first request from you — welcome to the mesh", "ok"),
        700,
      );
    }
  };

  // click, not pointerdown: touch-scroll gestures must not fire pings.
  document.addEventListener("click", (ev) => {
    const target = ev.target as HTMLElement;
    if (target.closest("a, button, [data-copy], input, textarea")) return;
    firePing(ev.clientX, ev.clientY);
  });

  // Keyboard route into the signature interaction.
  window.addEventListener("keydown", (ev) => {
    if (ev.key.toLowerCase() !== "p" || ev.repeat || ev.metaKey || ev.ctrlKey || ev.altKey) return;
    const target = ev.target as HTMLElement;
    if (target.closest("input, textarea, select")) return;
    firePing();
  });

  // Idle auto-traffic so the graph never looks dead.
  window.setInterval(() => {
    if (document.hidden || scene.reducedMotion) return;
    if (performance.now() - lastPingAt < 6000) return;
    scene.pingFrom();
  }, 5200);

  // Copy email to clipboard, confirmed in the HUD and to screen readers.
  const announcer = document.createElement("div");
  announcer.className = "visually-hidden";
  announcer.setAttribute("aria-live", "polite");
  document.body.appendChild(announcer);

  document.querySelectorAll<HTMLElement>("[data-copy]").forEach((el) => {
    el.addEventListener("click", (ev) => {
      // No clipboard API (insecure context, old browser): let the mailto
      // link do its normal job instead of dead-ending the click.
      if (!navigator.clipboard) return;
      ev.preventDefault();
      const value = el.dataset.copy!;
      navigator.clipboard
        .writeText(value)
        .then(() => {
          hud.log(`[copy] ${value} → clipboard`, "ok");
          announcer.textContent = `${value} copied to clipboard`;
          el.classList.add("is-copied");
          window.setTimeout(() => el.classList.remove("is-copied"), 1400);
        })
        .catch(() => {
          window.location.href = `mailto:${value}`;
        });
    });
  });

  // Hovering a project couples the DOM to the fabric: activity ramps.
  document.querySelectorAll<HTMLElement>("[data-project]").forEach((el) => {
    el.addEventListener("mouseenter", () => scene.boost(0.4));
  });
}

/**
 * 2-second runtime FPS sample; steps the scene down once if it reads slow.
 * Only ever samples a visible tab — a hidden tab throttles rAF to zero and
 * would read as a false slow device.
 */
export function initPerfGovernor(scene: ControlPlaneScene, hud: Hud): void {
  let frames = 0;
  let started = 0;
  let done = false;

  const sample = (t: number) => {
    if (done) return;
    if (document.hidden) {
      // Interrupted — restart cleanly next time the tab is visible.
      frames = 0;
      started = 0;
      return;
    }
    if (!started) started = t;
    frames++;
    if (t - started < 2000) {
      requestAnimationFrame(sample);
      return;
    }
    done = true;
    const fps = (frames / (t - started)) * 1000;
    if (fps < 50 && !scene.degraded) {
      scene.degrade();
      hud.log(`[perf] ${fps.toFixed(0)}fps sampled — degraded mode: packets halved, glow off`);
    }
  };

  const arm = () => {
    if (done || document.hidden) return;
    window.setTimeout(() => requestAnimationFrame(sample), 3200);
  };
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) arm();
  });
  arm();
}
