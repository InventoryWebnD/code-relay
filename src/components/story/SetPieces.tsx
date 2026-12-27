"use client";
/* eslint-disable react-hooks/immutability -- three.js objects are mutated per frame by design */

import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { CHAPTERS, MARK, PAL, range, story } from "./store";
import { at, frameAt, makeFrame, TRACK_W, yawAt } from "./track";
import { boulder, glow, merge, pbr, rng, sharedPbr, softTube, tex, type Tier, tint, WATER_Y } from "./gfx";

const chapter = (id: string) => CHAPTERS.find((c) => c.id === id)!;
const ease = (t: number) => 1 - Math.pow(1 - t, 3);
const WEB_LAT = 12;

const darkMetal = () => sharedPbr("darkMetal", () => pbr({ color: "#24222a", rough: 0.34, metal: 0.9 }));
const steel = () => sharedPbr("steel", () => pbr({ color: "#b9b6b8", rough: 0.3, metal: 0.95 }));
const gold = () => sharedPbr("gold", () => pbr({ color: "#f0b429", rough: 0.2, metal: 1, env: 1.5, emissive: "#7a4300", glow: 0.12 }));

/* -------------------------------------------------------------------------- */
/* 01 · Ideas rise from every shore and pour into the baton                    */
/* -------------------------------------------------------------------------- */
function Sparks() {
  const { size } = useThree();
  const { geo, mat } = useMemo(() => {
    const r = rng(11);
    const n = 1400;
    const start = new Float32Array(n * 3);
    const delay = new Float32Array(n);
    const seed = new Float32Array(n);
    const col = new Float32Array(n * 3);
    const center = at(0.14, 0, 0);
    const palette = [new THREE.Color(PAL.sun), new THREE.Color("#ff7a3c"), new THREE.Color(PAL.teal), new THREE.Color("#ffe7b0")];
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2;
      const d = 30 + Math.pow(r(), 0.6) * 220;
      start.set([center.x + Math.cos(a) * d, WATER_Y + 0.4 + r() * 3, center.z + Math.sin(a) * d * 1.2], i * 3);
      delay[i] = r();
      seed[i] = r();
      const c = palette[Math.floor(r() * palette.length)];
      col.set([c.r, c.g, c.b], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(start, 3));
    geo.setAttribute("aDelay", new THREE.BufferAttribute(delay, 1));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    geo.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uT: { value: 0 }, uTarget: { value: new THREE.Vector3() }, uTime: { value: 0 }, uPx: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute float aDelay; attribute float aSeed; attribute vec3 aColor;
        uniform float uT, uTime, uPx; uniform vec3 uTarget;
        varying vec3 vColor; varying float vA;
        void main() {
          float t = clamp(uT * 1.6 - aDelay * 0.6, 0.0, 1.0);
          float e = t * t * (3.0 - 2.0 * t);
          vec3 a = position;
          vec3 b = uTarget + vec3(sin(aSeed * 40.0 + uTime * 3.0), cos(aSeed * 31.0 + uTime * 2.0), sin(aSeed * 17.0)) * (1.0 - e) * 0.6;
          vec3 mid = mix(a, b, 0.5) + vec3((aSeed - 0.5) * 30.0, 16.0 + aSeed * 16.0, 0.0);
          vec3 p = mix(mix(a, mid, e), mix(mid, b, e), e);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float arrive = smoothstep(0.92, 1.0, t);
          float rising = step(0.001, t);
          vA = (1.0 - arrive) * mix(0.0, 1.0, rising);
          vColor = aColor;
          gl_PointSize = min((1.0 + aSeed * 2.2) * uPx * (55.0 / -mv.z) * (0.6 + 0.4 * rising), 14.0 * uPx);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vColor; varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.0, d);
          gl_FragColor = vec4(vColor * 2.6, a * vA);
        }`,
    });
    return { geo, mat };
  }, []);
  const c = chapter("idea");
  useFrame(({ clock }) => {
    mat.uniforms.uT.value = range(story.p, c.from - 0.02, c.to - 0.03);
    mat.uniforms.uTarget.value.copy(story.baton);
    mat.uniforms.uTime.value = clock.elapsedTime;
    mat.uniforms.uPx.value = Math.min(window.devicePixelRatio, 1.75) * (size.height / 900);
  });
  return <points geometry={geo} material={mat} frustumCulled={false} />;
}


/** paper sky lanterns drifting up off the water while the ideas come in */
function Lanterns({ tier }: { tier: Tier }) {
  const n = tier === "high" ? 64 : 34;
  const ref = useRef<THREE.InstancedMesh>(null);
  const { geo, mat, items } = useMemo(() => {
    const pts = [
      [0.0, 1.0],
      [0.3, 0.98],
      [0.44, 0.84],
      [0.46, 0.6],
      [0.38, 0.22],
      [0.31, 0.0],
      [0.29, 0.02],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const geo = new THREE.LatheGeometry(pts, 14);
    const p = geo.attributes.position;
    const col = new Float32Array(p.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      // the flame sits at the mouth: hot paper low down, amber above
      const y = p.getY(i);
      c.set("#ffcf7a").lerp(new THREE.Color("#c4471d"), Math.min(y * 1.05, 1)).multiplyScalar(2.3 - y * 1.55);
      col.set([c.r, c.g, c.b], i * 3);
    }
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, side: THREE.DoubleSide });
    const r = rng(52);
    const items = Array.from({ length: n }, () => {
      const u = 0.1 + r() * 0.42;
      const lat = (r() < 0.5 ? -1 : 1) * (6 + Math.pow(r(), 0.8) * 40);
      const q = at(u, lat);
      return { x: q.x, z: q.z, d: r() * 0.55, h: 5 + r() * 22, s: 0.7 + r() * 0.75, ph: r() * 6.28 };
    });
    return { geo, mat, items };
  }, [n]);
  const o = useMemo(() => new THREE.Object3D(), []);
  const c = chapter("idea");
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    const k = range(story.p, c.from - 0.03, c.to + 0.04);
    const gone = range(story.p, c.to + 0.16, c.to + 0.3);
    m.visible = k > 0 && gone < 1;
    if (!m.visible) return;
    const t = clock.elapsedTime;
    items.forEach((it, i) => {
      const f = Math.min(Math.max((k - it.d) / (1 - it.d), 0), 1);
      const e = f * f * (3 - 2 * f);
      o.position.set(it.x + Math.sin(t * 0.3 + it.ph) * 0.9, WATER_Y - 1.4 + e * (it.h + 1.6) + gone * 26 + Math.sin(t * 0.5 + it.ph) * 0.3, it.z + Math.cos(t * 0.24 + it.ph) * 0.9);
      o.rotation.set(Math.sin(t * 0.6 + it.ph) * 0.07, it.ph, Math.cos(t * 0.5 + it.ph) * 0.07);
      o.scale.setScalar(it.s * (0.25 + 0.75 * Math.min(f * 5, 1)));
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh key={n} ref={ref} args={[geo, mat, n]} frustumCulled={false} />;
}

/* -------------------------------------------------------------------------- */
/* 02 · The fork: Web2 (a thinking network) and Web3 (a chain of blocks)       */
/* -------------------------------------------------------------------------- */
function useAppear(from: number, to: number) {
  return () => ease(range(story.p, from, to));
}

function Web2Brain() {
  const u = MARK.fork;
  const pos = at(u, -WEB_LAT, 6);
  const nodes = useRef<THREE.InstancedMesh>(null);
  const group = useRef<THREE.Group>(null);
  const layers = [4, 7, 7, 5, 2];
  const { pts, lineGeo, pulseGeo, edges } = useMemo(() => {
    const r = rng(5);
    const pts: THREE.Vector3[] = [];
    const byLayer: THREE.Vector3[][] = [];
    layers.forEach((n, li) => {
      const arr: THREE.Vector3[] = [];
      for (let i = 0; i < n; i++) {
        const v = new THREE.Vector3((li - (layers.length - 1) / 2) * 3.6, (i - (n - 1) / 2) * 1.55 + (r() - 0.5) * 0.4, (r() - 0.5) * 2.4);
        arr.push(v);
        pts.push(v);
      }
      byLayer.push(arr);
    });
    const seg: number[] = [];
    const edges: [THREE.Vector3, THREE.Vector3][] = [];
    for (let l = 0; l < byLayer.length - 1; l++)
      for (const a of byLayer[l])
        for (const b of byLayer[l + 1])
          if (r() < 0.7) {
            seg.push(a.x, a.y, a.z, b.x, b.y, b.z);
            edges.push([a, b]);
          }
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute("position", new THREE.Float32BufferAttribute(seg, 3));
    const pulseGeo = new THREE.BufferGeometry();
    pulseGeo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(60 * 3), 3));
    return { pts, lineGeo, pulseGeo, edges };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const lineMat = useMemo(() => new THREE.LineBasicMaterial({ color: new THREE.Color(PAL.crimsonHot).multiplyScalar(1.4), transparent: true, opacity: 0, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false }), []);
  const pulseMat = useMemo(() => new THREE.PointsMaterial({ color: new THREE.Color("#ffd9a0").multiplyScalar(3), size: 0.35, transparent: true, opacity: 0, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending }), []);
  const o = useMemo(() => new THREE.Object3D(), []);
  const c = chapter("tracks");
  const appear = useAppear(c.from - 0.05, c.from + 0.05);
  const pulses = useMemo(() => {
    const r = rng(9);
    return Array.from({ length: 60 }, (_, i) => ({ e: i % edges.length, o: r() }));
  }, [edges.length]);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const a = appear();
    const m = nodes.current;
    if (!m || !group.current) return;
    group.current.visible = a > 0.001;
    if (!group.current.visible) return;
    pts.forEach((p, i) => {
      o.position.copy(p);
      o.position.y += Math.sin(t * 1.3 + i) * 0.12;
      const beat = 1 + Math.max(0, Math.sin(t * 3 - p.x * 0.6)) * 0.25;
      o.scale.setScalar(ease(Math.min(Math.max(a * 1.8 - (i / pts.length) * 0.8, 0), 1)) * beat);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    });
    m.instanceMatrix.needsUpdate = true;
    lineMat.opacity = a * 0.55;
    pulseMat.opacity = a;
    const arr = pulseGeo.attributes.position as THREE.BufferAttribute;
    pulses.forEach((pp, i) => {
      const [p0, p1] = edges[pp.e];
      let f = (t * 0.6 + pp.o) % 1;
      if (f < 0.02) pp.e = (pp.e + 7) % edges.length;
      f = f * f;
      arr.setXYZ(i, p0.x + (p1.x - p0.x) * f, p0.y + (p1.y - p0.y) * f, p0.z + (p1.z - p0.z) * f);
    });
    arr.needsUpdate = true;
    group.current.rotation.y = yawAt(u) + Math.PI / 2 + Math.sin(t * 0.3) * 0.15;
  });

  return (
    <group ref={group} position={pos}>
      <instancedMesh ref={nodes} args={[undefined, sharedPbr("node", () => pbr({ color: "#5c0f16", rough: 0.12, metal: 0.25, env: 1.6, emissive: PAL.crimsonHot, glow: 1.15 })), pts.length]} castShadow>
        <sphereGeometry args={[0.34, 20, 14]} />
      </instancedMesh>
      <lineSegments geometry={lineGeo} material={lineMat} />
      <points geometry={pulseGeo} material={pulseMat} />
    </group>
  );
}

function Web3Chain() {
  const u = MARK.fork + 0.012;
  const pos = at(u, WEB_LAT, 5.5);
  const group = useRef<THREE.Group>(null);
  const coins = useRef<(THREE.Group | null)[]>([]);
  const n = 7;
  const c = chapter("tracks");
  const appear = useAppear(c.from - 0.03, c.from + 0.08);
  const linkMat = gold();
  const faceMat = glow(PAL.teal, 2.1);
  const coin = useMemo(() => {
    // a bevelled hexagonal block with a lit seam on both faces
    const hex = (r: number) => {
      const s = new THREE.Shape();
      for (let k = 0; k <= 6; k++) s[k ? "lineTo" : "moveTo"](Math.cos((k / 6) * Math.PI * 2) * r, Math.sin((k / 6) * Math.PI * 2) * r);
      return s;
    };
    const body = new THREE.ExtrudeGeometry(hex(0.92), { depth: 0.26, bevelEnabled: true, bevelSize: 0.07, bevelThickness: 0.06, bevelSegments: 3 });
    body.translate(0, 0, -0.13);
    const ring = hex(0.58);
    ring.holes.push(hex(0.5));
    const f1 = new THREE.ShapeGeometry(ring);
    const f2 = f1.clone().rotateY(Math.PI);
    f1.translate(0, 0, 0.195);
    f2.translate(0, 0, -0.195);
    return { body, face: merge([f1, f2]), metal: pbr({ color: "#3b5f86", rough: 0.24, metal: 0.95, normal: tex.concrete(), repeat: 0.6, bump: 0.2, env: 1.5 }) };
  }, []);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const a = appear();
    if (!group.current) return;
    group.current.visible = a > 0.001;
    if (!group.current.visible) return;
    group.current.rotation.y = yawAt(u) - Math.PI / 2 + Math.sin(t * 0.25) * 0.12;
    coins.current.forEach((g, i) => {
      if (!g) return;
      const k = ease(Math.min(Math.max(a * 1.7 - (i / n) * 0.7, 0), 1));
      g.scale.setScalar(k);
      g.position.set((i - (n - 1) / 2) * 2.5, Math.sin(i * 0.9 + t * 0.8) * 0.9, 0);
      g.rotation.z = t * 0.6 + i * 0.5;
    });
  });

  return (
    <group ref={group} position={pos}>
      {Array.from({ length: n }).map((_, i) => (
        <group key={i} ref={(el) => void (coins.current[i] = el)}>
          <mesh geometry={coin.body} material={coin.metal} castShadow />
          <mesh geometry={coin.face} material={faceMat} />
          {i < n - 1 && (
            <mesh material={linkMat} position-x={1.25} rotation-y={Math.PI / 2}>
              <torusGeometry args={[0.32, 0.07, 12, 28]} />
            </mesh>
          )}
        </group>
      ))}
    </group>
  );
}

/** two glowing paths peel off the road, one to each track */
function ForkLanes() {
  const tubes = useMemo(() => {
    const mk = (side: number, target: THREE.Vector3) => {
      const a = at(MARK.fork - 0.055, side * (TRACK_W / 2), 0.05);
      const b = at(MARK.fork - 0.03, side * 6, 1.2);
      const c = target.clone().add(new THREE.Vector3(0, -2.5, 0));
      return new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, b, c]), 60, 0.07, 6, false);
    };
    return [mk(-1, at(MARK.fork, -WEB_LAT, 6)), mk(1, at(MARK.fork + 0.012, WEB_LAT, 5.5))];
  }, []);
  const mats = useMemo(
    () => [PAL.crimsonHot, PAL.teal].map((c) => new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(2.4), toneMapped: false, transparent: true, opacity: 0 })),
    []
  );
  const c = chapter("tracks");
  useFrame(() => {
    const a = range(story.p, c.from - 0.06, c.from + 0.02);
    mats.forEach((m) => (m.opacity = a));
    tubes.forEach((g) => g.setDrawRange(0, Math.floor(g.index!.count * a / 6) * 6));
  });
  return (
    <>
      <mesh geometry={tubes[0]} material={mats[0]} />
      <mesh geometry={tubes[1]} material={mats[1]} />
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* 03 · The shortlist: a plaza of hopefuls; 150 keep their light               */
/* -------------------------------------------------------------------------- */
function personGeometry() {
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const o = { seg: 5, sides: 7 };
  const torso = softTube([V(0, 0.66, 0), V(0, 0.9, 0.01), V(0, 1.12, 0)], [0.12, 0.13, 0.145], { ...o, flat: 0.72 });
  const armUp = softTube([V(0.15, 1.12, 0), V(0.25, 1.22, 0.1), V(0.24, 1.46, 0.17)], [0.05, 0.042, 0.036], o);
  const armDown = softTube([V(-0.15, 1.12, 0), V(-0.21, 0.92, 0.01), V(-0.2, 0.74, 0.07)], [0.05, 0.042, 0.036], o);
  const legs = [-1, 1].map((s) => tint(softTube([V(s * 0.065, 0.68, 0), V(s * 0.08, 0.36, 0.01), V(s * 0.085, 0.04, 0)], [0.075, 0.055, 0.05], o), s > 0 ? "#2b2f3d" : "#2d3140"));
  const head = tint(new THREE.SphereGeometry(0.105, 10, 8).scale(0.9, 1.08, 0.95).translate(0, 1.35, 0.01), "#8a5a3c");
  const neck = tint(new THREE.CylinderGeometry(0.04, 0.05, 0.12, 7).translate(0, 1.22, 0), "#7d5034");
  const hair = tint(new THREE.SphereGeometry(0.113, 10, 8, 0, Math.PI * 2, 0, 1.75).rotateX(-0.35).scale(0.95, 1.08, 1).translate(0, 1.365, -0.008), "#15100f");
  const hand = tint(new THREE.SphereGeometry(0.04, 7, 6).translate(0.24, 1.48, 0.18), "#8a5a3c");
  return { shirt: merge([torso, armUp, armDown]), rest: merge([...legs, head, neck, hair, hand]) };
}

function Crowd({ tier }: { tier: Tier }) {
  const total = tier === "high" ? 520 : 300;
  const chosenN = 150;
  const shirts = useRef<THREE.InstancedMesh>(null);
  const bodies = useRef<THREE.InstancedMesh>(null);
  const lights = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => ({ ...personGeometry(), lamp: new THREE.SphereGeometry(0.05, 10, 8).translate(0.24, 1.57, 0.18) }), []);
  const mats = useMemo(
    () => ({
      shirt: pbr({ rough: 0.8, normal: tex.weave(), repeat: 2, bump: 0.4 }),
      rest: pbr({ vertexColors: true, rough: 0.72 }),
      lamp: new THREE.MeshBasicMaterial({ toneMapped: false }),
      on: new THREE.Color("#ffc65c").multiplyScalar(4.2),
      off: new THREE.Color("#2a2024"),
    }),
    []
  );
  const people = useMemo(() => {
    const r = rng(23);
    const f = makeFrame();
    const cols = ["#7d2438", "#2f4a72", "#c9b79c", "#3f6f6c", "#b5762b", "#33303a", "#8c8a92", "#5c2a2a", "#dcd3c8"];
    const center = at(MARK.pass - 0.035, 0, 0);
    const all: { p: THREE.Vector3; yaw: number; ph: number; d: number; s: number; c: THREE.Color }[] = [];
    let guard = 0;
    while (all.length < total && guard++ < 9000) {
      frameAt(MARK.pass - 0.09 + r() * 0.1, f);
      const side = r() < 0.5 ? -1 : 1;
      const p = f.pos.clone().addScaledVector(f.right, side * (3.0 + Math.pow(r(), 0.9) * 12));
      if (Math.hypot(p.x - center.x, p.z - center.z) > 16) continue;
      if (all.some((q) => (q.p.x - p.x) ** 2 + (q.p.z - p.z) ** 2 < 0.36)) continue;
      p.y = center.y - 0.72;
      all.push({ p, yaw: Math.atan2(-side * f.right.x, -side * f.right.z) + (r() - 0.5) * 0.7, ph: r() * 6.28, d: r(), s: 1.08 + r() * 0.24, c: new THREE.Color(cols[Math.floor(r() * cols.length)]) });
    }
    return all;
  }, [total]);
  const o = useMemo(() => new THREE.Object3D(), []);
  const tmp = useMemo(() => new THREE.Color(), []);
  const c = chapter("pass");
  const state = useRef({ idle: false, coloured: false });

  useFrame(({ clock }) => {
    const [a, b, l] = [shirts.current, bodies.current, lights.current];
    if (!a || !b || !l) return;
    const t = clock.elapsedTime;
    const vis = range(story.p, c.from - 0.17, c.from - 0.1);
    a.visible = b.visible = l.visible = vis > 0;
    // hundreds of matrices a frame is real work on phones: skip it while the
    // plaza is hidden (before) or far behind the camera (after)
    const off = vis === 0 || story.p > c.to + 0.06;
    if (off && state.current.idle) return;
    state.current.idle = off;
    const cut = range(story.p, c.from + 0.01, c.from + 0.08);
    const cheer = range(story.p, c.from + 0.06, c.from + 0.1);
    people.forEach((pp, i) => {
      const chosen = i < chosenN;
      const dim = chosen ? 0 : ease(Math.min(Math.max(cut * 1.6 - pp.d * 0.6, 0), 1));
      const hop = chosen ? Math.max(Math.sin(t * 5.2 + pp.ph), 0) * 0.17 * cheer : 0;
      o.position.copy(pp.p);
      o.position.y += hop;
      o.rotation.set(0, pp.yaw + Math.sin(t * 0.8 + pp.ph) * 0.1, Math.sin(t * 1.7 + pp.ph) * 0.025);
      o.scale.setScalar(Math.max(ease(vis), 0.0001) * pp.s);
      o.updateMatrix();
      a.setMatrixAt(i, o.matrix);
      b.setMatrixAt(i, o.matrix);
      l.setMatrixAt(i, o.matrix);
      if (!state.current.coloured) a.setColorAt(i, pp.c);
      const flick = 0.85 + 0.15 * Math.sin(t * 9 + pp.ph * 5);
      l.setColorAt(i, tmp.copy(mats.on).multiplyScalar(flick * (chosen ? 1 + cheer * 0.5 : 0.7)).lerp(mats.off, dim));
    });
    state.current.coloured = true;
    for (const m of [a, b, l]) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  });
  const hi = tier === "high";
  return (
    <>
      <Plaza />
      <instancedMesh key={`s${total}`} ref={shirts} args={[geo.shirt, mats.shirt, people.length]} frustumCulled={false} castShadow={hi} receiveShadow userData={{ noMirror: true }} />
      <instancedMesh key={`b${total}`} ref={bodies} args={[geo.rest, mats.rest, people.length]} frustumCulled={false} castShadow={hi} receiveShadow userData={{ noMirror: true }} />
      <instancedMesh key={`l${total}`} ref={lights} args={[geo.lamp, mats.lamp, people.length]} frustumCulled={false} />
    </>
  );
}

/** the paved ground the hopefuls stand on */
function Plaza() {
  const u = MARK.pass - 0.035;
  const p = useMemo(() => at(u, 0, -0.82), [u]);
  const mat = useMemo(
    () =>
      pbr({
        color: "#8d807a",
        rough: 0.78,
        normal: tex.concrete(),
        repeat: 9,
        bump: 0.8,
        patchKey: "paving",
        patch: (s) => {
          s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vPl;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvPl = position.xz;");
          s.fragmentShader = s.fragmentShader
            .replace("#include <common>", "#include <common>\nvarying vec2 vPl; float joint;")
            .replace(
              "#include <color_fragment>",
              `#include <color_fragment>
              {
                // rings of cut stone
                float r = length(vPl); float ring = floor(r / 1.1);
                float n = max(floor(ring * 6.2832), 6.0);
                float a = (atan(vPl.y, vPl.x) / 6.2832 + 0.5) * n + ring * 0.37;
                float tone = texture2D(uNoise, vec2(ring * 0.137, floor(a) * 0.071)).b;
                vec2 e = vec2(abs(fract(r / 1.1) - 0.5) * 1.1, abs(fract(a) - 0.5) * r * 6.2832 / n);
                joint = max(smoothstep(0.52, 0.545, e.x), smoothstep(0.0, 1.0, (e.y - (r * 3.1416 / n - 0.03)) / 0.02));
                diffuseColor.rgb *= (0.68 + 0.62 * tone) * (0.85 + 0.3 * texture2D(uNoise, vPl * 0.35).b) * (1.0 - 0.6 * clamp(joint, 0.0, 1.0));
              }`
            );
        },
      }),
    []
  );
  return (
    <mesh position={p} material={mat} receiveShadow>
      <cylinderGeometry args={[17, 17.3, 0.24, 72]} />
    </mesh>
  );
}

/* -------------------------------------------------------------------------- */
/* 04 · The 30-hour arena: a clock-gate flanked by screens of code       */
/* -------------------------------------------------------------------------- */
function codeTexture(seed: number) {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 160;
  const g = c.getContext("2d")!;
  g.fillStyle = "#14090c";
  g.fillRect(0, 0, 256, 160);
  g.fillStyle = "#2a1218";
  g.fillRect(0, 0, 256, 16);
  ["#ff5f57", "#febc2e", "#28c840"].forEach((col, i) => {
    g.fillStyle = col;
    g.beginPath();
    g.arc(10 + i * 12, 8, 3.5, 0, 7);
    g.fill();
  });
  const r = rng(seed);
  const cols = ["#ff6a4a", "#f5b000", "#5aa7a7", "#f6f0e8", "#e0a56a"];
  for (let y = 26; y < 154; y += 11) {
    let x = 10 + Math.floor(r() * 4) * 12;
    const words = 1 + Math.floor(r() * 4);
    for (let w = 0; w < words && x < 240; w++) {
      const len = 14 + r() * 50;
      g.fillStyle = cols[Math.floor(r() * cols.length)];
      g.globalAlpha = 0.85;
      g.fillRect(x, y, len, 5);
      x += len + 7;
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function Arena() {
  const u = MARK.arena;
  const base = at(u, 0, 0);
  const R = 7.2;
  const ticks = useRef<THREE.InstancedMesh>(null);
  const hourHand = useRef<THREE.Group>(null);
  const minHand = useRef<THREE.Group>(null);
  const screens = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const c = chapter("sprint");
  const screenMats = useMemo(() => Array.from({ length: 6 }, (_, i) => new THREE.MeshBasicMaterial({ map: codeTexture(i + 3), toneMapped: false, color: new THREE.Color(1.15, 1.15, 1.15) })), []);
  const tickOn = useMemo(() => new THREE.Color(PAL.sun).multiplyScalar(3), []);
  const tickOff = useMemo(() => new THREE.Color("#3a2024"), []);
  const ringMat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(PAL.crimsonHot).multiplyScalar(2), toneMapped: false }), []);
  const o = useMemo(() => new THREE.Object3D(), []);
  const lit = useRef(-1);

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const h = range(story.p, c.from + 0.01, c.to - 0.01) * 30; // hours elapsed
    const m = ticks.current;
    if (m) {
      const n = Math.floor(h + 0.001);
      if (n !== lit.current) {
        for (let i = 0; i < 30; i++) {
          if (lit.current === -1) {
            const a = (i / 30) * Math.PI * 2;
            o.position.set(Math.sin(a) * (R - 0.75), Math.cos(a) * (R - 0.75), 0);
            o.rotation.set(0, 0, -a);
            o.scale.set(1, i % 5 === 0 ? 1.7 : 1, 1);
            o.updateMatrix();
            m.setMatrixAt(i, o.matrix);
          }
          m.setColorAt(i, i < n ? tickOn : tickOff);
        }
        m.instanceMatrix.needsUpdate = true;
        if (m.instanceColor) m.instanceColor.needsUpdate = true;
        lit.current = n;
      }
    }
    if (hourHand.current) hourHand.current.rotation.z = -(h / 12) * Math.PI * 2;
    if (minHand.current) minHand.current.rotation.z = -h * Math.PI * 2;
    screens.current?.children.forEach((g, i) => {
      g.position.y = Math.sin(i * 1.7) * 2.6 + Math.sin(t * 0.6 + i * 1.3) * 0.25;
    });
    if (ring.current) ringMat.color.set(PAL.crimsonHot).lerp(tmpC.set(PAL.sun), h / 30).multiplyScalar(2 + Math.sin(t * 3) * 0.3);
  });

  return (
    <group position={base} rotation-y={yawAt(u)}>
      {/* the gate */}
      <group position-y={R + 0.2}>
        <mesh ref={ring} material={ringMat}>
          <torusGeometry args={[R - 0.02, 0.09, 10, 128]} />
        </mesh>
        <mesh material={darkMetal()} castShadow>
          <torusGeometry args={[R + 0.5, 0.42, 20, 128]} />
        </mesh>
        <instancedMesh ref={ticks} args={[undefined, new THREE.MeshBasicMaterial({ toneMapped: false }), 30]}>
          <boxGeometry args={[0.16, 0.7, 0.16]} />
        </instancedMesh>
        <group ref={hourHand}>
          <mesh material={steel()} position-y={1.9} castShadow>
            <boxGeometry args={[0.24, 3.8, 0.14]} />
          </mesh>
        </group>
        <group ref={minHand}>
          <mesh material={glow(PAL.sun, 2.4)} position-y={2.6}>
            <boxGeometry args={[0.12, 5.2, 0.1]} />
          </mesh>
        </group>
        <mesh material={gold()} rotation-x={Math.PI / 2} castShadow>
          <cylinderGeometry args={[0.36, 0.42, 0.36, 32]} />
        </mesh>
      </group>
      {/* screens of code hovering either side */}
      <group ref={screens} position-y={5}>
        {Array.from({ length: 12 }).map((_, i) => {
          // two banks either side of the road, never across it
          const a = (i % 2 ? 0 : Math.PI) + (Math.floor(i / 2) - 2.5) * 0.3;
          const rr = 10.5 + (i % 3) * 2.4;
          return (
            <group key={i} position={[Math.cos(a) * rr, Math.sin(i * 1.7) * 3.2, Math.sin(a) * rr]} rotation-y={-a + Math.PI / 2 + (i % 2 ? 0.5 : -0.5)}>
              <mesh material={darkMetal()} castShadow>
                <boxGeometry args={[3.36, 2.16, 0.12]} />
              </mesh>
              {[0, Math.PI].map((ry) => (
                <mesh key={ry} material={screenMats[i % screenMats.length]} rotation-y={ry} position-z={ry ? -0.065 : 0.065}>
                  <planeGeometry args={[3.2, 2]} />
                </mesh>
              ))}
            </group>
          );
        })}
      </group>
    </group>
  );
}
const tmpC = new THREE.Color();

/* -------------------------------------------------------------------------- */
/* 05 · The finish: gantry, trophy and a sky full of foil                      */
/* -------------------------------------------------------------------------- */
function checkerTexture() {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 64;
  const g = c.getContext("2d")!;
  for (let x = 0; x < 16; x++)
    for (let y = 0; y < 4; y++) {
      g.fillStyle = (x + y) % 2 ? "#1a1014" : "#efe8df";
      g.fillRect(x * 16, y * 16, 16, 16);
    }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function bannerTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 192;
  const g = c.getContext("2d")!;
  const paint = () => {
    const font = getComputedStyle(document.documentElement).getPropertyValue("--font-unbounded").trim() || "system-ui";
    g.fillStyle = PAL.crimson;
    g.fillRect(0, 0, 1024, 192);
    g.fillStyle = PAL.wine;
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.moveTo(i * 150 - 90, 192);
      g.lineTo(i * 150 - 20, 0);
      g.lineTo(i * 150 + 20, 0);
      g.lineTo(i * 150 - 50, 192);
      g.fill();
    }
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `900 92px ${font}`;
    g.fillStyle = PAL.cream;
    g.fillText("CODE RELAY", 420, 102);
    g.fillStyle = PAL.sun;
    g.fillText("5.0", 878, 102);
  };
  paint();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  document.fonts?.ready.then(() => {
    paint();
    t.needsUpdate = true;
  });
  return t;
}

/** box truss along +y */
function trussGeometry(h: number, w = 0.34) {
  const parts: THREE.BufferGeometry[] = [];
  const bar = (a: THREE.Vector3, b: THREE.Vector3, r: number) => {
    const d = b.clone().sub(a);
    const g = new THREE.CylinderGeometry(r, r, d.length(), 7);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
    g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    parts.push(g);
  };
  const k = w / 2;
  const cs = [[-k, -k], [k, -k], [k, k], [-k, k]];
  cs.forEach(([x, z]) => bar(new THREE.Vector3(x, 0, z), new THREE.Vector3(x, h, z), 0.028));
  const n = Math.round(h / w / 1.15);
  for (let i = 0; i < n; i++) {
    const y0 = (i / n) * h;
    const y1 = ((i + 1) / n) * h;
    cs.forEach(([x, z], j) => {
      const [x2, z2] = cs[(j + 1) % 4];
      bar(i % 2 ? new THREE.Vector3(x, y0, z) : new THREE.Vector3(x2, y0, z2), i % 2 ? new THREE.Vector3(x2, y1, z2) : new THREE.Vector3(x, y1, z), 0.014);
    });
  }
  return merge(parts);
}

function Trophy() {
  const geo = useMemo(() => {
    const pts = [
      [0, 0], [0.62, 0], [0.64, 0.08], [0.6, 0.16], [0.3, 0.26], [0.15, 0.5], [0.13, 0.85], [0.2, 1.05], [0.17, 1.12], [0.42, 1.36], [0.7, 1.75], [0.82, 2.3], [0.86, 2.62], [0.81, 2.63], [0.74, 2.2], [0.5, 1.68], [0, 1.5],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const cup = new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(70), 48);
    const V = (x: number, y: number) => new THREE.Vector3(x, y, 0);
    const handles = [-1, 1].map((s) => softTube([V(s * 0.8, 2.35), V(s * 1.14, 2.42), V(s * 1.24, 2.05), V(s * 0.95, 1.7), V(s * 0.58, 1.6)], [0.05, 0.062, 0.062, 0.055, 0.045], { seg: 26, sides: 10 }));
    return merge([cup, ...handles]);
  }, []);
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    if (ref.current) ref.current.rotation.y = clock.elapsedTime * 0.35;
  });
  return (
    <group ref={ref}>
      <mesh geometry={geo} material={gold()} castShadow />
    </group>
  );
}

function Confetti({ tier }: { tier: Tier }) {
  const n = tier === "high" ? 420 : 240;
  const ref = useRef<THREE.InstancedMesh>(null);
  const items = useMemo(() => {
    const r = rng(77);
    const cols = [PAL.sun, PAL.crimsonHot, PAL.teal, PAL.cream, PAL.blush, PAL.navySoft].map((c) => new THREE.Color(c));
    return Array.from({ length: n }, () => ({
      x: (r() - 0.5) * 17,
      z: (r() - 0.5) * 20,
      fall: 0.75 + r() * 0.7,
      spin: new THREE.Vector3(1 + r() * 4, 1 + r() * 3, 1 + r() * 4),
      c: cols[Math.floor(r() * cols.length)],
      d: r(),
    }));
  }, [n]);
  const origin = useMemo(() => at(MARK.finish + 0.006, 0, 0), []);
  const o = useMemo(() => new THREE.Object3D(), []);
  const foil = useMemo(() => pbr({ rough: 0.28, metal: 0.5, side: THREE.DoubleSide, env: 1.6 }), []);
  const colored = useRef(false);
  const c = chapter("finish");
  useFrame(({ clock }) => {
    const m = ref.current;
    if (!m) return;
    // the shower opens as the team breaks the line, then keeps falling
    const k = range(story.p, c.from + 0.07, c.from + 0.12);
    m.visible = k > 0;
    if (!m.visible) return;
    const t = clock.elapsedTime;
    const H = 13;
    items.forEach((it, i) => {
      const y = H - ((t * it.fall + it.d * H) % H);
      o.position.set(origin.x + it.x + Math.sin(t * 0.9 + i) * 0.5, origin.y - 0.6 + y, origin.z + it.z + Math.cos(t * 0.7 + i * 1.3) * 0.5);
      o.rotation.set(it.spin.x * t, it.spin.y * t, it.spin.z * t);
      o.scale.setScalar(it.d < k ? 1 : 0.0001);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      if (!colored.current) m.setColorAt(i, it.c);
    });
    if (!colored.current && m.instanceColor) m.instanceColor.needsUpdate = true;
    colored.current = true;
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh key={n} ref={ref} args={[undefined, foil, n]} frustumCulled={false} userData={{ noMirror: true }}>
      <planeGeometry args={[0.13, 0.21]} />
    </instancedMesh>
  );
}

function Finish({ tier }: { tier: Tier }) {
  const u = MARK.finish;
  const base = at(u, 0, 0);
  const t = useMemo(() => {
    const checker = checkerTexture();
    const banner = bannerTexture();
    return {
      line: pbr({ map: checker, rough: 0.7 }),
      banner: pbr({ map: banner, rough: 0.72, normal: tex.weave(), repeat: [40, 7], bump: 0.35 }),
      post: trussGeometry(7.5),
      beam: trussGeometry(6.2).rotateZ(Math.PI / 2).translate(3.1, 0, 0),
      rock: boulder(9, 3),
      stone: pbr({ color: "#5d5450", rough: 0.7, normal: tex.concrete(), repeat: 2, bump: 1 }),
    };
  }, []);
  const trophyPos = useMemo(() => at(u + 0.012, -4.6, -0.8), [u]);
  return (
    <>
      <group position={base} rotation-y={yawAt(u)}>
        {[-1, 1].map((s) => (
          <group key={s} position={[s * 2.9, -0.75, 0]}>
            <mesh geometry={t.post} material={steel()} castShadow />
            <mesh material={darkMetal()} position-y={0.08} castShadow>
              <boxGeometry args={[0.8, 0.16, 0.9]} />
            </mesh>
          </group>
        ))}
        <mesh geometry={t.beam} material={steel()} position={[0, 6.7, 0]} castShadow />
        <mesh position={[0, 5.92, 0.02]} material={[darkMetal(), darkMetal(), darkMetal(), darkMetal(), t.banner, t.banner]} castShadow>
          <boxGeometry args={[5.4, 1.0, 0.05]} />
        </mesh>
        {[5.43, 6.41].map((y) => (
          <mesh key={y} position={[0, y, 0.02]} material={glow(PAL.sun, 2.4)}>
            <boxGeometry args={[5.4, 0.03, 0.07]} />
          </mesh>
        ))}
        <mesh rotation-x={-Math.PI / 2} position-y={0.012} material={t.line} receiveShadow>
          <planeGeometry args={[TRACK_W, 0.85]} />
        </mesh>
      </group>
      <group position={trophyPos}>
        <mesh material={t.stone} position-y={0.5} castShadow receiveShadow>
          <cylinderGeometry args={[0.95, 1.08, 1, 40]} />
        </mesh>
        <group position-y={1}>
          <Trophy />
        </group>
      </group>
      <Confetti tier={tier} />
    </>
  );
}

function StartLine() {
  const u = MARK.start + 0.008;
  const mat = useMemo(() => pbr({ color: "#e9e2d8", rough: 0.6, normal: tex.crumb(), repeat: [3, 0.3], bump: 0.4 }), []);
  return (
    <group position={at(u, 0, 0)} rotation-y={yawAt(u)}>
      <mesh rotation-x={-Math.PI / 2} position-y={0.008} material={mat} receiveShadow>
        <planeGeometry args={[TRACK_W, 0.16]} />
      </mesh>
    </group>
  );
}

export default function SetPieces({ tier }: { tier: Tier }) {
  return (
    <>
      <StartLine />
      <Sparks />
      <Lanterns tier={tier} />
      <ForkLanes />
      <Web2Brain />
      <Web3Chain />
      <Crowd tier={tier} />
      <Arena />
      <Finish tier={tier} />
    </>
  );
}
