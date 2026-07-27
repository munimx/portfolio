import * as THREE from 'three'

// ---------------------------------------------------------------------------
// Simplex noise (Ashima / IQ) shared by the vertex shaders
// ---------------------------------------------------------------------------
const NOISE_GLSL = /* glsl */ `
vec3 mod289(vec3 x){ return x - floor(x * (1.0/289.0)) * 289.0; }
vec4 mod289(vec4 x){ return x - floor(x * (1.0/289.0)) * 289.0; }
vec4 permute(vec4 x){ return mod289(((x*34.0)+1.0)*x); }
vec4 taylorInvSqrt(vec4 r){ return 1.79284291400159 - 0.85373472095314 * r; }

float snoise(vec3 v){
  const vec2 C = vec2(1.0/6.0, 1.0/3.0);
  const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);

  vec3 i  = floor(v + dot(v, C.yyy));
  vec3 x0 = v - i + dot(i, C.xxx);

  vec3 g = step(x0.yzx, x0.xyz);
  vec3 l = 1.0 - g;
  vec3 i1 = min(g.xyz, l.zxy);
  vec3 i2 = max(g.xyz, l.zxy);

  vec3 x1 = x0 - i1 + C.xxx;
  vec3 x2 = x0 - i2 + C.yyy;
  vec3 x3 = x0 - D.yyy;

  i = mod289(i);
  vec4 p = permute(permute(permute(
            i.z + vec4(0.0, i1.z, i2.z, 1.0))
          + i.y + vec4(0.0, i1.y, i2.y, 1.0))
          + i.x + vec4(0.0, i1.x, i2.x, 1.0));

  float n_ = 0.142857142857;
  vec3 ns = n_ * D.wyz - D.xzx;

  vec4 j = p - 49.0 * floor(p * ns.z * ns.z);

  vec4 x_ = floor(j * ns.z);
  vec4 y_ = floor(j - 7.0 * x_);

  vec4 x = x_ * ns.x + ns.yyyy;
  vec4 y = y_ * ns.x + ns.yyyy;
  vec4 h = 1.0 - abs(x) - abs(y);

  vec4 b0 = vec4(x.xy, y.xy);
  vec4 b1 = vec4(x.zw, y.zw);

  vec4 s0 = floor(b0) * 2.0 + 1.0;
  vec4 s1 = floor(b1) * 2.0 + 1.0;
  vec4 sh = -step(h, vec4(0.0));

  vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
  vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;

  vec3 p0 = vec3(a0.xy, h.x);
  vec3 p1 = vec3(a0.zw, h.y);
  vec3 p2 = vec3(a1.xy, h.z);
  vec3 p3 = vec3(a1.zw, h.w);

  vec4 norm = taylorInvSqrt(vec4(dot(p0,p0), dot(p1,p1), dot(p2,p2), dot(p3,p3)));
  p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;

  vec4 m = max(0.6 - vec4(dot(x0,x0), dot(x1,x1), dot(x2,x2), dot(x3,x3)), 0.0);
  m = m * m;
  return 42.0 * dot(m*m, vec4(dot(p0,x0), dot(p1,x1), dot(p2,x2), dot(p3,x3)));
}
`

const BLOB_VERT = /* glsl */ `
uniform float uTime;
uniform float uAmp;
uniform float uFreq;

varying vec3 vNormal;
varying vec3 vWorldPos;
varying float vNoise;

${NOISE_GLSL}

float displace(vec3 p){
  float n = snoise(p * uFreq + vec3(0.0, 0.0, uTime * 0.18));
  n += 0.35 * snoise(p * uFreq * 2.6 + vec3(uTime * 0.3));
  return n;
}

void main(){
  float n = displace(position);
  vec3 pos = position + normal * n * uAmp;

  // Recompute the normal from two displaced neighbours on the tangent plane
  float e = 0.08;
  vec3 tangent = normalize(cross(normal, vec3(0.0, 1.0, 0.001)));
  vec3 bitangent = normalize(cross(normal, tangent));
  vec3 pT = position + tangent * e;
  vec3 pB = position + bitangent * e;
  pT += normal * displace(pT) * uAmp;
  pB += normal * displace(pB) * uAmp;
  vec3 newNormal = normalize(cross(pT - pos, pB - pos));

  vNoise = n;
  vNormal = normalize(normalMatrix * newNormal);
  vec4 worldPos = modelMatrix * vec4(pos, 1.0);
  vWorldPos = worldPos.xyz;
  gl_Position = projectionMatrix * viewMatrix * worldPos;
}
`

const BLOB_FRAG = /* glsl */ `
uniform float uHue;
uniform vec3 uAccent;

varying vec3 vNormal;
varying vec3 vWorldPos;
varying float vNoise;

vec3 palette(float t){
  return 0.5 + 0.5 * cos(6.28318 * (t + vec3(0.0, 0.33, 0.67)));
}

void main(){
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorldPos);

  float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.4);

  // Two soft studio lights
  vec3 L1 = normalize(vec3(0.6, 0.9, 0.8));
  vec3 L2 = normalize(vec3(-0.8, -0.3, 0.5));
  float diff = max(dot(N, L1), 0.0) * 0.55 + max(dot(N, L2), 0.0) * 0.25;
  float spec = pow(max(dot(reflect(-L1, N), V), 0.0), 40.0);

  // Iridescent film driven by fresnel + surface noise, hue shifted on scroll
  vec3 irid = palette(fresnel * 0.9 + vNoise * 0.22 + uHue);

  vec3 base = vec3(0.055, 0.055, 0.07);
  vec3 col = base + diff * vec3(0.10, 0.10, 0.12);
  col += irid * fresnel * 0.85;
  col += uAccent * pow(fresnel, 3.5) * 0.55;
  col += spec * vec3(0.9);

  gl_FragColor = vec4(col, 1.0);
}
`

const PARTICLE_VERT = /* glsl */ `
uniform float uTime;
uniform float uPixelRatio;
attribute float aScale;
attribute float aSpeed;
varying float vAlpha;

void main(){
  vec3 pos = position;
  pos.y += sin(uTime * aSpeed + position.x * 4.0) * 0.18;
  pos.x += cos(uTime * aSpeed * 0.8 + position.y * 3.0) * 0.14;

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aScale * uPixelRatio * (10.0 / -mv.z);
  vAlpha = smoothstep(6.0, 2.5, -mv.z) * 0.65 + 0.1;
}
`

const PARTICLE_FRAG = /* glsl */ `
varying float vAlpha;

void main(){
  float d = distance(gl_PointCoord, vec2(0.5));
  float a = smoothstep(0.5, 0.1, d) * vAlpha;
  gl_FragColor = vec4(vec3(0.92), a * 0.5);
}
`

// ---------------------------------------------------------------------------

export function createScene(canvas, { reducedMotion = false } = {}) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  })
  renderer.setClearColor(0x0a0a0c, 1)

  const scene = new THREE.Scene()
  scene.fog = new THREE.Fog(0x0a0a0c, 6, 11)

  const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 30)
  camera.position.set(0, 0, 5)

  const uniforms = {
    uTime: { value: 0 },
    uAmp: { value: 0.32 },
    uFreq: { value: 0.9 },
    uHue: { value: 0.0 },
    uAccent: { value: new THREE.Color('#d7ff3f') },
  }

  const group = new THREE.Group()
  scene.add(group)

  const blob = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.45, 64),
    new THREE.ShaderMaterial({
      vertexShader: BLOB_VERT,
      fragmentShader: BLOB_FRAG,
      uniforms,
    })
  )
  group.add(blob)

  // Particle field
  const COUNT = 500
  const positions = new Float32Array(COUNT * 3)
  const scales = new Float32Array(COUNT)
  const speeds = new Float32Array(COUNT)
  for (let i = 0; i < COUNT; i++) {
    const r = 2.4 + Math.random() * 2.6
    const theta = Math.random() * Math.PI * 2
    const phi = Math.acos(2 * Math.random() - 1)
    positions[i * 3 + 0] = r * Math.sin(phi) * Math.cos(theta)
    positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta) * 0.7
    positions[i * 3 + 2] = r * Math.cos(phi) * 0.6
    scales[i] = 4 + Math.random() * 9
    speeds[i] = 0.3 + Math.random() * 0.8
  }
  const particleGeo = new THREE.BufferGeometry()
  particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  particleGeo.setAttribute('aScale', new THREE.BufferAttribute(scales, 1))
  particleGeo.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1))
  const particleUniforms = {
    uTime: uniforms.uTime,
    uPixelRatio: { value: 1 },
  }
  const particles = new THREE.Points(
    particleGeo,
    new THREE.ShaderMaterial({
      vertexShader: PARTICLE_VERT,
      fragmentShader: PARTICLE_FRAG,
      uniforms: particleUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  )
  group.add(particles)

  // Layout: keep the blob to the right of the hero copy on wide screens
  const layout = () => {
    blob.position.x = window.innerWidth > 820 ? 1.25 : 0
    blob.position.y = window.innerWidth > 820 ? 0 : 0.35
  }

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio, 2)
    renderer.setPixelRatio(dpr)
    renderer.setSize(window.innerWidth, window.innerHeight)
    camera.aspect = window.innerWidth / window.innerHeight
    camera.updateProjectionMatrix()
    particleUniforms.uPixelRatio.value = dpr
    layout()
    if (reducedMotion) renderer.render(scene, camera)
  }
  window.addEventListener('resize', resize)
  resize()

  // Mouse parallax (lerped)
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 }
  window.addEventListener('pointermove', (e) => {
    mouse.tx = (e.clientX / window.innerWidth) * 2 - 1
    mouse.ty = (e.clientY / window.innerHeight) * 2 - 1
  })

  let elapsed = 0
  const tick = (delta) => {
    elapsed += delta
    uniforms.uTime.value = elapsed

    mouse.x += (mouse.tx - mouse.x) * 0.045
    mouse.y += (mouse.ty - mouse.y) * 0.045

    blob.rotation.y = elapsed * 0.12 + mouse.x * 0.35
    blob.rotation.x = mouse.y * 0.25
    group.rotation.z = mouse.x * -0.04
    camera.position.x = mouse.x * 0.15
    camera.position.y = mouse.y * -0.1
    camera.lookAt(0, 0, 0)

    renderer.render(scene, camera)
  }

  if (reducedMotion) {
    renderer.render(scene, camera)
  }

  return { group, blob, uniforms, camera, tick, resize }
}
