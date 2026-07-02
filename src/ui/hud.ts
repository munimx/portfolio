/**
 * The observable-log HUD — a quiet terminal strip that logs real, measured
 * events (boot, topology changes, BFS ping routes). Nothing canned.
 * Lines fade out on their own so the log never competes with the content.
 */

const MAX_LINES = 4;
const LINE_TTL_MS = 6500;

export class Hud {
  private el: HTMLElement;
  private list: HTMLElement;
  /** The HUD is display:none on mobile — skip the DOM work entirely. */
  private enabled = !window.matchMedia("(max-width: 820px)").matches;

  constructor() {
    this.el = document.createElement("aside");
    this.el.className = "hud";
    this.el.setAttribute("aria-hidden", "true");
    this.list = document.createElement("div");
    this.list.className = "hud__list";
    this.el.appendChild(this.list);
    document.body.appendChild(this.el);
  }

  log(message: string, tone: "info" | "hot" | "ok" = "info") {
    if (!this.enabled) return;
    const line = document.createElement("p");
    line.className = `hud__line hud__line--${tone}`;
    const stamp = new Date().toTimeString().slice(0, 8);
    line.innerHTML = `<span class="hud__stamp">${stamp}</span>${escapeHtml(message)}`;
    this.list.appendChild(line);
    // Force reflow so the enter transition plays.
    void line.offsetWidth;
    line.classList.add("is-in");
    while (this.list.children.length > MAX_LINES) {
      this.list.removeChild(this.list.firstChild!);
    }
    window.setTimeout(() => {
      line.classList.remove("is-in");
      window.setTimeout(() => line.remove(), 600);
    }, LINE_TTL_MS);
  }
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
