/**
 * The graph: one fixed topology (a lattice with locality, so every layout
 * reads as intentional), plus 8 procedural layouts the nodes morph between —
 * one per section of the page.
 *
 * Layout index map:
 *  0 hero      — unscheduled sphere cloud
 *  1 about     — service mesh (concentric rings)
 *  2 experience— 4-stage pipeline DAG
 *  3 liftoff   — vertical launch column
 *  4 recallm   — hub and spoke cache
 *  5 snag      — twin clusters + single tunnel bridge
 *  6 skills    — registry lattice
 *  7 contact   — collapse to a single endpoint
 */

export interface LayoutMeta {
  cam: [number, number, number];
  target: [number, number, number];
  idleAmp: number;
  baseActivity: number;
  aliveFrac: number; // fraction of packet pool in flight
  packetSpeed: number;
  hudLine: string;
}

export interface Topology {
  count: number;
  cols: number;
  rows: number;
  edges: Array<[number, number]>;
  adjacency: number[][];
  bridge: [number, number]; // the two nodes forming Snag's tunnel
  hub: number; // Recallm's hub / the contact endpoint / hero ingress
  layouts: Float32Array[];
  scales: Float32Array[];
  hashes: Float32Array; // stable per-node 0..1 hash for stagger/jitter
  meta: LayoutMeta[];
}

/** Deterministic RNG so the site renders identically every visit. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gaussian(rand: () => number): number {
  // Cheap approximate gaussian (sum of uniforms).
  return (rand() + rand() + rand() + rand() - 2) / 2;
}

export function buildTopology(mobile: boolean): Topology {
  const cols = mobile ? 6 : 10;
  const rows = mobile ? 10 : 12;
  const count = cols * rows;
  const rand = mulberry32(1337);

  // --- Edges: lattice neighbours. Locality in index space means locality in
  // every layout that assigns nodes sequentially.
  const edges: Array<[number, number]> = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = r * cols + c;
      if (c < cols - 1) edges.push([i, i + 1]);
      if (r < rows - 1) edges.push([i, i + cols]);
    }
  }
  // A few long-range shortcuts so BFS routes are interesting.
  const shortcuts = mobile ? 6 : 12;
  for (let s = 0; s < shortcuts; s++) {
    const a = Math.floor(rand() * count);
    const b = Math.floor(rand() * count);
    if (a !== b) edges.push([a, b]);
  }

  const adjacency: number[][] = Array.from({ length: count }, () => []);
  for (const [a, b] of edges) {
    adjacency[a].push(b);
    adjacency[b].push(a);
  }

  const midRow = Math.floor(rows / 2);
  const bridgeA = midRow * cols + Math.floor(cols / 2) - 1;
  const bridgeB = midRow * cols + Math.floor(cols / 2);
  const hub = 0;

  const hashes = new Float32Array(count);
  for (let i = 0; i < count; i++) hashes[i] = rand();

  // --- Layout builders ------------------------------------------------
  const make = (fn: (i: number, out: Float32Array) => void): Float32Array => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) fn(i, arr);
    return arr;
  };
  const set = (arr: Float32Array, i: number, x: number, y: number, z: number) => {
    arr[i * 3] = x;
    arr[i * 3 + 1] = y;
    arr[i * 3 + 2] = z;
  };

  const S = mobile ? 0.72 : 1; // global spatial scale for small screens

  // 0 — hero: loose sphere cloud
  const heroRand = mulberry32(41);
  const hero = make((i, out) => {
    const theta = heroRand() * Math.PI * 2;
    const phi = Math.acos(heroRand() * 2 - 1);
    const r = (5.2 + heroRand() * 3.4) * S;
    set(
      out,
      i,
      r * Math.sin(phi) * Math.cos(theta),
      r * Math.sin(phi) * Math.sin(theta) * 0.8,
      r * Math.cos(phi),
    );
  });
  set(hero, hub, 0, 0, 0); // the ingress sits at the centre

  // 1 — about: concentric rings (service mesh)
  const ringSizes = [1, 0.1 * count, 0.24 * count, 0.3 * count].map((n) => Math.max(1, Math.round(n)));
  // Normalise ring sizes to consume exactly `count` nodes.
  ringSizes[3] = count - (ringSizes[0] + ringSizes[1] + ringSizes[2]);
  const ringRadii = mobile ? [0, 2.6, 5.0, 7.6] : [0, 3.0, 5.8, 8.8];
  const meshRand = mulberry32(42);
  const about = make((i, out) => {
    let idx = i;
    let ring = 0;
    while (ring < 3 && idx >= ringSizes[ring]) {
      idx -= ringSizes[ring];
      ring++;
    }
    const angle = (idx / ringSizes[ring]) * Math.PI * 2 + ring * 0.35;
    const r = ringRadii[ring] * S;
    set(out, i, Math.cos(angle) * r, Math.sin(angle) * r * 0.92, (meshRand() - 0.5) * 0.9);
  });

  // The content plate sits centred over the drawing, so each layout puts its
  // signature structure in the gutters beside — or the strip above — the card.
  // `G` is the gutter offset; on mobile everything stays centred and the card
  // anchors to the bottom instead.
  const G = mobile ? 0 : 8.6;

  // 2 — experience: 4-stage pipeline DAG, stretched wide
  const dagRand = mulberry32(43);
  const perStage = Math.ceil(count / 4);
  const stageX = mobile ? [-9, -3, 3, 9] : [-10.8, -3.6, 3.6, 10.8];
  const experience = make((i, out) => {
    const stage = Math.min(3, Math.floor(i / perStage));
    set(
      out,
      i,
      (stageX[stage] + (dagRand() - 0.5) * 2.2) * S,
      gaussian(dagRand) * 3.6 * S,
      gaussian(dagRand) * 1.6 * S,
    );
  });

  // 3 — liftoff: twin launch columns flanking the plate
  const colRand = mulberry32(44);
  const towerRows = Math.ceil(count / 8);
  const liftoff = make((i, out) => {
    const row = Math.floor(i / 8);
    const k = i % 8;
    const side = k < 4 ? -1 : 1;
    const kk = k % 4;
    const x = side * (G || 2.7) + ((kk % 2) - 0.5) * 1.3;
    const z = (Math.floor(kk / 2) - 0.5) * 1.3;
    set(
      out,
      i,
      (x + (colRand() - 0.5) * 0.3) * S,
      (row - (towerRows - 1) / 2) * 1.12 * S,
      (z + (colRand() - 0.5) * 0.3) * S,
    );
  });

  // 4 — recallm: hub and spoke, hub anchored in the right gutter
  const hubRand = mulberry32(45);
  const hubX = mobile ? 0 : G;
  const recallm = make((i, out) => {
    if (i === hub) {
      set(out, i, hubX * S, 0, 0);
      return;
    }
    const rest = count - 1;
    const j = i - 1;
    const inner = Math.round(rest * 0.42);
    const onInner = j < inner;
    const ringN = onInner ? inner : rest - inner;
    const ringJ = onInner ? j : j - inner;
    const radius = (onInner ? 3.6 : 6.2) * S;
    const angle = (ringJ / ringN) * Math.PI * 2 + (onInner ? 0 : 0.22);
    set(out, i, hubX * S + Math.cos(angle) * radius, Math.sin(angle) * radius * 0.9, (hubRand() - 0.5) * 1.4);
  });

  // 5 — snag: two clusters in the gutters, the tunnel arcing over the plate
  const snagRand = mulberry32(46);
  const bridgeY = mobile ? 3.4 : 5.0;
  const snag = make((i, out) => {
    if (i === bridgeA) {
      set(out, i, -2.4 * S, bridgeY * S, 0);
      return;
    }
    if (i === bridgeB) {
      set(out, i, 2.4 * S, bridgeY * S, 0);
      return;
    }
    const left = i % 2 === 0;
    const cx = left ? -(G || 7.4) : G || 7.4;
    set(
      out,
      i,
      (cx + gaussian(snagRand) * 2.4) * S,
      gaussian(snagRand) * 2.9 * S,
      gaussian(snagRand) * 1.8 * S,
    );
  });

  // 6 — skills: registry lattice, wide enough to show past the plate
  const gridRand = mulberry32(47);
  const skills = make((i, out) => {
    const r = Math.floor(i / cols);
    const c = i % cols;
    set(
      out,
      i,
      (c - (cols - 1) / 2) * (mobile ? 1.55 : 2.05) * S,
      ((rows - 1) / 2 - r) * 1.4 * S,
      (gridRand() - 0.5) * 0.5,
    );
  });

  // 7 — contact: collapse to a single endpoint, floating above the plate
  const endRand = mulberry32(48);
  const endY = mobile ? 2.2 : 2.6;
  const contact = make((i, out) => {
    if (i === hub) {
      set(out, i, 0, endY, 0);
      return;
    }
    const theta = endRand() * Math.PI * 2;
    const phi = Math.acos(endRand() * 2 - 1);
    const r = 0.5 + endRand() * 0.35;
    set(
      out,
      i,
      r * Math.sin(phi) * Math.cos(theta),
      endY + r * Math.sin(phi) * Math.sin(theta),
      r * Math.cos(phi),
    );
  });

  const layouts = [hero, about, experience, liftoff, recallm, snag, skills, contact];

  // --- Per-layout node scales ------------------------------------------
  const uniformScale = (v: number, overrides?: Map<number, number>) => {
    const arr = new Float32Array(count).fill(v);
    overrides?.forEach((s, i) => (arr[i] = s));
    return arr;
  };
  const scales = [
    uniformScale(1, new Map([[hub, 1.6]])),
    uniformScale(1, new Map([[hub, 1.5]])),
    uniformScale(1),
    uniformScale(1),
    uniformScale(0.9, new Map([[hub, 2.7]])),
    uniformScale(0.95, new Map([[bridgeA, 1.5], [bridgeB, 1.5]])),
    uniformScale(1),
    uniformScale(0.42, new Map([[hub, 2.3]])),
  ];

  // Centred layout: the content column sits over the middle of the scene,
  // so every camera frames the graph symmetrically behind it.
  const meta: LayoutMeta[] = [
    { cam: [0, -1.5, 22], target: [0, 0.5, 0], idleAmp: 0.5, baseActivity: 0.1, aliveFrac: 0.2, packetSpeed: 0.35, hudLine: "[sched] topology → UNSCHEDULED · drifting" },
    { cam: [0, 5.4, 14.5], target: [0, 0, 0], idleAmp: 0.16, baseActivity: 0.16, aliveFrac: 0.6, packetSpeed: 0.5, hudLine: "[sched] topology → SERVICE_MESH · rings up" },
    { cam: [0, 0.5, 20], target: [0, 0, 0], idleAmp: 0.14, baseActivity: 0.14, aliveFrac: 0.75, packetSpeed: 0.6, hudLine: "[sched] topology → PIPELINE · 4 stages green" },
    { cam: [0, -6.5, 15], target: [0, 1.8, 0], idleAmp: 0.1, baseActivity: 0.2, aliveFrac: 0.85, packetSpeed: 0.9, hudLine: "[deploy] LIFTOFF column provisioned · rolling out" },
    { cam: [0, 0, 15], target: [0, 0, 0], idleAmp: 0.12, baseActivity: 0.18, aliveFrac: 0.8, packetSpeed: 1.15, hudLine: "[cache] RECALLM hub online · avg lookup 7ms" },
    { cam: [0, 1.8, 17], target: [0, 0, 0], idleAmp: 0.13, baseActivity: 0.16, aliveFrac: 0.7, packetSpeed: 0.8, hudLine: "[tunnel] SNAG bridge open · internet ⇄ localhost" },
    { cam: [0, 0, 17], target: [0, 0, 0], idleAmp: 0.08, baseActivity: 0.12, aliveFrac: 0.5, packetSpeed: 0.45, hudLine: "[registry] skills lattice mounted · 4 namespaces" },
    { cam: [0, 0, 9.5], target: [0, 0, 0], idleAmp: 0.05, baseActivity: 0.3, aliveFrac: 0.45, packetSpeed: 0.7, hudLine: "[listen] single endpoint · POST /contact ready" },
  ];

  return { count, cols, rows, edges, adjacency, bridge: [bridgeA, bridgeB], hub, layouts, scales, hashes, meta };
}

/** BFS shortest path — used by the "ping" interaction. Returns node indices. */
export function bfsPath(topo: Topology, from: number, to: number): number[] {
  if (from === to) return [from];
  const prev = new Int32Array(topo.count).fill(-1);
  const queue = [from];
  prev[from] = from;
  while (queue.length) {
    const n = queue.shift()!;
    for (const next of topo.adjacency[n]) {
      if (prev[next] !== -1) continue;
      prev[next] = n;
      if (next === to) {
        const path = [to];
        let cur = to;
        while (cur !== from) {
          cur = prev[cur];
          path.push(cur);
        }
        return path.reverse();
      }
      queue.push(next);
    }
  }
  return [];
}
