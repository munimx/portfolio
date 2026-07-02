/**
 * All GLSL for the Control Plane scene.
 * Everything is unlit/emissive — zero lights, zero postprocessing.
 * 5 draw calls total: backdrop, edges, glow sprites, nodes, packets.
 */

export const backdropVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    // Fullscreen triangle-ish quad straight in NDC — ignores camera entirely.
    gl_Position = vec4(position.xy, 0.9999, 1.0);
  }
`;

export const backdropFragment = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;
  uniform vec3 uTop;
  uniform vec3 uBottom;

  void main() {
    vec3 col = mix(uBottom, uTop, vUv.y);
    // Faint drafting-table grid, drifting slowly — printed, not glowing.
    vec2 g = fract(vUv * vec2(90.0, 50.0) + vec2(0.0, uTime * 0.008));
    float line = max(
      smoothstep(0.97, 1.0, g.x),
      smoothstep(0.97, 1.0, g.y)
    );
    col -= line * 0.022;
    // Gentle vignette — aged paper, darker toward the edges.
    float d = distance(vUv, vec2(0.5, 0.55));
    col *= 1.0 - d * 0.09;
    gl_FragColor = vec4(col, 1.0);
  }
`;

export const nodeVertex = /* glsl */ `
  attribute vec3 aOffset;
  attribute float aScale;
  attribute float aActivity;
  attribute vec3 aColor;
  varying float vActivity;
  varying vec3 vColor;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vActivity = aActivity;
    vColor = aColor;
    vec3 transformed = position * aScale + aOffset;
    vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vViewDir = normalize(-mvPosition.xyz);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const nodeFragment = /* glsl */ `
  precision highp float;
  varying float vActivity;
  varying vec3 vColor;
  varying vec3 vNormal;
  varying vec3 vViewDir;
  uniform vec3 uFill;
  uniform vec3 uPaper;
  uniform vec3 uAccent;
  uniform vec3 uHot;
  uniform float uPing;

  void main() {
    float ndv = max(dot(normalize(vNormal), normalize(vViewDir)), 0.0);
    float fresnel = pow(1.0 - ndv, 2.0);
    // Ink-drawn sphere: shaded core, edges dissolving into the paper.
    vec3 col = uFill * (0.72 + ndv * 0.5);
    // Activity floods the node with orange.
    float act = clamp(vActivity, 0.0, 1.0);
    col = mix(col, mix(uAccent, uHot, uPing), act * 0.9);
    col = mix(col, uPaper, fresnel * 0.4);
    gl_FragColor = vec4(col, 1.0);
  }
`;

export const glowVertex = /* glsl */ `
  attribute vec3 aOffset;
  attribute float aScale;
  attribute float aActivity;
  varying float vActivity;
  varying vec2 vUv;

  void main() {
    vActivity = aActivity;
    vUv = uv;
    // View-space billboard: translate to node centre, then offset the quad
    // corner in view space so it always faces the camera.
    vec4 mvPosition = modelViewMatrix * vec4(aOffset, 1.0);
    mvPosition.xy += position.xy * (0.9 + aScale * 0.6);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const glowFragment = /* glsl */ `
  precision highp float;
  varying float vActivity;
  varying vec2 vUv;
  uniform vec3 uAccent;
  uniform vec3 uHot;
  uniform float uPing;

  void main() {
    float d = length(vUv * 2.0 - 1.0);
    float falloff = pow(max(1.0 - d, 0.0), 2.4);
    vec3 col = mix(uAccent, uHot, uPing);
    // Normal blending on paper: a soft orange wash, not a glow.
    gl_FragColor = vec4(col, falloff * vActivity * 0.5);
  }
`;

export const edgeVertex = /* glsl */ `
  attribute float aActivity;
  varying float vActivity;
  void main() {
    vActivity = aActivity;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const edgeFragment = /* glsl */ `
  precision highp float;
  varying float vActivity;
  uniform vec3 uDim;
  uniform vec3 uAccent;
  uniform float uLoad;

  void main() {
    float a = clamp(vActivity, 0.0, 1.0);
    vec3 col = mix(uDim, uAccent, a);
    float alpha = 0.4 + a * 0.55 + uLoad * 0.08;
    gl_FragColor = vec4(col, alpha);
  }
`;

export const packetVertex = /* glsl */ `
  attribute vec3 aFrom;
  attribute vec3 aTo;
  attribute float aBirth;
  attribute float aSpeed;
  attribute float aSeed;
  varying float vSeed;
  varying float vFade;
  uniform float uTime;
  uniform float uLoad;
  uniform float uPixelScale;
  uniform float uAlive;
  uniform float uPacketSpeed;

  void main() {
    vSeed = aSeed;
    // Must match the CPU reroute math in ControlPlaneScene exactly.
    float phase = fract((uTime - aBirth) * aSpeed * uPacketSpeed * (1.0 + uLoad * 1.6));
    // Packets above the alive fraction park at their source, invisible.
    float alive = step(aSeed, uAlive);
    vFade = alive * (0.55 + 0.45 * sin(phase * 3.14159));
    vec3 p = mix(aFrom, aTo, phase);
    vec4 mvPosition = modelViewMatrix * vec4(p, 1.0);
    float size = (0.075 + aSeed * 0.05) * (1.0 + uLoad * 0.5);
    gl_PointSize = size * uPixelScale / max(-mvPosition.z, 0.1);
    gl_Position = projectionMatrix * mvPosition;
  }
`;

export const packetFragment = /* glsl */ `
  precision highp float;
  varying float vSeed;
  varying float vFade;
  uniform vec3 uAccent;
  uniform vec3 uHot;
  uniform float uPing;

  void main() {
    vec2 pc = gl_PointCoord * 2.0 - 1.0;
    float d = length(pc);
    float falloff = pow(max(1.0 - d, 0.0), 2.0);
    vec3 col = mix(uAccent, uHot, clamp(uPing + vSeed * 0.15 - 0.1, 0.0, 1.0));
    gl_FragColor = vec4(col, falloff * vFade);
  }
`;
