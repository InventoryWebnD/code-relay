"use client";

import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { MARK } from "./store";
import { at, distToTrack } from "./track";
import { air, boulder, fbm, merge, pbr, rng, softTube, tex, type Tier, tint, WATER_Y, windPatch } from "./gfx";

const sstep = THREE.MathUtils.smoothstep;

/* -------------------------------------------------------------------------- */
/* Ground colours: wet sand → grass → rock, by height and slope                 */
/* -------------------------------------------------------------------------- */
const SAND = new THREE.Color("#8d7355");
const WET = new THREE.Color("#4a3a2e");
const GRASS = new THREE.Color("#3f5a2a");
const DRY = new THREE.Color("#7d7440");
const FOREST = new THREE.Color("#182c12");
const ROCK = new THREE.Color("#6d5f58");
const c0 = new THREE.Color();

function paint(g: THREE.BufferGeometry, seed: number, grassFrom = 0.45, forested = 0) {
  g.computeVertexNormals();
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const h = p.getY(i) - WATER_Y;
    const z = p.getZ(i);
    const v = fbm(x * 0.031 + 0.5, z * 0.031 + 0.5, 8, 4, seed);
    c0.copy(WET).lerp(SAND, sstep(h, 0.02, 0.3));
    c0.lerp(DRY, sstep(h + (v - 0.5) * 0.6, grassFrom - 0.2, grassFrom + 0.15));
    c0.lerp(GRASS, sstep(h + (v - 0.5) * 1.4, grassFrom, grassFrom + 0.6) * (0.55 + 0.45 * sstep(v, 0.35, 0.6)));
    if (forested) c0.lerp(FOREST, sstep(h, 1.5, 5) * 0.9);
    c0.lerp(ROCK, sstep(1 - n.getY(i), forested ? 0.4 : 0.22, forested ? 0.65 : 0.45));
    c0.multiplyScalar(0.8 + 0.4 * v);
    col.set([c0.r, c0.g, c0.b], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

/* -------------------------------------------------------------------------- */
/* Hills around the lake                                                       */
/* -------------------------------------------------------------------------- */
function hillHeight(x: number, z: number, d: number) {
  const u = x / 900 + 0.5;
  const v = z / 900 + 0.7;
  const shore = 92 + (fbm(u, v, 9, 3, 201) - 0.5) * 90;
  const rise = sstep(d, shore, shore + 230);
  const ridge = Math.pow(1 - Math.abs(fbm(u, v, 5, 6, 211) * 2 - 1), 1.7);
  const roll = fbm(u, v, 14, 5, 221);
  return WATER_Y - 5 + sstep(d, shore - 22, shore + 8) * 6.2 + rise * (5 + ridge * 42 + roll * 16);
}

/** breaks the slopes into tree canopy: clumped light and shade instead of bare ground */
const forest = (s: THREE.WebGLProgramParametersWithUniforms) => {
  s.fragmentShader = s.fragmentShader.replace(
    "#include <color_fragment>",
    `#include <color_fragment>
    {
      vec2 w = (vToFrag + cameraPosition).xz;
      float far = smoothstep(420.0, 120.0, length(vToFrag));
      float a = texture2D(uNoise, w * 0.019).b;
      float b = texture2D(uNoise, w * 0.006 + 0.3).r;
      diffuseColor.rgb *= mix(1.0, 0.45 + 1.1 * a, far) * (0.7 + 0.6 * b);
    }`
  );
};

function Hills({ tier }: { tier: Tier }) {
  const { geo, mat } = useMemo(() => {
    const n = tier === "high" ? 170 : 104;
    const g = new THREE.PlaneGeometry(960, 960, n, n);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, -140);
    const p = g.attributes.position as THREE.BufferAttribute;
    const uv = g.attributes.uv as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      p.setY(i, hillHeight(x, z, distToTrack(x, z)));
      uv.setXY(i, x * 0.11, z * 0.11);
    }
    paint(g, 5, 0.9, 1);
    return { geo: g, mat: pbr({ vertexColors: true, rough: 0.95, normal: tex.rock(), repeat: 1, bump: 0.7, env: 0.75, patchKey: "forest", patch: forest }) };
  }, [tier]);
  return <mesh geometry={geo} material={mat} frustumCulled={false} />;
}

/* -------------------------------------------------------------------------- */
/* Islets: ground under the key moments, and small ones along the way           */
/* -------------------------------------------------------------------------- */
type Islet = { x: number; z: number; r: number; top: number; seed: number; bump: number; palms: number; keep: number };

const TOP = (u: number, drop: number) => at(u).y - drop;

function islets(tier: Tier): Islet[] {
  const r = rng(404);
  const key = (u: number, lat: number, rad: number, top: number, palms: number, keep: number): Islet => {
    const p = at(u, lat);
    return { x: p.x, z: p.z, r: rad, top, seed: Math.round(u * 997 + rad), bump: 0.12, palms, keep };
  };
  const out: Islet[] = [
    key(0.0, 0, 11, TOP(0, 0.72), 5, 4.6),
    key(MARK.fork, -13, 7, WATER_Y + 0.75, 3, 3),
    key(MARK.fork + 0.012, 13, 7, WATER_Y + 0.75, 3, 3),
    key(MARK.pass - 0.035, 0, 25, TOP(MARK.pass - 0.035, 0.74), 8, 17.5),
    key(MARK.arena, 0, 13, TOP(MARK.arena, 0.76), 4, 8.5),
    key(MARK.finish + 0.014, 0, 16, TOP(MARK.finish, 0.76), 7, 8.5),
  ];
  const n = tier === "high" ? 26 : 16;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.3 + r() * 0.4) / n;
    const side = i % 2 ? 1 : -1;
    const lat = side * (12 + Math.pow(r(), 1.3) * 34);
    const p = at(u, lat);
    const rad = 2.6 + r() * 6;
    if (distToTrack(p.x, p.z) < rad + 4.5) continue;
    if (out.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < o.r + rad)) continue;
    out.push({ x: p.x, z: p.z, r: rad, top: WATER_Y + 0.5 + r() * 0.8, seed: 40 + i, bump: 0.5 + r() * 0.9, palms: 1 + Math.floor(rad / 2.4), keep: 0 });
  }
  return out;
}

function isletHeight(s: Islet, dx: number, dz: number) {
  const q = Math.hypot(dx, dz) / s.r;
  const a = Math.atan2(dz, dx) / (Math.PI * 2) + 0.5;
  const wob = 1 + (fbm(a, s.seed * 0.17, 6, 3, s.seed) - 0.5) * 0.55 * (s.keep ? 0.5 : 1);
  const k = 1 - sstep(q / wob, s.keep ? 0.62 : 0.2, 1.12);
  const n = fbm(dx * 0.05 + 0.5, dz * 0.05 + 0.5, 8, 4, s.seed + 3);
  const flat = s.keep ? sstep(Math.hypot(dx, dz), s.keep * 0.8, s.keep * 1.35) : 1;
  return WATER_Y - 1.4 + k * (s.top - WATER_Y + 1.4) + (n - 0.45) * s.bump * 1.8 * k * flat;
}

function isletGeometry(s: Islet) {
  const rings = 18;
  const seg = 44;
  const pos: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= rings; i++) {
    const rr = Math.pow(i / rings, 0.85) * s.r * 1.4;
    for (let j = 0; j <= seg; j++) {
      const a = (j / seg) * Math.PI * 2;
      const dx = Math.cos(a) * rr;
      const dz = Math.sin(a) * rr;
      pos.push(s.x + dx, isletHeight(s, dx, dz), s.z + dz);
      uv.push((s.x + dx) * 0.22, (s.z + dz) * 0.22);
      if (i < rings && j < seg) {
        const a0 = i * (seg + 1) + j;
        const b0 = a0 + seg + 1;
        idx.push(a0, a0 + 1, b0, b0, a0 + 1, b0 + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return paint(g, s.seed);
}

/* -------------------------------------------------------------------------- */
/* Plants                                                                      */
/* -------------------------------------------------------------------------- */

/** a coconut frond, painted once and alpha-tested */
function frondTexture() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 512;
  const g = c.getContext("2d")!;
  const r = rng(3);
  g.lineCap = "round";
  for (let i = 0; i < 78; i++) {
    const t = i / 78;
    const y = 505 - t * 492;
    const len = 60 * Math.pow(Math.sin(Math.min(t * 1.12 + 0.12, 1) * Math.PI), 0.5) * (0.85 + r() * 0.2);
    for (const s of [-1, 1]) {
      const l = 24 + r() * 12;
      g.strokeStyle = `hsl(${78 + r() * 22} ${34 + r() * 16}% ${l}%)`;
      g.lineWidth = 3.4 - t * 1.2;
      g.beginPath();
      g.moveTo(64, y);
      g.quadraticCurveTo(64 + s * len * 0.55, y - 12, 64 + s * len, y - 4 - 22 * (0.6 + t));
      g.stroke();
    }
  }
  g.strokeStyle = "hsl(62 38% 38%)";
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(64, 512);
  g.lineTo(64, 14);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function palmGeometry() {
  // trunk leans, then straightens; height ≈ 1 so instances can scale it
  const pts = [new THREE.Vector3(0, -0.05, 0), new THREE.Vector3(0.05, 0.25, 0.01), new THREE.Vector3(0.13, 0.6, 0.02), new THREE.Vector3(0.17, 1, 0.02)];
  const trunk = softTube(pts, [0.034, 0.021, 0.018, 0.017], { seg: 12, sides: 8 });
  const fronds: THREE.BufferGeometry[] = [];
  const r = rng(12);
  for (let i = 0; i < 17; i++) {
    const seg = 8;
    const g = new THREE.PlaneGeometry(0.19, 1, 2, seg);
    const p = g.attributes.position as THREE.BufferAttribute;
    const len = 0.5 + r() * 0.16;
    const up = i < 6 ? 1.05 + r() * 0.25 : 0.2 + r() * 0.6;
    for (let k = 0; k < p.count; k++) {
      const t = p.getY(k) + 0.5;
      const w = p.getX(k);
      const ang = up - t * (1.75 + (1 - up) * 0.4);
      const y = Math.sin(up) * t * len * 0.8 - t * t * len * (0.5 + (1.2 - up) * 0.28);
      const out = t * len * (0.62 + 0.38 * Math.cos(ang));
      p.setXYZ(k, w, y - Math.abs(w) * 0.55, out);
    }
    g.computeVertexNormals();
    g.rotateY((i / 17) * Math.PI * 2 * 1.618 * 2 + r() * 0.4);
    g.translate(0.17, 1.0, 0.02);
    fronds.push(g);
  }
  return { trunk, fronds: merge(fronds) };
}

function grassGeometry() {
  const blades: THREE.BufferGeometry[] = [];
  const r = rng(8);
  for (let i = 0; i < 9; i++) {
    const g = new THREE.PlaneGeometry(0.035, 1, 1, 3);
    const p = g.attributes.position as THREE.BufferAttribute;
    const h = 0.5 + r() * 0.5;
    const bend = 0.12 + r() * 0.3;
    const col = new Float32Array(p.count * 3);
    for (let k = 0; k < p.count; k++) {
      const t = p.getY(k) + 0.5;
      p.setXYZ(k, p.getX(k) * (1 - t * 0.92), t * h, bend * t * t);
      c0.set("#233216").lerp(new THREE.Color("#8b9a4a"), t);
      col.set([c0.r, c0.g, c0.b], k * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.computeVertexNormals();
    g.rotateY(r() * Math.PI * 2);
    g.translate((r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.3);
    blades.push(g);
  }
  return merge(blades);
}

function lotusGeometry() {
  const petals: THREE.BufferGeometry[] = [];
  [
    [5, 0.35, 0.15],
    [8, 0.75, 0.2],
    [9, 1.15, 0.22],
  ].forEach(([n, open, len], ring) => {
    for (let i = 0; i < n; i++) {
      const g = new THREE.SphereGeometry(1, 8, 6);
      g.scale(0.055, len * 0.55, 0.014);
      const p = g.attributes.position as THREE.BufferAttribute;
      const col = new Float32Array(p.count * 3);
      for (let k = 0; k < p.count; k++) {
        const t = p.getY(k) / (len * 1.1) + 0.5;
        p.setZ(k, p.getZ(k) - Math.sin(t * Math.PI) * 0.035);
        c0.set("#fbe4e4").lerp(new THREE.Color("#d9507e"), t * t);
        col.set([c0.r, c0.g, c0.b], k * 3);
      }
      g.setAttribute("color", new THREE.BufferAttribute(col, 3));
      g.translate(0, len * 0.55, 0);
      g.rotateX(open);
      g.rotateY((i / n) * Math.PI * 2 + ring * 0.4);
      g.translate(0, 0.05, 0);
      petals.push(g);
    }
  });
  const core = new THREE.CylinderGeometry(0.045, 0.028, 0.06, 10);
  core.translate(0, 0.09, 0);
  petals.push(tint(core, "#e0b03c"));
  const m = merge(petals);
  m.computeVertexNormals();
  return m;
}

function padGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  for (let i = 0; i <= 26; i++) {
    const a = 0.16 + (i / 26) * (Math.PI * 2 - 0.32);
    const r = 0.5 + Math.sin(a * 5) * 0.012;
    s.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  s.closePath();
  const g = new THREE.ShapeGeometry(s);
  g.rotateX(-Math.PI / 2);
  return g;
}

function Plants({ tier, spots }: { tier: Tier; spots: Islet[] }) {
  const trunks = useRef<THREE.InstancedMesh>(null);
  const crowns = useRef<THREE.InstancedMesh>(null);
  const grass = useRef<THREE.InstancedMesh>(null);
  const rocks = useRef<THREE.InstancedMesh>(null);
  const pads = useRef<THREE.InstancedMesh>(null);
  const lotus = useRef<THREE.InstancedMesh>(null);

  const g = useMemo(() => {
    const palm = palmGeometry();
    return { palm, grass: grassGeometry(), rock: boulder(4, tier === "high" ? 3 : 2), pad: padGeometry(), lotus: lotusGeometry() };
  }, [tier]);
  const m = useMemo(
    () => ({
      trunk: pbr({ color: "#7c6754", rough: 0.95, normal: tex.rock(), repeat: [2, 14], bump: 0.9, patchKey: "wind1", patch: windPatch(0.02) }),
      frond: pbr({ map: frondTexture(), alphaTest: 0.42, side: THREE.DoubleSide, rough: 0.62, env: 0.9, patchKey: "wind1", patch: windPatch(0.02) }),
      grass: pbr({ vertexColors: true, side: THREE.DoubleSide, rough: 0.8, patchKey: "wind2", patch: windPatch(0.09) }),
      rock: pbr({ color: "#7b6d66", rough: 0.88, normal: tex.rock(), repeat: 1.2, bump: 1.4 }),
      pad: pbr({ color: "#3f6a3c", rough: 0.72, side: THREE.DoubleSide }),
      lotus: pbr({ vertexColors: true, rough: 0.5, side: THREE.DoubleSide, emissive: "#ff8fb0", glow: 0.06 }),
    }),
    []
  );

  const plan = useMemo(() => {
    const r = rng(77);
    const hi = tier === "high";
    const palms: THREE.Matrix4[] = [];
    const blades: THREE.Matrix4[] = [];
    const stones: THREE.Matrix4[] = [];
    const o = new THREE.Object3D();
    for (const s of spots) {
      const place = (rad: number) => {
        const a = r() * Math.PI * 2;
        const dx = Math.cos(a) * rad;
        const dz = Math.sin(a) * rad;
        return { x: s.x + dx, z: s.z + dz, y: isletHeight(s, dx, dz) };
      };
      for (let i = 0; i < s.palms; i++) {
        const p = place(s.keep ? s.keep + (s.r - s.keep) * (0.05 + r() * 0.3) : s.r * r() * 0.5);
        if (p.y < WATER_Y + 0.15 || distToTrack(p.x, p.z) < 4) continue;
        const h = 4.6 + r() * 3.8;
        o.position.set(p.x, p.y, p.z);
        o.rotation.set((r() - 0.5) * 0.16, r() * 6.28, (r() - 0.5) * 0.16);
        o.scale.set(h, h, h);
        o.updateMatrix();
        palms.push(o.matrix.clone());
      }
      const nb = Math.round(s.r * (hi ? 26 : 9));
      for (let i = 0; i < nb; i++) {
        const p = place(s.r * Math.sqrt(r()) * 1.0);
        if (p.y < WATER_Y + 0.05 || distToTrack(p.x, p.z) < 2.7 || (s.r > 20 && Math.hypot(p.x - s.x, p.z - s.z) < 16.6)) continue;
        o.position.set(p.x, p.y - 0.03, p.z);
        o.rotation.set(0, r() * 6.28, 0);
        const k = 0.35 + r() * 0.6;
        o.scale.set(k * 1.4, k, k * 1.4);
        o.updateMatrix();
        blades.push(o.matrix.clone());
      }
      const ns = Math.round(3 + s.r * 0.8);
      for (let i = 0; i < ns; i++) {
        const p = place(s.r * (0.72 + r() * 0.35));
        if (distToTrack(p.x, p.z) < 3.4) continue;
        const k = 0.15 + Math.pow(r(), 2.4) * 0.85;
        o.position.set(p.x, Math.max(p.y, WATER_Y - 0.1) - k * 0.1, p.z);
        o.rotation.set(r() * 0.6, r() * 6.28, r() * 0.6);
        o.scale.set(k * (0.8 + r() * 0.6), k, k * (0.8 + r() * 0.6));
        o.updateMatrix();
        stones.push(o.matrix.clone());
      }
    }
    const lily: THREE.Matrix4[] = [];
    const flowers: THREE.Matrix4[] = [];
    const patches = hi ? 26 : 16;
    for (let i = 0; i < patches; i++) {
      const c = at((i + r()) / patches, (r() < 0.5 ? -1 : 1) * (4.4 + r() * 6));
      const n = hi ? 13 : 9;
      for (let k = 0; k < n; k++) {
        const a = r() * 6.28;
        const d = Math.sqrt(r()) * 2.6;
        const x = c.x + Math.cos(a) * d;
        const z = c.z + Math.sin(a) * d;
        if (distToTrack(x, z) < 2.9 || spots.some((s) => Math.hypot(s.x - x, s.z - z) < s.r * 1.05)) continue;
        const sc = 0.45 + r() * 0.75;
        o.position.set(x, WATER_Y + 0.02 + k * 0.0012, z);
        o.rotation.set(0, r() * 6.28, 0);
        o.scale.set(sc, 1, sc);
        o.updateMatrix();
        lily.push(o.matrix.clone());
        if (k % 4 === 0) {
          const f = 1.1 + r() * 0.8;
          o.scale.set(f, f, f);
          o.position.y = WATER_Y + 0.02;
          o.updateMatrix();
          flowers.push(o.matrix.clone());
        }
      }
    }
    return { palms, blades, stones, lily, flowers };
  }, [spots, tier]);

  useEffect(() => {
    const put = (ref: React.RefObject<THREE.InstancedMesh | null>, list: THREE.Matrix4[]) => {
      if (!ref.current) return;
      list.forEach((mm, i) => ref.current!.setMatrixAt(i, mm));
      ref.current.instanceMatrix.needsUpdate = true;
    };
    put(trunks, plan.palms);
    put(crowns, plan.palms);
    put(grass, plan.blades);
    put(rocks, plan.stones);
    put(pads, plan.lily);
    put(lotus, plan.flowers);
  }, [plan]);

  return (
    <>
      <instancedMesh key={`t${plan.palms.length}`} ref={trunks} args={[g.palm.trunk, m.trunk, plan.palms.length]} castShadow frustumCulled={false} />
      <instancedMesh key={`c${plan.palms.length}`} ref={crowns} args={[g.palm.fronds, m.frond, plan.palms.length]} castShadow frustumCulled={false} />
      <instancedMesh key={`g${plan.blades.length}`} ref={grass} args={[g.grass, m.grass, plan.blades.length]} receiveShadow frustumCulled={false} userData={{ noMirror: true }} />
      <instancedMesh key={`r${plan.stones.length}`} ref={rocks} args={[g.rock, m.rock, plan.stones.length]} castShadow receiveShadow frustumCulled={false} />
      <instancedMesh key={`p${plan.lily.length}`} ref={pads} args={[g.pad, m.pad, plan.lily.length]} receiveShadow frustumCulled={false} userData={{ noMirror: true }} />
      <instancedMesh key={`l${plan.flowers.length}`} ref={lotus} args={[g.lotus, m.lotus, plan.flowers.length]} castShadow frustumCulled={false} />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* A loose flock crossing the dawn                                             */
/* -------------------------------------------------------------------------- */
function Flock({ position }: { position: [number, number, number] }) {
  const { geo, mat, n } = useMemo(() => {
    const n = 17;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, 0.16, -0.12, 0, -0.16, -0.05, 0, 0.2, 1, 0, 0.16, 0.05, 0, 0.2, 0.12, 0, -0.16, -0.05, 0, 0.2, 0, 0, -0.42, 0.05, 0, 0.2], 3));
    const mat = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      transparent: true,
      uniforms: { uTime: air.uTime, uHor: air.uHor, uTop: air.uTop },
      vertexShader: /* glsl */ `
        uniform float uTime; varying float vK;
        void main() {
          vec3 p = position;
          float ph = instanceMatrix[3].x * 3.7;
          float w = abs(p.x);
          float beat = sin(uTime * 7.0 + ph) * smoothstep(-0.4, 0.5, sin(uTime * 0.6 + ph));
          p.y += w * beat * 0.55 + w * w * 0.12;
          vec4 c = instanceMatrix * vec4(p, 1.0);
          c.x += mod(uTime * 2.6, 340.0) - 170.0;
          c.y += sin(uTime * 0.7 + ph) * 0.5;
          vec4 mv = modelViewMatrix * c;
          vK = smoothstep(260.0, 60.0, -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uHor, uTop; varying float vK;
        void main() { gl_FragColor = vec4(mix(uHor * 0.7, uTop * 0.25, vK), 0.9); }`,
    });
    return { geo, mat, n };
  }, []);
  const ref = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const r = rng(66);
    const o = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const row = Math.ceil(i / 2);
      const s = i % 2 ? 1 : -1;
      o.position.set(-row * 2.2 + r(), 25 + r() * 2.5, s * row * 1.7 + r());
      o.rotation.y = -Math.PI / 2;
      o.scale.setScalar(0.75 + r() * 0.25);
      o.updateMatrix();
      ref.current?.setMatrixAt(i, o.matrix);
    }
    if (ref.current) ref.current.instanceMatrix.needsUpdate = true;
  }, [n]);
  return <instancedMesh ref={ref} args={[geo, mat, n]} frustumCulled={false} position={position} userData={{ noMirror: true }} />;
}

export default function Landscape({ tier }: { tier: Tier }) {
  const spots = useMemo(() => islets(tier), [tier]);
  const ground = useMemo(() => {
    const geo = merge(spots.map(isletGeometry));
    return { geo, mat: pbr({ vertexColors: true, rough: 0.93, normal: tex.rock(), repeat: 1, bump: 0.9 }) };
  }, [spots]);
  return (
    <>
      <Hills tier={tier} />
      <mesh geometry={ground.geo} material={ground.mat} receiveShadow frustumCulled={false} />
      <Plants tier={tier} spots={spots} />
      <Flock position={[20, 0, 60]} />
      <Flock position={[-30, 8, -340]} />
    </>
  );
}
