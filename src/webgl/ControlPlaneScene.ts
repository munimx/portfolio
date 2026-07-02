import * as THREE from "three";
import {
  backdropVertex,
  backdropFragment,
  nodeVertex,
  nodeFragment,
  glowVertex,
  glowFragment,
  edgeVertex,
  edgeFragment,
  packetVertex,
  packetFragment,
} from "./shaders";
import { buildTopology, bfsPath, type Topology } from "./topology";

// Light mode: an ink-and-orange schematic drawn on warm paper.
const PALETTE = {
  bgTop: new THREE.Color("#f8f2e9"),
  bgBottom: new THREE.Color("#ede2d0"),
  paper: new THREE.Color("#f6f0e7"),
  nodeFill: new THREE.Color("#33291f"), // warm ink
  edgeDim: new THREE.Color("#b0a08a"), // graphite-tan hairlines
  accent: new THREE.Color("#f0764a"), // the orange — traffic, activity
  hot: new THREE.Color("#c33d10"), // burnt orange — pings, interaction only
};

export interface PingResult {
  from: number;
  to: number;
  hops: number;
  bfsMs: number;
  transitMs: number;
}

interface ActivityPulse {
  node: number;
  at: number; // seconds (scene clock) when the pulse fires
  amount: number;
  hot: boolean;
}

/**
 * The Control Plane — one persistent WebGL scene behind the document.
 * 5 draw calls, no lights, no postprocessing. Scroll morphs the node graph
 * between per-section topologies; packets route over a real adjacency list.
 */
export class ControlPlaneScene {
  readonly topo: Topology;
  readonly packetCount: number;
  readonly mobile: boolean;
  readonly coarse: boolean;
  degraded = false;

  /** 0..7 float — which layout the graph is currently in (eased). */
  private layoutCurrent = 0;
  private layoutTarget = 0;
  /** Scroll velocity → "system load", decays every frame. */
  private load = 0;
  /** 0..1 — flashes when a ping is routed, tints packets/glow hot. */
  private ping = 0;
  /** 0..1 boot progress — nodes come online staggered. */
  bootProgress = 0;
  reducedMotion = false;

  onLayoutChange?: (layout: number) => void;

  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.PerspectiveCamera;
  private clock = new THREE.Clock();
  private time = 0;
  private lastLayoutLogged = 0;

  // Live per-node state
  private positions: Float32Array; // blended, idle-jittered node positions
  private activity: Float32Array;
  private activityTarget: Float32Array;
  private pulses: ActivityPulse[] = [];

  // GPU attributes (shared between nodes + glow where possible)
  private aOffset: THREE.InstancedBufferAttribute;
  private aScale: THREE.InstancedBufferAttribute;
  private aActivity: THREE.InstancedBufferAttribute;
  private edgePositions: THREE.BufferAttribute;
  private edgeActivity: THREE.BufferAttribute;
  private packetFrom: THREE.BufferAttribute;
  private packetTo: THREE.BufferAttribute;
  private packetBirth: THREE.BufferAttribute;
  private packetSpeed: THREE.BufferAttribute;
  private packetRoute: Int32Array; // [from,to] per packet
  private packetGeometry: THREE.BufferGeometry;
  private glowMesh: THREE.Mesh;
  private activePackets: number;
  private aspectComp = 1;
  private resizeTimer?: number;

  private uniforms = {
    uTime: { value: 0 },
    uLoad: { value: 0 },
    uPing: { value: 0 },
    uAlive: { value: 0.5 },
    uPixelScale: { value: 1000 },
    uPacketSpeed: { value: 0.5 },
  };
  private backdropUniforms = {
    uTime: this.uniforms.uTime,
    uTop: { value: PALETTE.bgTop },
    uBottom: { value: PALETTE.bgBottom },
  };

  private pointer = new THREE.Vector2(-10, -10);
  private pointerWorld = new THREE.Vector3();
  private raycaster = new THREE.Raycaster();

  constructor(canvas: HTMLCanvasElement) {
    // Layout follows the CSS breakpoint; pointer capability is separate so
    // tablets get the desktop gutter layouts but skip hover-only features.
    this.mobile = window.matchMedia("(max-width: 820px)").matches;
    this.coarse = window.matchMedia("(pointer: coarse)").matches;
    this.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    this.topo = buildTopology(this.mobile);
    this.packetCount = this.mobile ? 130 : 340;
    this.activePackets = this.packetCount;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: "high-performance",
      // Keeps the last frame compositable for tab captures/screenshots;
      // negligible cost at 5 draw calls.
      preserveDrawingBuffer: true,
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, this.mobile ? 1.5 : 2));
    this.renderer.setClearColor(PALETTE.paper, 1);

    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 120);
    this.camera.position.set(0, -1.5, 22);

    const n = this.topo.count;
    this.positions = new Float32Array(n * 3);
    this.activity = new Float32Array(n);
    this.activityTarget = new Float32Array(n);

    // ---- shared instanced attributes ----
    this.aOffset = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
    this.aScale = new THREE.InstancedBufferAttribute(new Float32Array(n).fill(1), 1);
    this.aActivity = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
    this.aOffset.setUsage(THREE.DynamicDrawUsage);
    this.aScale.setUsage(THREE.DynamicDrawUsage);
    this.aActivity.setUsage(THREE.DynamicDrawUsage);

    this.buildBackdrop();
    const edgeAttrs = this.buildEdges();
    this.edgePositions = edgeAttrs.pos;
    this.edgeActivity = edgeAttrs.act;
    this.glowMesh = this.buildGlow();
    this.buildNodes();
    const packets = this.buildPackets();
    this.packetGeometry = packets.geometry as THREE.BufferGeometry;
    this.packetFrom = packets.geometry.getAttribute("aFrom") as THREE.BufferAttribute;
    this.packetTo = packets.geometry.getAttribute("aTo") as THREE.BufferAttribute;
    this.packetBirth = packets.geometry.getAttribute("aBirth") as THREE.BufferAttribute;
    this.packetSpeed = packets.geometry.getAttribute("aSpeed") as THREE.BufferAttribute;
    this.packetRoute = new Int32Array(this.packetCount * 2);
    this.seedPackets();

    this.resize();
    // Debounced: setSize reallocates the MSAA drawing buffer, far too heavy
    // to run on every raw resize event.
    window.addEventListener("resize", () => {
      window.clearTimeout(this.resizeTimer);
      this.resizeTimer = window.setTimeout(() => this.resize(), 120);
    });
    window.addEventListener("pointermove", (e) => {
      this.pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
    });
    // Three.js restores the scene itself as long as the default is prevented.
    canvas.addEventListener("webglcontextlost", (e) => e.preventDefault());
  }

  // ---------------------------------------------------------------- build

  private buildBackdrop() {
    const geo = new THREE.PlaneGeometry(2, 2);
    const mat = new THREE.ShaderMaterial({
      vertexShader: backdropVertex,
      fragmentShader: backdropFragment,
      uniforms: this.backdropUniforms,
      depthWrite: false,
      depthTest: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = -10;
    this.scene.add(mesh);
  }

  private buildNodes() {
    const base = new THREE.IcosahedronGeometry(0.14, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = base.index;
    geo.setAttribute("position", base.getAttribute("position"));
    geo.setAttribute("normal", base.getAttribute("normal"));
    geo.instanceCount = this.topo.count;
    geo.setAttribute("aOffset", this.aOffset);
    geo.setAttribute("aScale", this.aScale);
    geo.setAttribute("aActivity", this.aActivity);

    const n = this.topo.count;
    const colors = new Float32Array(n * 3);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      // Near-monochrome ink with a whisper of warm variation.
      c.copy(PALETTE.nodeFill).lerp(new THREE.Color("#5a4534"), this.topo.hashes[i] * 0.5);
      colors[i * 3] = c.r;
      colors[i * 3 + 1] = c.g;
      colors[i * 3 + 2] = c.b;
    }
    geo.setAttribute("aColor", new THREE.InstancedBufferAttribute(colors, 3));

    const mat = new THREE.ShaderMaterial({
      vertexShader: nodeVertex,
      fragmentShader: nodeFragment,
      uniforms: {
        uFill: { value: PALETTE.nodeFill },
        uPaper: { value: PALETTE.paper },
        uAccent: { value: PALETTE.accent },
        uHot: { value: PALETTE.hot },
        uPing: this.uniforms.uPing,
      },
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    this.scene.add(mesh);
  }

  private buildGlow(): THREE.Mesh {
    const base = new THREE.PlaneGeometry(1, 1);
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = base.index;
    geo.setAttribute("position", base.getAttribute("position"));
    geo.setAttribute("uv", base.getAttribute("uv"));
    geo.instanceCount = this.topo.count;
    geo.setAttribute("aOffset", this.aOffset);
    geo.setAttribute("aScale", this.aScale);
    geo.setAttribute("aActivity", this.aActivity);

    const mat = new THREE.ShaderMaterial({
      vertexShader: glowVertex,
      fragmentShader: glowFragment,
      uniforms: {
        uAccent: { value: PALETTE.accent },
        uHot: { value: PALETTE.hot },
        uPing: this.uniforms.uPing,
      },
      transparent: true,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    this.scene.add(mesh);
    return mesh;
  }

  private buildEdges(): { pos: THREE.BufferAttribute; act: THREE.BufferAttribute } {
    const e = this.topo.edges.length;
    const geo = new THREE.BufferGeometry();
    const pos = new THREE.BufferAttribute(new Float32Array(e * 6), 3);
    const act = new THREE.BufferAttribute(new Float32Array(e * 2), 1);
    pos.setUsage(THREE.DynamicDrawUsage);
    act.setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute("position", pos);
    geo.setAttribute("aActivity", act);

    const mat = new THREE.ShaderMaterial({
      vertexShader: edgeVertex,
      fragmentShader: edgeFragment,
      uniforms: {
        uDim: { value: PALETTE.edgeDim },
        uAccent: { value: PALETTE.accent },
        uLoad: this.uniforms.uLoad,
      },
      transparent: true,
      depthWrite: false,
    });
    const lines = new THREE.LineSegments(geo, mat);
    lines.name = "edges";
    lines.frustumCulled = false;
    lines.renderOrder = 0;
    this.scene.add(lines);
    return { pos, act };
  }

  private buildPackets() {
    const geo = new THREE.BufferGeometry();
    const p = this.packetCount;
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(p * 3), 3));
    const mk = (size: number) => {
      const attr = new THREE.BufferAttribute(new Float32Array(p * size), size);
      attr.setUsage(THREE.DynamicDrawUsage);
      return attr;
    };
    geo.setAttribute("aFrom", mk(3));
    geo.setAttribute("aTo", mk(3));
    geo.setAttribute("aBirth", mk(1));
    geo.setAttribute("aSpeed", mk(1));
    const seeds = new Float32Array(p);
    for (let i = 0; i < p; i++) seeds[i] = i / p;
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));

    const mat = new THREE.ShaderMaterial({
      vertexShader: packetVertex,
      fragmentShader: packetFragment,
      uniforms: {
        uTime: this.uniforms.uTime,
        uLoad: this.uniforms.uLoad,
        uPing: this.uniforms.uPing,
        uAlive: this.uniforms.uAlive,
        uPixelScale: this.uniforms.uPixelScale,
        uPacketSpeed: this.uniforms.uPacketSpeed,
        uAccent: { value: PALETTE.accent },
        uHot: { value: PALETTE.hot },
      },
      transparent: true,
      depthWrite: false,
    });
    const points = new THREE.Points(geo, mat);
    points.frustumCulled = false;
    points.renderOrder = 3;
    this.scene.add(points);
    return points;
  }

  private seedPackets() {
    for (let i = 0; i < this.packetCount; i++) {
      const edge = this.topo.edges[Math.floor((i * 7919) % this.topo.edges.length)];
      const flip = i % 2 === 0;
      this.packetRoute[i * 2] = flip ? edge[0] : edge[1];
      this.packetRoute[i * 2 + 1] = flip ? edge[1] : edge[0];
      (this.packetBirth.array as Float32Array)[i] = -Math.random() * 4;
      (this.packetSpeed.array as Float32Array)[i] = 0.25 + Math.random() * 0.5;
    }
    this.packetBirth.needsUpdate = true;
    this.packetSpeed.needsUpdate = true;
  }

  // ------------------------------------------------------------- controls

  /** Scroll drives only this target; the frame loop eases toward it. */
  setLayoutTarget(v: number) {
    this.layoutTarget = Math.max(0, Math.min(this.topo.layouts.length - 1, v));
  }

  addLoad(v: number) {
    this.load = Math.min(1.4, this.load + v);
  }

  /** Section hover coupling — briefly light the whole fabric. */
  boost(amount = 0.35) {
    for (let i = 0; i < this.topo.count; i++) {
      if (this.topo.hashes[i] < 0.4) {
        this.activityTarget[i] = Math.min(1, this.activityTarget[i] + amount * (0.5 + this.topo.hashes[i]));
      }
    }
  }

  /**
   * The signature interaction: route a real BFS ping through the graph.
   * Returns measured numbers for the HUD — nothing here is canned.
   */
  pingFrom(clientX?: number, clientY?: number): PingResult {
    let from = Math.floor(Math.random() * this.topo.count);
    if (clientX !== undefined && clientY !== undefined) {
      from = this.nearestNodeToScreen(clientX, clientY);
    }
    let to = Math.floor(Math.random() * this.topo.count);
    if (to === from) to = (to + Math.floor(this.topo.count / 2)) % this.topo.count;

    const t0 = performance.now();
    const path = bfsPath(this.topo, from, to);
    const bfsMs = performance.now() - t0;

    const hopMs = 85;
    // Reduced motion: light the whole route at once instead of travelling.
    const stagger = this.reducedMotion ? 0 : hopMs;
    path.forEach((node, i) => {
      this.pulses.push({ node, at: this.time + (i * stagger) / 1000, amount: 1, hot: true });
    });
    this.ping = Math.min(1, this.ping + 0.55);

    return { from, to, hops: path.length - 1, bfsMs, transitMs: (path.length - 1) * hopMs };
  }

  private nearestNodeToScreen(clientX: number, clientY: number): number {
    const nx = (clientX / window.innerWidth) * 2 - 1;
    const ny = -(clientY / window.innerHeight) * 2 + 1;
    const v = new THREE.Vector3();
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < this.topo.count; i++) {
      v.set(this.positions[i * 3], this.positions[i * 3 + 1], this.positions[i * 3 + 2]).project(this.camera);
      const d = (v.x - nx) * (v.x - nx) + (v.y - ny) * (v.y - ny);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return best;
  }

  /** Runtime FPS-based degrade: halve packets, drop glow, cap the DPR. */
  degrade() {
    this.degraded = true;
    this.activePackets = Math.floor(this.packetCount / 2);
    this.packetGeometry.setDrawRange(0, this.activePackets);
    this.glowMesh.visible = false;
    // Fill rate is the dominant cost — dropping the buffer resolution is the
    // single biggest win on slow devices.
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
    this.resize();
  }

  get drawCalls(): number {
    return this.renderer.info.render.calls;
  }

  // ---------------------------------------------------------------- frame

  private resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    // The gutter layouts assume a ~16:9 horizontal extent; on narrower
    // desktop windows dolly the camera back so nothing falls off-frame.
    this.aspectComp = this.mobile ? 1 : Math.min(Math.max(1.78 / this.camera.aspect, 1), 1.6);
    // gl_PointSize is in device pixels; account for the DPR-scaled buffer.
    this.uniforms.uPixelScale.value =
      (h * this.renderer.getPixelRatio() * 0.5) / Math.tan(THREE.MathUtils.degToRad(this.camera.fov * 0.5));
  }

  /** @param dtOverride dev/testing hook — simulate a fixed timestep. */
  update(dtOverride?: number) {
    const dt = dtOverride ?? Math.min(this.clock.getDelta(), 0.05);
    // Reduced motion: the clock freezes, so packets park mid-edge, the grid
    // stops drifting and pulses fire as jump-cuts. The scene becomes a
    // static schematic that still re-plots per section.
    if (!this.reducedMotion) this.time += dt;
    this.uniforms.uTime.value = this.time;

    // Ease global scalars.
    const ease = this.reducedMotion ? 1 : 1 - Math.pow(0.002, dt); // ~0.08 @60fps
    this.layoutCurrent += (this.layoutTarget - this.layoutCurrent) * ease;
    this.load = Math.max(0, this.load - dt * 1.4) * (1 - dt * 0.6);
    this.ping = Math.max(0, this.ping - dt * 0.9);
    this.uniforms.uLoad.value = Math.min(1, this.load);
    this.uniforms.uPing.value = Math.min(1, this.ping);

    const k0 = Math.floor(this.layoutCurrent);
    const k1 = Math.min(k0 + 1, this.topo.layouts.length - 1);
    const f = this.layoutCurrent - k0;
    const L0 = this.topo.layouts[k0];
    const L1 = this.topo.layouts[k1];
    const S0 = this.topo.scales[k0];
    const S1 = this.topo.scales[k1];
    const m0 = this.topo.meta[k0];
    const m1 = this.topo.meta[k1];

    const nearest = Math.round(this.layoutCurrent);
    if (nearest !== this.lastLayoutLogged && Math.abs(this.layoutCurrent - nearest) < 0.35) {
      this.lastLayoutLogged = nearest;
      this.onLayoutChange?.(nearest);
    }

    // Blend layout meta.
    const idleAmp = this.reducedMotion ? 0 : m0.idleAmp + (m1.idleAmp - m0.idleAmp) * f;
    const baseAct = m0.baseActivity + (m1.baseActivity - m0.baseActivity) * f;
    const alive = this.reducedMotion ? 0 : m0.aliveFrac + (m1.aliveFrac - m0.aliveFrac) * f;
    const pSpeed = m0.packetSpeed + (m1.packetSpeed - m0.packetSpeed) * f;
    this.uniforms.uAlive.value = alive;
    this.uniforms.uPacketSpeed.value = pSpeed;

    // Camera (dollied back on narrow windows so gutter layouts stay framed).
    this.camera.position.set(
      m0.cam[0] + (m1.cam[0] - m0.cam[0]) * f,
      m0.cam[1] + (m1.cam[1] - m0.cam[1]) * f,
      (m0.cam[2] + (m1.cam[2] - m0.cam[2]) * f) * this.aspectComp,
    );
    this.camera.lookAt(
      m0.target[0] + (m1.target[0] - m0.target[0]) * f,
      m0.target[1] + (m1.target[1] - m0.target[1]) * f,
      m0.target[2] + (m1.target[2] - m0.target[2]) * f,
    );

    // Fire scheduled pulses.
    if (this.pulses.length) {
      this.pulses = this.pulses.filter((p) => {
        if (p.at <= this.time) {
          this.activityTarget[p.node] = Math.min(1.2, this.activityTarget[p.node] + p.amount);
          return false;
        }
        return true;
      });
    }

    // Skills-lattice pointer probe (desktop only).
    let probe: THREE.Vector3 | null = null;
    const skillsWeight = 1 - Math.min(1, Math.abs(this.layoutCurrent - 6));
    if (!this.coarse && skillsWeight > 0.35) {
      this.raycaster.setFromCamera(this.pointer, this.camera);
      const t = -this.raycaster.ray.origin.z / this.raycaster.ray.direction.z;
      if (t > 0) probe = this.pointerWorld.copy(this.raycaster.ray.direction).multiplyScalar(t).add(this.raycaster.ray.origin);
    }

    const n = this.topo.count;
    const hub = this.topo.hub;
    const [bridgeA, bridgeB] = this.topo.bridge;
    const offsets = this.aOffset.array as Float32Array;
    const scales = this.aScale.array as Float32Array;
    const acts = this.aActivity.array as Float32Array;

    // Layout-specific choreography weights.
    const liftoffW = 1 - Math.min(1, Math.abs(this.layoutCurrent - 3));
    const recallW = 1 - Math.min(1, Math.abs(this.layoutCurrent - 4));
    const snagW = 1 - Math.min(1, Math.abs(this.layoutCurrent - 5));
    const contactW = 1 - Math.min(1, Math.abs(this.layoutCurrent - 7));
    const wavePhase = (this.time * 0.32) % 1.3;
    const heartbeat = Math.pow(Math.max(Math.sin(this.time * Math.PI * 2 * 1.2), 0), 6);

    // Recallm hub round-trip flash.
    const hubFlash = Math.pow(Math.max(Math.sin(this.time * Math.PI * 2 * 1.1 + 1), 0), 10);

    for (let i = 0; i < n; i++) {
      const h = this.topo.hashes[i];
      // Staggered morph: each node departs on its own beat.
      const tn = smoothstep(clamp01(f * 1.4 - h * 0.4));
      const ix = i * 3;
      let x = L0[ix] + (L1[ix] - L0[ix]) * tn;
      let y = L0[ix + 1] + (L1[ix + 1] - L0[ix + 1]) * tn;
      let z = L0[ix + 2] + (L1[ix + 2] - L0[ix + 2]) * tn;

      // Idle drift — cheap trig noise, unique per node.
      const ph = h * 43.7;
      x += Math.sin(this.time * 0.55 + ph) * idleAmp;
      y += Math.sin(this.time * 0.42 + ph * 2.1) * idleAmp;
      z += Math.cos(this.time * 0.6 + ph * 1.3) * idleAmp * 0.6;

      // Boot: nodes rise from below and scale in, staggered by hash.
      const boot = this.reducedMotion ? 1 : smoothstep(clamp01(this.bootProgress * 1.6 - h * 0.6));
      y += (1 - boot) * -6;

      this.positions[ix] = x;
      this.positions[ix + 1] = y;
      this.positions[ix + 2] = z;
      offsets[ix] = x;
      offsets[ix + 1] = y;
      offsets[ix + 2] = z;

      let scale = (S0[i] + (S1[i] - S0[i]) * tn) * boot;
      if (i === hub) scale *= 1 + heartbeat * 0.18 * contactW + hubFlash * 0.22 * recallW;
      scales[i] = scale;

      // --- activity ---
      let target = this.activityTarget[i];
      // Baseline shimmer.
      target = Math.max(target, baseAct * (0.4 + 0.6 * Math.pow(Math.sin(this.time * 0.8 + h * 40) * 0.5 + 0.5, 3)));
      // Liftoff: a deploy wave rolls up the column.
      if (liftoffW > 0.05) {
        const ny = clamp01((y / (this.mobile ? 6 : 8.5) + 1) * 0.5);
        target = Math.max(target, Math.exp(-Math.pow((wavePhase - ny * 1.1) * 5, 2)) * liftoffW);
      }
      // Recallm: hub flashes on each round trip; leaves answer faintly.
      if (recallW > 0.05) {
        if (i === hub) target = Math.max(target, hubFlash * recallW);
        else if (h > 0.82) target = Math.max(target, hubFlash * 0.4 * recallW);
      }
      // Snag: the bridge is always lit.
      if (snagW > 0.05 && (i === bridgeA || i === bridgeB)) {
        target = Math.max(target, 0.9 * snagW);
      }
      // Contact: the endpoint beats.
      if (contactW > 0.05 && i === hub) target = Math.max(target, heartbeat * contactW);
      // Skills: light the lattice under the cursor.
      if (probe) {
        const dx = x - probe.x;
        const dy = y - probe.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 5.5) target = Math.max(target, (1 - d2 / 5.5) * skillsWeight);
      }
      // Scroll load jitters the whole fabric.
      if (this.load > 0.02 && h > 0.6) {
        target = Math.max(target, this.load * 0.35 * h);
      }

      // Ease displayed activity toward target; targets decay.
      this.activity[i] += (target - this.activity[i]) * Math.min(1, dt * 7);
      this.activityTarget[i] = Math.max(0, this.activityTarget[i] - dt * 1.6);
      acts[i] = this.activity[i];
    }

    this.aOffset.needsUpdate = true;
    this.aScale.needsUpdate = true;
    this.aActivity.needsUpdate = true;

    // --- edges follow nodes ---
    const ep = this.edgePositions.array as Float32Array;
    const ea = this.edgeActivity.array as Float32Array;
    const edges = this.topo.edges;
    for (let e = 0; e < edges.length; e++) {
      const [a, b] = edges[e];
      const ai = a * 3;
      const bi = b * 3;
      const o = e * 6;
      ep[o] = this.positions[ai];
      ep[o + 1] = this.positions[ai + 1];
      ep[o + 2] = this.positions[ai + 2];
      ep[o + 3] = this.positions[bi];
      ep[o + 4] = this.positions[bi + 1];
      ep[o + 5] = this.positions[bi + 2];
      let actA = this.activity[a];
      let actB = this.activity[b];
      // Snag: the tunnel edge itself burns bright.
      if (snagW > 0.05 && ((a === bridgeA && b === bridgeB) || (a === bridgeB && b === bridgeA))) {
        actA = Math.max(actA, snagW);
        actB = Math.max(actB, snagW);
      }
      ea[e * 2] = actA;
      ea[e * 2 + 1] = actB;
    }
    this.edgePositions.needsUpdate = true;
    this.edgeActivity.needsUpdate = true;

    // --- packets: glue to moving nodes, re-route on arrival ---
    const pf = this.packetFrom.array as Float32Array;
    const pt = this.packetTo.array as Float32Array;
    const births = this.packetBirth.array as Float32Array;
    const speeds = this.packetSpeed.array as Float32Array;
    let rerouted = false;
    for (let i = 0; i < this.activePackets; i++) {
      const phase = (this.time - births[i]) * speeds[i] * pSpeed * (1 + Math.min(1, this.load) * 1.6);
      if (phase >= 1) {
        // Arrived: hop to a random adjacent edge — traffic genuinely flows.
        const from = this.packetRoute[i * 2 + 1];
        const nbrs = this.topo.adjacency[from];
        const to = nbrs[Math.floor(Math.random() * nbrs.length)] ?? this.packetRoute[i * 2];
        this.packetRoute[i * 2] = from;
        this.packetRoute[i * 2 + 1] = to;
        births[i] = this.time;
        rerouted = true;
      }
      const a = this.packetRoute[i * 2] * 3;
      const b = this.packetRoute[i * 2 + 1] * 3;
      const o = i * 3;
      pf[o] = this.positions[a];
      pf[o + 1] = this.positions[a + 1];
      pf[o + 2] = this.positions[a + 2];
      pt[o] = this.positions[b];
      pt[o + 1] = this.positions[b + 1];
      pt[o + 2] = this.positions[b + 2];
    }
    this.packetFrom.needsUpdate = true;
    this.packetTo.needsUpdate = true;
    if (rerouted) this.packetBirth.needsUpdate = true;
    // aSpeed is static after seeding; pSpeed scales in the phase math above.

    this.renderer.render(this.scene, this.camera);
  }
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}
function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}
