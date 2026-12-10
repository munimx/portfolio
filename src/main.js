import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import "./style.css";

// Point clouds are authored in blender/blackhole.blend and exported as
// int16 xyzw: xyz / SPAN, w = (kind + brightness) / 4.
const N = 60000;
const SPAN = 9.5;

// disk colour by radius: one hue family, white-hot at the horizon cooling to ember
const SPECTRUM = ["#fff8ec", "#ffe2b0", "#ffb45e", "#e8742a", "#9a3412", "#3d1408"];

// The work lives in the disk, outermost first: Liftoff's rocket climbing out,
// then one knot of matter for the jobs and one for the open-source projects.
// Each is a quarter turn further round, so falling between them is a spiral.
const ROCKET = 0;
const BODIES = [[7.9, 0.4], [5.4, 0], [3.5, 0]].map(([r, y], k) => {
  const phi = 1.2 - k * 2;
  const pos = new THREE.Vector3(r * Math.cos(phi), y, r * Math.sin(phi));
  // the jet's copy hangs off its nose, clear of the wings; the knots carry theirs directly
  return { r, phi, pos, label: k === ROCKET ? pos.clone().multiplyScalar(1 + 0.6 / r) : pos };
});

// Camera stops, in cylindrical coords around the hole: hero, one per body, then the dive.
const STOPS = [
  { R: 20, th: Math.PI / 2, h: 8, look: new THREE.Vector3(0, 2.4, 0), roll: 0, fov: 35 },
  ...BODIES.map((b, k) =>
    k === ROCKET
      ? // look down on the jet from above, rolled so the hole is off to the left and the jet flies right
        { R: b.r + 0.8, th: b.phi, h: 6.5, look: b.pos.clone().multiplyScalar(0.86), tight: b.pos, roll: 1.35 - Math.PI, fov: 50 }
      : {
          // then low over the disk, the knots alternately left and right of the hole, so each fall swings round it
          R: b.r + 2.4, th: b.phi + (k % 2 ? -0.3 : 0.3), h: 0.85,
          look: b.pos.clone().multiplyScalar(0.62).setY(0.05),
          tight: b.pos.clone().multiplyScalar(0.93), // phones: too narrow to frame hole and body together
          roll: (k % 2 ? 1 : -1) * 0.05 * (k + 1), fov: 38 + k * 3,
        },
  ),
];
// last leg: swing round and fall until the shadow fills the frame
const DIVE = { R: 1.72, th: STOPS[STOPS.length - 1].th - 1.5, h: 0.45, look: new THREE.Vector3(), roll: 0.5, fov: 62 };

const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (t) => Math.min(1, Math.max(0, t));
const smooth = (t) => ((t = clamp01(t)), t * t * (3 - 2 * t));

// shared by both shaders: particles swirl aside around the cursor
const WARP = /* glsl */ `
uniform vec3 uMouse; // xy in clip space, z = strength
uniform float uAspect, uTime, uSize;
float warp(inout vec4 pos, float id) {
  vec2 d = (pos.xy / pos.w - uMouse.xy) * vec2(uAspect, 1.0);
  float f = exp(-dot(d, d) * 16.0) * uMouse.z;
  vec2 dir = normalize(d + 1e-5);
  vec2 off = dir * 0.035 + vec2(-dir.y, dir.x) * 0.04 * sin(id * 1.7 + uTime * 2.2);
  pos.xy += off * f * pos.w / vec2(uAspect, 1.0);
  return f;
}
// grains shrink with distance, but never balloon when the camera brushes past
float grain(float base, float depth) {
  return min(base * 17.0 / depth, uSize * 3.5);
}
`;

const VERT = /* glsl */ `
attribute vec4 aBH;
uniform float uMotion;
uniform vec3 uSpec[6];
uniform vec3 uEye; // camera position in the cloud's own space
varying float vA;
varying vec3 vCol;
const float SPAN = ${SPAN.toFixed(1)};
${WARP}
float hash(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

vec3 spectral(float t) {
  t = clamp(t, 0.0, 1.0);
  vec3 c = mix(uSpec[0], uSpec[1], smoothstep(0.0, 0.12, t));
  c = mix(c, uSpec[2], smoothstep(0.12, 0.3, t));
  c = mix(c, uSpec[3], smoothstep(0.3, 0.55, t));
  c = mix(c, uSpec[4], smoothstep(0.55, 0.8, t));
  return mix(c, uSpec[5], smoothstep(0.8, 1.0, t));
}

void main() {
  float id = float(gl_VertexID);
  float rnd = hash(id);
  vec3 p = aBH.xyz * SPAN;
  float w = aBH.w * 4.0;
  float kind = floor(w + 0.001);
  float a = fract(w);
  if (kind < 0.5) {
    // accretion disk: Keplerian orbit, approaching side beamed brighter
    float r = max(length(p.xz), 1.7);
    p.xz = rot(uTime * 0.5 * pow(1.7 / r, 1.5)) * p.xz;
    a *= 1.0 - 0.45 * p.x / r;
    vCol = spectral((r - 1.7) / 6.9);
  } else if (kind < 1.5) {
    // lensed halo + photon ring: light bent round the hole, so it always faces the eye
    vec3 f = normalize(uEye);
    vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), f));
    vec3 up = cross(f, right);
    vec2 q = vec2(p.x, p.y / 0.927);
    p = right * q.x + up * q.y;
    a *= 0.8 + 0.2 * sin(uTime * 2.0 + id);
    vCol = spectral((length(q) - 1.5) * 0.2);
  } else if (kind < 2.5) {
    a *= 0.5 + 0.3 * sin(uTime * 1.3 + id * 7.0);
    vCol = vec3(0.85, 0.9, 1.0);
  } else {
    // jets: matter streaming out along the spin axis
    float h0 = abs(p.y);
    float h = 1.5 + mod(h0 - 1.5 + uTime * 1.4 * uMotion, 6.8);
    p.xz *= (0.05 + 0.055 * h) / (0.05 + 0.055 * h0);
    p.y = sign(p.y) * h;
    a = 0.22 * clamp(1.15 - h / 8.3, 0.0, 1.0) * smoothstep(8.3, 7.0, h);
    vCol = vec3(0.8, 0.88, 1.0);
  }
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float f = warp(gl_Position, id);
  gl_PointSize = grain(uSize * (0.45 + 1.1 * rnd * rnd) * (0.7 + 0.5 * a + 0.6 * f), -mv.z);
  vA = a * (1.0 + 0.5 * f) * smoothstep(0.1, 0.9, -mv.z);
}
`;

// the bodies: far fewer points, each with its own colour
const BODY_VERT = /* glsl */ `
attribute vec3 aCol;
attribute float aA, aS;
varying float vA;
varying vec3 vCol;
${WARP}
void main() {
  float id = float(gl_VertexID);
  float rnd = fract(sin(id * 12.9898) * 43758.5453);
  vec3 p = position + 0.006 * sin(uTime * 0.9 + id * vec3(0.37, 0.71, 1.13));
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float f = warp(gl_Position, id);
  gl_PointSize = max(grain(uSize * aS * (0.35 + 0.6 * rnd) * (0.8 + 0.6 * f), -mv.z), uSize * 0.45); // never sub-pixel: the jet must read from afar
  vA = aA * (0.85 + 0.15 * sin(uTime * 1.5 + id)) * smoothstep(0.1, 0.6, -mv.z);
  // the trail is fine-grained: from far off it should sink into the disk
  if (aS > 0.4 && aS < 0.9) vA *= mix(0.2, 1.0, smoothstep(15.0, 6.0, -mv.z));
  vCol = aCol;
}
`;

const FRAG = /* glsl */ `
varying float vA;
varying vec3 vCol;
uniform float uFade;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float r2 = dot(c, c);
  if (r2 > 0.25) discard;
  gl_FragColor = vec4(vCol * exp(-r2 * 18.0) * (0.18 + 0.82 * vA) * uFade, 1.0);
}
`;

async function loadCloud(name) {
  const res = await fetch(`/points/${name}.bin`);
  if (!res.ok) throw new Error(`${name}.bin: HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  if (buf.byteLength !== N * 8) throw new Error(`${name}.bin: expected ${N * 8} bytes, got ${buf.byteLength}`);
  return new THREE.BufferAttribute(new Int16Array(buf), 4, true);
}

// A small Liftoff rocket straining away from the hole while its exhaust is pulled in,
// and a knot of matter each for jobs and projects.
function buildBodies() {
  const pos = [], col = [], amp = [], size = [];
  const C = (h) => new THREE.Color(h);
  const cream = C("#fcf5e9"), orange = C("#ff8a48"), red = C("#b8320a"), ember = C("#7a2a0c"), warm = C("#fff1d6");
  const put = (v, c, a, s) => (pos.push(v.x, v.y, v.z), col.push(c.r, c.g, c.b), amp.push(a), size.push(s));
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) * 0.82;
  const v = new THREE.Vector3(), c = new THREE.Color();
  BODIES.forEach((b, k) => {
    if (k !== ROCKET) {
      for (let i = 0; i < 700; i++) {
        // dense core, loose shell, a little flattened into the disk
        const s = i < 420 ? 0.05 : 0.14;
        put(v.set(b.pos.x + gauss() * s, gauss() * s * 0.6, b.pos.z + gauss() * s), warm, i < 420 ? 1 : 0.45, 1);
      }
      return;
    }
    const L = 0.5;
    const out = new THREE.Vector3(Math.cos(b.phi), 0, Math.sin(b.phi));
    const fwd = new THREE.Vector3(-out.z, 0, out.x); // against the infall, so the exhaust lines up with the trail
    const axis = out.clone().multiplyScalar(0.08).addScaledVector(fwd, 1).setY(0.25).normalize(); // nose: along the orbit against the infall, climbing
    // its back is turned to the camera that stops above it, so the whole planform shows
    const st = STOPS[k + 1];
    const top = new THREE.Vector3(st.R * Math.cos(st.th), st.h, st.R * Math.sin(st.th)).sub(b.pos).projectOnPlane(axis).normalize();
    top.addScaledVector(out, 0.65).projectOnPlane(axis).normalize(); // banked into a turn away from the hole, which also shows its back to the opening shot
    const wing = new THREE.Vector3().crossVectors(top, axis);
    // s = fraction of the length from the tail, a = out along the wing, t = up off the back (all in lengths)
    const at = (s, a, t) => v.copy(b.pos).addScaledVector(axis, s * L).addScaledVector(wing, a * L).addScaledVector(top, t * L);
    const rnd = Math.random;
    // half the planform, nose to tail: needle nose, shoulders, swept delta wing, notched tail
    const EDGE = [[1, 0], [0.72, 0.045], [0.55, 0.055], [0.12, 0.36], [0.04, 0.36], [0.14, 0.075], [0, 0.06], [0, 0]];
    for (let i = 0; i < 1800; i++) {
      // the outline carries the shape, so it is drawn firm and reads even as a few pixels
      const e = (rnd() * (EDGE.length - 1)) | 0, f = rnd(), [s0, a0] = EDGE[e], [s1, a1] = EDGE[e + 1];
      put(at(lerp(s0, s1, f), (i % 2 ? 1 : -1) * lerp(a0, a1, f), 0), cream, 0.75, 0.3);
    }
    for (let i = 0; i < 1100; i++) {
      // a faint skin inside it
      const q = 0.04 + rnd() * 0.96, a = rnd() * 0.36;
      const lead = q > 0.72 ? ((1 - q) / 0.28) * 0.045 : q > 0.55 ? 0.05 : q > 0.12 ? 0.055 + ((0.55 - q) / 0.43) * 0.305 : 0.36;
      if (a > lead || (a > 0.075 && q < 0.14 - ((a - 0.075) / 0.285) * 0.1)) continue;
      put(at(q, (i % 2 ? 1 : -1) * a, 0), orange, 0.16, 0.3);
    }
    for (let i = 0; i < 260; i++) {
      // twin tail fins standing off the back
      const f = rnd(), h = rnd() < 0.6 ? 1 : rnd();
      put(at(0.24 - 0.2 * f - 0.06 * h, (i % 2 ? 1 : -1) * 0.075, 0.1 * h * (1 - 0.5 * f)), red, 0.6, 0.3);
    }
    for (let i = 0; i < 80; i++) put(at(0.66 + gauss() * 0.05, gauss() * 0.008, 0.02), warm, 1, 0.3); // canopy
    for (let i = 0; i < 160; i++) put(at(-0.03 - rnd() * 0.06, (i % 2 ? 1 : -1) * 0.03 + gauss() * 0.008, gauss() * 0.008), orange, 1, 0.5); // twin engines
    for (let i = 0; i < 3800; i++) {
      // exhaust: leaves along the axis, then the hole takes it, spiralling down into the horizon
      const f = Math.random() ** 1.5;
      const r = b.r - (b.r - 1.5) * f ** 1.5, phi = b.phi - 0.35 * f - 2.25 * f ** 1.6; // leaves straight back, then bends in
      const w = 0.008 + 0.11 * f * (1 - 0.75 * f);
      v.set(r * Math.cos(phi) + gauss() * w, b.pos.y * (1 - f) ** 1.6 + gauss() * w * 0.5, r * Math.sin(phi) + gauss() * w);
      c.lerpColors(cream, orange, Math.min(1, f * 12)).lerp(ember, f);
      put(v, c, 0.1 + 0.6 * (1 - f) ** 2.5, 0.5 + 0.3 * f);
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("aCol", new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute("aA", new THREE.Float32BufferAttribute(amp, 1));
  geo.setAttribute("aS", new THREE.Float32BufferAttribute(size, 1));
  return geo;
}

async function start() {
  const canvas = document.getElementById("stage");
  const root = document.documentElement;
  const sections = [...document.querySelectorAll("[data-stage]")];
  const labels = sections.map((s) => s.querySelector(".co"));
  const slides = sections.map((s) => [...s.querySelectorAll(".slide")]);
  const depth = document.getElementById("depth");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  console.assert(sections.length === STOPS.length + 1, "one section per camera stop, plus the ending");

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  const bh = await loadCloud("blackhole");

  const camera = new THREE.PerspectiveCamera(35, 1, 0.05, 100);
  const shared = {
    uTime: { value: 0 }, uFade: { value: 1 }, uSize: { value: 4 }, uAspect: { value: 1 },
    uMouse: { value: new THREE.Vector3() },
  };
  const uniforms = {
    ...shared,
    uMotion: { value: still ? 0 : 1 }, uEye: { value: new THREE.Vector3() },
    uSpec: { value: SPECTRUM.map((h) => new THREE.Color(h)) },
  };
  const additive = { blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fragmentShader: FRAG };

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  geo.setAttribute("aBH", bh);
  const points = new THREE.Points(geo, new THREE.ShaderMaterial({ ...additive, uniforms, vertexShader: VERT }));
  const bodies = new THREE.Points(buildBodies(), new THREE.ShaderMaterial({ ...additive, uniforms: shared, vertexShader: BODY_VERT }));
  points.frustumCulled = bodies.frustumCulled = false;
  // the event horizon: draws nothing but hides whatever is behind it
  const horizon = new THREE.Mesh(new THREE.SphereGeometry(1.44, 64, 32), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);
  scene.add(horizon, points, bodies);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.22, 0.2, 0.6));
  composer.addPass(new OutputPass());

  sections.forEach((sec) =>
    // tabbing into a chapter that is faded out brings it on stage
    sec.addEventListener("focusin", () => {
      if (+sec.style.getPropertyValue("--o") < 0.5) sec.scrollIntoView();
    }),
  );

  let narrow = false;
  let tops = [];
  function resize() {
    const dpr = Math.min(devicePixelRatio, 2);
    renderer.setPixelRatio(dpr);
    renderer.setSize(innerWidth, innerHeight, false);
    composer.setPixelRatio(dpr);
    composer.setSize(innerWidth, innerHeight);
    shared.uSize.value = (innerHeight * dpr) / 330;
    shared.uAspect.value = camera.aspect = innerWidth / innerHeight;
    narrow = innerWidth < 860;
    tops = sections.map((s) => s.offsetTop);
  }
  addEventListener("resize", resize);
  new ResizeObserver(resize).observe(document.body);
  resize();

  // cursor: eased position, and a strength that fades when the pointer rests
  const mouse = { x: 0, y: 0, at: -1e9 };
  if (!still) {
    addEventListener("pointermove", (e) => {
      mouse.x = (e.clientX / innerWidth) * 2 - 1;
      mouse.y = 1 - (e.clientY / innerHeight) * 2;
      mouse.at = performance.now();
    });
  }

  const clock = new THREE.Clock();
  let sy = scrollY; // eased scroll position, so wheel steps become one continuous glide
  const p = new THREE.Vector3(), look = new THREE.Vector3();

  function frame() {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    // Each chapter holds the camera still while its section scrolls by; the fall to the
    // next one happens in a zone straddling the boundary between the two sections.
    sy = still ? scrollY : sy + (scrollY - sy) * (1 - Math.exp(-clock.getDelta() * 7));
    const v = sy + innerHeight / 2, zone = innerHeight * 0.45;
    let i = 0;
    while (i < tops.length - 2 && v >= tops[i + 1] + zone) i++;
    const j = i + 1;
    const t = clamp01((v - tops[j] + zone) / (2 * zone));
    const last = i === STOPS.length - 1; // from the innermost body, over the edge, into the dark

    const A = STOPS[i], B = last ? DIVE : STOPS[j];
    const ts = last ? smooth(t / 0.6) : smooth(t);
    // phones see less of the scene sideways, so the opening shot stands further back
    const far = (s) => (narrow && s === STOPS[0] ? 1.7 : 1);
    const R = lerp(A.R * far(A), B.R * far(B), ts), th = lerp(A.th, B.th, ts);
    camera.position.set(R * Math.cos(th), lerp(A.h * far(A), B.h * far(B), ts), R * Math.sin(th));
    camera.fov = lerp(A.fov, B.fov, ts);
    camera.up.set(0, 1, 0);
    const aim = (s) => (narrow && s.tight) || s.look;
    camera.lookAt(look.lerpVectors(aim(A), aim(B), ts));
    camera.rotateZ(lerp(A.roll, B.roll, ts));
    // phones: copy sits at the bottom, so tip the view to lift the subject clear of it
    if (narrow && i + ts > 0.5) camera.rotateX(-0.16 * smooth(i + ts - 0.5));
    // past the horizon there is nothing left to see
    const fade = last ? 1 - smooth((t - 0.3) / 0.3) : 1;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    uniforms.uEye.value.copy(camera.position);
    shared.uFade.value = fade;
    if (!still) shared.uTime.value = clock.elapsedTime;
    const m = shared.uMouse.value;
    m.x += (mouse.x - m.x) * 0.12;
    m.y += (mouse.y - m.y) * 0.12;
    m.z += ((performance.now() - mouse.at < 1400 ? 1 : 0) - m.z) * 0.06;

    sections.forEach((sec, k) => {
      const o = k === i ? 1 - smooth(t / 0.35) : k === j ? smooth((t - 0.65) / 0.35) : 0;
      sec.style.setProperty("--o", o.toFixed(3));
      sec.toggleAttribute("data-off", o < 0.01);
      if (o < 0.01) return;
      const body = BODIES[k - 1];
      if (body && labels[k]) {
        // pin the copy to its body, on whichever side has room
        p.copy(body.label).project(camera);
        labels[k].classList.toggle("l", p.x > 0 && body.label === body.pos);
        labels[k].style.transform = `translate(${((p.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px, ${((0.5 - p.y * 0.5) * innerHeight).toFixed(1)}px)`;
      }
      // the camera waits here while the section's slides scroll through one spot:
      // each rises and fades out at the top as the next rises in from below
      const n = slides[k].length;
      const x = clamp01((v - tops[k] - zone) / (sec.offsetHeight - 2 * zone)) * n;
      slides[k].forEach((el, m) => {
        let d = x - m - 0.5; // 0 = centred; the first and last rest there at either end
        if (!m) d = Math.max(d, 0);
        if (m === n - 1) d = Math.min(d, 0);
        const so = 1 - smooth((Math.abs(d) - 0.2) / 0.28);
        el.style.opacity = so.toFixed(3);
        el.style.visibility = so < 0.01 ? "hidden" : "";
        el.style.transform = `translateY(${(-d * innerHeight * 0.3).toFixed(1)}px)`;
      });
    });
    if (depth) depth.textContent = fade < 0.01 ? "r < rₛ" : `r = ${(camera.position.length() / 1.44).toFixed(2)} rₛ`;

    composer.render();
  }
  frame();
  root.classList.add("live");
}

start().catch((err) => {
  // no WebGL or a missing asset: the Blender still stays up as the backdrop
  console.error(err);
  document.documentElement.classList.add("no-gl");
});
