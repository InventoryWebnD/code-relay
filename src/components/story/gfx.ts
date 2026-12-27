import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * The look of the relay world: procedural noise → albedo / normal / roughness
 * maps, one shared atmosphere (sky, haze, sun) that every material and the
 * water read from, and a small physically based material factory.
 * Nothing here is downloaded: all textures are generated on the device.
 */

/** still water level; the track runs about 1.2 above it */
export const WATER_Y = -1.25;

export type Tier = "high" | "low";

/** deterministic random */
export function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* -------------------------------------------------------------------------- */
/* Procedural noise                                                            */
/* -------------------------------------------------------------------------- */

const lattice = (() => {
  const r = rng(1337);
  return Float32Array.from({ length: 65536 }, () => r());
})();

/** value noise that tiles every `period` cells */
function vnoise(x: number, y: number, period: number, salt: number) {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  let fx = x - xi;
  let fy = y - yi;
  fx = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  fy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const m = (v: number) => ((v % period) + period) % period;
  const h = (a: number, b: number) => lattice[(m(a) * 157 + m(b) * 1009 + salt * 7919) & 65535];
  const a = h(xi, yi);
  const b = h(xi + 1, yi);
  const c = h(xi, yi + 1);
  const d = h(xi + 1, yi + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

/** tiling fractal noise in 0..1 over the unit square */
export function fbm(u: number, v: number, cells: number, octaves: number, salt = 0) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let p = cells;
  for (let i = 0; i < octaves; i++) {
    sum += vnoise(u * p, v * p, p, salt + i) * amp;
    norm += amp;
    amp *= 0.5;
    p *= 2;
  }
  return sum / norm;
}

function dataTexture(size: number, fill: (u: number, v: number, out: number[]) => void, srgb = false) {
  const d = new Uint8Array(size * size * 4);
  const px = [0, 0, 0, 1];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      px[3] = 1;
      fill(x / size, y / size, px);
      const i = (y * size + x) * 4;
      for (let k = 0; k < 4; k++) d[i + k] = Math.max(0, Math.min(255, Math.round(px[k] * 255)));
    }
  const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}

/** normal map from a tiling height function; the height goes in alpha */
function normalFrom(size: number, height: (u: number, v: number) => number, strength: number) {
  const h = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) h[y * size + x] = height(x / size, y / size);
  const at = (x: number, y: number) => h[((y + size) % size) * size + ((x + size) % size)];
  return dataTexture(size, (u, v, o) => {
    const x = Math.round(u * size);
    const y = Math.round(v * size);
    const dx = (at(x - 1, y) - at(x + 1, y)) * strength;
    const dy = (at(x, y - 1) - at(x, y + 1)) * strength;
    const l = 1 / Math.hypot(dx, dy, 1);
    o[0] = dx * l * 0.5 + 0.5;
    o[1] = dy * l * 0.5 + 0.5;
    o[2] = l * 0.5 + 0.5;
    o[3] = at(x, y);
  });
}

const memo = new Map<string, THREE.Texture>();
const once = (key: string, make: () => THREE.Texture) => {
  let t = memo.get(key);
  if (!t) memo.set(key, (t = make()));
  return t;
};

export const tex = {
  /** r,g: soft fractals · b: fine grain · a: ridged */
  noise: () =>
    once("noise", () =>
      dataTexture(256, (u, v, o) => {
        o[0] = fbm(u, v, 4, 6, 1);
        o[1] = fbm(u, v, 5, 5, 11);
        o[2] = fbm(u, v, 32, 3, 21);
        o[3] = 1 - Math.abs(fbm(u, v, 4, 5, 31) * 2 - 1);
      })
    ),
  /** wind ripples */
  water: () => once("water", () => normalFrom(256, (u, v) => fbm(u, v, 6, 5, 41) * 0.75 + (1 - Math.abs(fbm(u, v, 9, 4, 51) * 2 - 1)) * 0.35, 9)),
  /** rubber crumb of a running track */
  crumb: () => once("crumb", () => normalFrom(256, (u, v) => fbm(u, v, 64, 2, 61), 3.2)),
  /** weathered rock / packed earth */
  rock: () => once("rock", () => normalFrom(256, (u, v) => Math.pow(1 - Math.abs(fbm(u, v, 5, 6, 71) * 2 - 1), 2) * 0.7 + fbm(u, v, 24, 3, 81) * 0.4, 7)),
  /** cast concrete */
  concrete: () => once("concrete", () => normalFrom(256, (u, v) => fbm(u, v, 12, 5, 91), 2.4)),
  /** woven cloth */
  weave: () =>
    once("weave", () =>
      normalFrom(
        128,
        (u, v) => {
          const n = 32;
          const a = Math.sin(u * n * Math.PI * 2);
          const b = Math.sin(v * n * Math.PI * 2);
          const over = (Math.floor(u * n) + Math.floor(v * n)) % 2 ? Math.abs(a) : Math.abs(b);
          return over * 0.5 + fbm(u, v, 32, 2, 101) * 0.25;
        },
        1.6
      )
    ),
};

/* -------------------------------------------------------------------------- */
/* One atmosphere, shared by the sky dome, the haze, the water and the lights  */
/* -------------------------------------------------------------------------- */

export const air = {
  uTop: { value: new THREE.Color("#1a0b14") },
  uMid: { value: new THREE.Color("#5a1c28") },
  uHor: { value: new THREE.Color("#dd5a2e") },
  uSun: { value: new THREE.Color("#ff8a3c") },
  uSunDir: { value: new THREE.Vector3(0.35, 0.02, -1).normalize() },
  /** 0 hidden below the horizon … 1 fully risen */
  uSunUp: { value: 0 },
  uNight: { value: 1 },
  uTime: { value: 0 },
  uHaze: { value: 0.0034 },
  uNoise: { value: null as THREE.Texture | null },
};

/** sky radiance in a direction; `clouds` adds the lit cloud deck */
export const SKY_GLSL = /* glsl */ `
  uniform vec3 uTop, uMid, uHor, uSun, uSunDir;
  uniform float uSunUp, uNight, uTime, uHaze;
  uniform sampler2D uNoise;

  vec3 skyBase(vec3 d) {
    float h = max(d.y, 0.0);
    float s = max(dot(d, uSunDir), 0.0);
    // the dawn band is brighter and warmer toward the sun
    float toward = 0.42 + 0.58 * pow(max(dot(normalize(vec2(d.x, d.z) + 1e-5), normalize(uSunDir.xz)) * 0.5 + 0.5, 0.0), 1.6);
    vec3 hor = mix(mix(uMid, uHor, 0.38), uHor, toward);
    vec3 col = mix(hor, uMid, smoothstep(0.0, 0.2, h));
    col = mix(col, uTop, smoothstep(0.1, 0.72, h));
    // forward scattering around the sun
    col += uSun * (pow(s, 5.0) * 0.2 + pow(s, 48.0) * 0.4) * (0.45 + 0.55 * uSunUp);
    return col;
  }

  vec3 skyFull(vec3 d, float detail) {
    vec3 col = skyBase(d);
    float s = max(dot(d, uSunDir), 0.0);
    if (d.y > 0.006) {
      // a high, wind-combed cloud deck projected onto a plane
      vec2 p = d.xz / (d.y + 0.11);
      vec2 drift = vec2(uTime * 0.0035, uTime * 0.0012);
      float n = texture2D(uNoise, p * vec2(0.075, 0.13) + drift).r;
      float n2 = texture2D(uNoise, p * vec2(0.19, 0.36) - drift * 1.7).g;
      float n3 = detail > 0.5 ? texture2D(uNoise, p * vec2(0.55, 0.9) + drift).b : 0.5;
      float c = smoothstep(0.5, 0.78, n * 0.62 + n2 * 0.3 + n3 * 0.14);
      c *= smoothstep(0.006, 0.13, d.y) * (1.0 - smoothstep(0.55, 0.95, d.y) * 0.6);
      float edge = smoothstep(0.75, 0.15, c);
      vec3 shade = mix(uMid * 0.85, uTop * 0.9, 0.4);
      vec3 lit = mix(uHor * 1.02, uSun * 1.5, pow(s, 3.0) * 0.75);
      col = mix(col, mix(shade, lit, 0.3 + 0.7 * edge * (0.45 + 0.55 * s)), c * 0.8);
    }
    return col;
  }

  vec3 sunDisc(vec3 d) {
    float s = max(dot(d, uSunDir), 0.0);
    return uSun * (smoothstep(0.99962, 0.99984, s) * 14.0 + pow(s, 1400.0) * 2.2) * uSunUp;
  }

  /** aerial perspective: distance haze that thickens low over the water */
  vec3 applyAir(vec3 col, vec3 toFrag) {
    float dist = length(toFrag);
    vec3 d = toFrag / max(dist, 1e-4);
    float y = cameraPosition.y + toFrag.y;
    float low = exp(-max(y + 1.0, 0.0) * 0.085);
    float f = 1.0 - exp(-pow(dist * uHaze * (0.55 + 0.75 * low), 1.45));
    vec3 hazeCol = skyBase(normalize(vec3(d.x, 0.035 + max(d.y, 0.0) * 0.4, d.z)));
    return mix(col, hazeCol, clamp(f, 0.0, 1.0));
  }
`;

/* -------------------------------------------------------------------------- */
/* Physically based materials                                                  */
/* -------------------------------------------------------------------------- */

export type PbrOpts = {
  color?: string;
  rough?: number;
  metal?: number;
  normal?: THREE.Texture;
  /** texture repeats (uv space) */
  repeat?: number | [number, number];
  bump?: number;
  emissive?: string;
  glow?: number;
  side?: THREE.Side;
  vertexColors?: boolean;
  env?: number;
  /** cloth-like edge sheen (0..1), done as a cheap fresnel */
  sheen?: number;
  sheenColor?: string;
  map?: THREE.Texture;
  alphaTest?: number;
  /** extra GLSL hooks */
  patch?: (shader: THREE.WebGLProgramParametersWithUniforms) => void;
  patchKey?: string;
};

/** a standard PBR material that sits in our atmosphere instead of flat fog */
export function pbr(o: PbrOpts = {}) {
  const m = new THREE.MeshStandardMaterial({
    color: o.color ?? "#ffffff",
    roughness: o.rough ?? 0.7,
    metalness: o.metal ?? 0,
    side: o.side ?? THREE.FrontSide,
    vertexColors: o.vertexColors ?? false,
    envMapIntensity: o.env ?? 1,
    alphaTest: o.alphaTest ?? 0,
  });
  if (o.map) m.map = o.map;
  if (o.emissive) {
    m.emissive = new THREE.Color(o.emissive);
    m.emissiveIntensity = o.glow ?? 1;
  }
  if (o.normal) {
    // shared data, private repeat
    const n = o.normal.clone();
    const [rx, ry] = Array.isArray(o.repeat) ? o.repeat : [o.repeat ?? 1, o.repeat ?? 1];
    n.repeat.set(rx, ry);
    n.needsUpdate = true;
    m.normalMap = n;
    m.normalScale.setScalar(o.bump ?? 1);
  }
  const sheen = { value: o.sheen ?? 0 };
  const sheenColor = { value: new THREE.Color(o.sheenColor ?? "#ffffff") };
  m.onBeforeCompile = (s) => {
    air.uNoise.value ??= tex.noise();
    Object.assign(s.uniforms, air, { uSheen: sheen, uSheenColor: sheenColor });
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vToFrag;")
      .replace("#include <fog_vertex>", "vToFrag = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\nvarying vec3 vToFrag;\nuniform float uSheen; uniform vec3 uSheenColor;\n${SKY_GLSL}`)
      .replace(
        "#include <opaque_fragment>",
        `if (uSheen > 0.0) {
          float fr = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 3.0);
          outgoingLight += uSheenColor * fr * uSheen;
        }
        outgoingLight = applyAir(outgoingLight, vToFrag);
        #include <opaque_fragment>`
      );
    o.patch?.(s);
  };
  m.customProgramCacheKey = () => `air:${o.patchKey ?? ""}`;
  return m;
}

const shared = new Map<string, THREE.Material>();
/** the same material instance for the same key (static props) */
export function sharedPbr(key: string, make: () => THREE.Material) {
  let m = shared.get(key);
  if (!m) shared.set(key, (m = make()));
  return m;
}

/** unlit, over-bright colour that blooms: lamps, screens, the baton */
export function glow(color: string, intensity = 3) {
  return sharedPbr(`g:${color}:${intensity}`, () => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), toneMapped: false })) as THREE.MeshBasicMaterial;
}

/** gentle wind for instanced plants: bends with height (position.y), phase from the instance */
export function windPatch(amount: number) {
  return (s: THREE.WebGLProgramParametersWithUniforms) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float uTime;").replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        float wp = instanceMatrix[3].x * 0.35 + instanceMatrix[3].z * 0.27;
        float wb = position.y * position.y * ${amount.toFixed(4)};
        transformed.x += (sin(uTime * 1.3 + wp) + 0.45 * sin(uTime * 3.1 + wp * 2.3 + position.x * 2.0)) * wb;
        transformed.z += cos(uTime * 1.05 + wp * 1.4) * wb * 0.6;
      #endif`
    );
  };
}

/* -------------------------------------------------------------------------- */
/* Modelling helpers                                                           */
/* -------------------------------------------------------------------------- */

/**
 * A soft tube whose radius changes along a curve, closed with round ends.
 * Webby's limbs, hair and most organic shapes are made of these.
 */
export function softTube(pts: THREE.Vector3[], radii: number[], { seg = 18, sides = 12, flat = 1 }: { seg?: number; sides?: number; flat?: number } = {}) {
  const c = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  const frames = c.computeFrenetFrames(seg, false);
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const rad = (t: number) => {
    const x = t * (radii.length - 1);
    const i = Math.min(Math.floor(x), radii.length - 2);
    const f = THREE.MathUtils.smoothstep(x - i, 0, 1);
    return radii[i] + (radii[i + 1] - radii[i]) * f;
  };
  const caps = 4;
  type Ring = { t: number; push: number; k: number };
  const rings: Ring[] = [];
  for (let i = 0; i < caps; i++) {
    const a = (i / caps) * (Math.PI / 2);
    rings.push({ t: 0, push: -Math.cos(a), k: Math.max(Math.sin(a), 0.001) });
  }
  for (let i = 0; i <= seg; i++) rings.push({ t: i / seg, push: 0, k: 1 });
  for (let i = caps - 1; i >= 0; i--) {
    const a = (i / caps) * (Math.PI / 2);
    rings.push({ t: 1, push: Math.cos(a), k: Math.max(Math.sin(a), 0.001) });
  }
  const p = new THREE.Vector3();
  rings.forEach((r, ri) => {
    const fi = Math.round(r.t * seg);
    c.getPoint(r.t, p);
    const R = rad(r.t);
    const T = frames.tangents[fi];
    const N = frames.normals[fi];
    const B = frames.binormals[fi];
    for (let s = 0; s <= sides; s++) {
      const a = (s / sides) * Math.PI * 2;
      const x = Math.cos(a) * R * r.k;
      const y = Math.sin(a) * R * r.k * flat;
      pos.push(p.x + N.x * x + B.x * y + T.x * r.push * R, p.y + N.y * x + B.y * y + T.y * r.push * R, p.z + N.z * x + B.z * y + T.z * r.push * R);
      uv.push(s / sides, ri / rings.length);
      if (ri < rings.length - 1 && s < sides) {
        const a0 = ri * (sides + 1) + s;
        const b0 = a0 + sides + 1;
        idx.push(a0, a0 + 1, b0, b0, a0 + 1, b0 + 1);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** merge many static parts into one draw call (positions, normals, uvs, optional colour) */
export function merge(parts: THREE.BufferGeometry[]) {
  const clean = parts.map((g) => {
    const n = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(n.attributes)) if (!["position", "normal", "uv", "color"].includes(k)) n.deleteAttribute(k);
    return n;
  });
  return mergeGeometries(clean, false)!;
}

export function tint(g: THREE.BufferGeometry, color: string | THREE.Color) {
  const c = new THREE.Color(color);
  const n = g.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(a, 3));
  return g;
}

/** noise-displaced boulder, smooth-shaded */
export function boulder(seed: number, detail = 3) {
  const raw = new THREE.IcosahedronGeometry(1, detail);
  raw.deleteAttribute("normal");
  raw.deleteAttribute("uv");
  const g = mergeVertices(raw, 1e-4);
  const p = g.attributes.position as THREE.BufferAttribute;
  const uv = new Float32Array(p.count * 2);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).normalize();
    const n = fbm(v.x * 0.5 + 0.5 + seed * 0.13, v.y * 0.5 + v.z * 0.31 + 0.5, 3, 4, seed);
    const m = fbm(v.z * 0.5 + 0.5, v.x * 0.5 + v.y * 0.4 + 0.5, 4, 3, seed + 9);
    v.multiplyScalar(0.62 + n * 0.55 + m * 0.18);
    p.setXYZ(i, v.x, v.y * 0.72, v.z);
    uv.set([v.x * 0.7 + v.y * 0.4, v.z * 0.7 + v.y * 0.4], i * 2);
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}
