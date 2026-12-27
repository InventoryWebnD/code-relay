"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { TessellateModifier } from "three/examples/jsm/modifiers/TessellateModifier.js";
import { merge, pbr, rng, sharedPbr, softTube, tex } from "./gfx";
import { story } from "./store";

export type Hair = "swirl" | "bun" | "cap" | "puff";

export type Look = {
  suit: string;
  cape: string;
  hair: Hair;
  hairColor?: string;
  eye?: string;
};

/** What the director asks a runner to do this frame. */
export type Pose = {
  /** 0 idle → 1 full sprint */
  run: number;
  /** distance moved this frame (drives the stride so feet never skate) */
  stride: number;
  cheer: number;
  wave: number;
  /** extra height (jumps) */
  lift: number;
  /** head turn toward the viewer's pointer, 0..1 */
  look: number;
};

export type Rig = {
  root: THREE.Group;
  hand: THREE.Object3D;
  pose: Pose;
};

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const tmpPos = new THREE.Vector3();

/* -------------------------------------------------------------------------- */
/* Sculpting Webby: the shapes follow the WebnD mascot drawing                  */
/* -------------------------------------------------------------------------- */

const HEAD_R = 0.45;

/** wide, round skull that narrows to a soft chin */
function headShape(v: THREE.Vector3) {
  const t = Math.max(-v.y / HEAD_R, 0);
  const k = 1 - 0.24 * Math.pow(t, 1.7);
  v.x *= 1.06 * k;
  v.z *= 0.98 * k;
  v.y *= v.y < 0 ? 1.04 : 0.98;
  return v;
}

function headGeometry() {
  const g = new THREE.SphereGeometry(HEAD_R, 40, 28);
  const p = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    headShape(v.fromBufferAttribute(p, i));
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  return g;
}

/** the mascot's glare: a sharp outer corner sweeping down to a full inner curve, wrapped onto the head */
function eyeGeometry(side: 1 | -1) {
  const s = new THREE.Shape();
  s.moveTo(-0.285, 0.125);
  s.bezierCurveTo(-0.235, 0.125, -0.135, 0.02, -0.07, -0.025);
  s.bezierCurveTo(-0.02, -0.07, -0.075, -0.145, -0.165, -0.135);
  s.bezierCurveTo(-0.23, -0.125, -0.285, -0.06, -0.29, 0.02);
  s.bezierCurveTo(-0.295, 0.07, -0.292, 0.11, -0.285, 0.125);
  let g: THREE.BufferGeometry = new THREE.ShapeGeometry(s, 10);
  g = new TessellateModifier(0.05, 5).modify(g);
  const p = g.attributes.position as THREE.BufferAttribute;
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const y = p.getY(i);
    v.set(x, y, Math.sqrt(Math.max(HEAD_R * HEAD_R - x * x - y * y, 0)));
    headShape(v).multiplyScalar(1.018);
    p.setXYZ(i, v.x * side, v.y, v.z);
  }
  return g;
}

/** curly tendrils that grow out, hook sideways and curl up again, like the drawing */
function swirlHair() {
  const parts: THREE.BufferGeometry[] = [];
  const r = rng(31);
  // [angle in the face plane from straight up, depth, length, hook direction]
  const locks: [number, number, number, number][] = [
    [-1.66, 0.0, 0.26, -1],
    [-1.12, 0.1, 0.36, 1],
    [-0.62, 0.02, 0.42, -1],
    [-0.16, 0.1, 0.4, 1],
    [0.3, 0.02, 0.44, 1],
    [0.78, 0.1, 0.38, -1],
    [1.24, 0.02, 0.36, 1],
    [1.7, 0.0, 0.24, 1],
    [-1.3, -0.5, 0.32, 1],
    [-0.7, -0.62, 0.36, 1],
    [0.0, -0.6, 0.38, -1],
    [0.7, -0.62, 0.36, -1],
    [1.3, -0.5, 0.32, -1],
    [-0.4, -1.3, 0.28, -1],
    [0.4, -1.3, 0.28, 1],
  ];
  for (const [a, depth, len, hook] of locks) {
    const out = V(Math.sin(a), Math.cos(a), depth).normalize();
    const side = V(Math.cos(a), -Math.sin(a), 0).multiplyScalar(hook);
    const base = out.clone().multiplyScalar(HEAD_R * 0.8);
    const l = len * 0.88;
    const j = () => 0.9 + r() * 0.2;
    const at = (o: number, s: number) => base.clone().addScaledVector(out, o * l * j()).addScaledVector(side, s * l * j());
    // thick, flattened, blunt-ended: read as ink strokes, not wires
    parts.push(
      softTube([at(0, 0), at(0.36, -0.1), at(0.6, 0.08), at(0.72, 0.38), at(0.98, 0.42), at(1.2, 0.2)], [0.175, 0.14, 0.108, 0.098, 0.108, 0.088], { seg: 18, sides: 11, flat: 0.72 })
    );
  }
  const cap = new THREE.SphereGeometry(HEAD_R * 1.035, 32, 18, 0, Math.PI * 2, 0, 1.75);
  cap.scale(1.05, 1, 1);
  cap.rotateX(-0.95);
  parts.push(cap);
  return merge(parts);
}

/** the little pieces that float loose above his hair */
function floatingLocks() {
  return [
    softTube([V(-0.2, 1.0, 0), V(-0.27, 1.07, 0), V(-0.19, 1.13, 0), V(-0.22, 1.2, 0)], [0.03, 0.045, 0.035, 0.045], { seg: 12, sides: 8 }),
    softTube([V(0.2, 0.96, 0), V(0.27, 1.02, 0), V(0.35, 0.98, 0), V(0.42, 1.05, 0)], [0.045, 0.036, 0.036, 0.045], { seg: 12, sides: 8 }),
    softTube([V(0.02, 1.13, 0), V(0.045, 1.17, 0)], [0.03, 0.026], { seg: 6, sides: 8 }),
    softTube([V(0.3, 1.14, 0), V(0.33, 1.17, 0)], [0.022, 0.02], { seg: 6, sides: 8 }),
  ];
}

function hairGeometry(hair: Hair) {
  if (hair === "swirl") return swirlHair();
  const cap = (k: number, tilt: number, open: number) => {
    const g = new THREE.SphereGeometry(HEAD_R * k, 36, 18, 0, Math.PI * 2, 0, open);
    g.scale(1.06, 1, 1);
    g.rotateX(tilt);
    return g;
  };
  if (hair === "bun") {
    const parts: THREE.BufferGeometry[] = [cap(1.045, -0.4, 1.42)];
    // a coiled bun and two loose strands
    const coil = Array.from({ length: 15 }, (_, i) => {
      const a = i * 0.85;
      const rr = 0.135 * (1 - i / 22);
      return V(Math.cos(a) * rr, 0.42 + i * 0.012, -0.24 + Math.sin(a) * rr);
    });
    parts.push(softTube(coil, [0.075, 0.08, 0.07, 0.05], { seg: 44, sides: 9 }));
    for (const s of [-1, 1]) parts.push(softTube([V(s * 0.36, 0.22, 0.2), V(s * 0.45, 0.02, 0.2), V(s * 0.42, -0.2, 0.18), V(s * 0.46, -0.32, 0.16)], [0.05, 0.045, 0.035, 0.02], { seg: 14, sides: 8 }));
    return merge(parts);
  }
  if (hair === "cap") {
    const crown = cap(1.07, -0.1, 1.42);
    const brim = new THREE.CylinderGeometry(0.36, 0.38, 0.03, 32, 1, false, -Math.PI / 2, Math.PI);
    brim.scale(1.02, 1, 0.86);
    brim.rotateX(0.16);
    brim.translate(0, 0.1, 0.32);
    const button = new THREE.SphereGeometry(0.035, 12, 8);
    button.translate(0, 0.485, -0.045);
    const tuft = softTube([V(0, 0.0, -0.44), V(0, -0.12, -0.5), V(0.02, -0.24, -0.48)], [0.12, 0.1, 0.04], { seg: 10, sides: 9 });
    return merge([crown, brim, button, tuft]);
  }
  // puff: soft curls packed over the crown
  const parts: THREE.BufferGeometry[] = [cap(1.0, -0.45, 1.4)];
  const r = rng(90);
  for (let i = 0; i < 40; i++) {
    const y = 1 - (i / 39) * 0.98;
    const a = i * 2.39996;
    const rr = Math.sqrt(Math.max(1 - y * y, 0));
    const d = V(Math.cos(a) * rr, y, Math.sin(a) * rr);
    if (d.z > 0.5 && d.y < 0.62) continue;
    const g = new THREE.SphereGeometry(0.115 + r() * 0.05, 12, 9);
    g.translate(d.x * 0.5, d.y * 0.49 + 0.03, d.z * 0.48 - 0.03);
    parts.push(g);
  }
  return merge(parts);
}

/* the cloak: wraps the neck, flares over the shoulders, trails behind --------- */
const CU = 26;
const CV = 11;
function cloakGeometry() {
  const g = new THREE.PlaneGeometry(1, 1, CU, CV);
  const uv = g.attributes.uv as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 7, uv.getY(i) * 6);
  return g;
}

function bodyParts() {
  // slim torso, limbs that swell into rounded mitts and boots
  const torso = softTube([V(0, 0.06, 0), V(0, 0.2, 0.004), V(0, 0.42, 0), V(0, 0.68, -0.01)], [0.138, 0.168, 0.2, 0.13], { seg: 24, sides: 24 }).scale(1.12, 1, 0.8);
  const upper = softTube([V(0, 0.03, 0), V(0, -0.18, 0), V(0, -0.36, 0)], [0.082, 0.07, 0.074], { seg: 10, sides: 12 });
  const fore = softTube([V(0, 0, 0), V(0, -0.16, 0.0), V(0, -0.32, 0.01), V(0, -0.38, 0.015)], [0.074, 0.084, 0.122, 0.112], { seg: 14, sides: 14 });
  const thumb = softTube([V(0.05, -0.27, 0.05), V(0.085, -0.31, 0.1)], [0.05, 0.04], { seg: 6, sides: 9 });
  const thigh = softTube([V(0, 0.04, 0), V(0, -0.2, 0), V(0, -0.42, 0)], [0.138, 0.112, 0.1], { seg: 12, sides: 14 });
  const shin = softTube([V(0, 0, 0), V(0, -0.18, 0), V(0, -0.33, 0.02), V(0, -0.36, 0.14)], [0.1, 0.108, 0.142, 0.118], { seg: 18, sides: 14 });
  return { torso, upper, fore: merge([fore, thumb]), thigh, shin };
}

let shapes: ReturnType<typeof bodyParts> & { head: THREE.BufferGeometry; eyeL: THREE.BufferGeometry; eyeR: THREE.BufferGeometry; scarf: THREE.BufferGeometry; loose: THREE.BufferGeometry[] };
function getShapes() {
  if (shapes) return shapes;
  // a rolled collar with a knot at the throat
  const ring = Array.from({ length: 19 }, (_, i) => {
    const a = (i / 18) * Math.PI * 2 + Math.PI / 2;
    return V(Math.cos(a) * 0.225, Math.sin(a * 1.0) * -0.045 + Math.sin(a * 3) * 0.008, Math.sin(a) * 0.205);
  });
  const roll = softTube(ring, [0.07, 0.085, 0.092, 0.085, 0.07], { seg: 54, sides: 12, flat: 0.86 });
  const knot = new THREE.SphereGeometry(0.082, 16, 12);
  knot.scale(1.15, 0.9, 0.8);
  knot.translate(0.02, -0.05, 0.25);
  const tail = softTube([V(0.03, -0.06, 0.25), V(0.08, -0.16, 0.27), V(0.07, -0.29, 0.25)], [0.05, 0.062, 0.03], { seg: 12, sides: 9, flat: 0.45 });
  shapes = { ...bodyParts(), head: headGeometry(), eyeL: eyeGeometry(1), eyeR: eyeGeometry(-1), scarf: merge([roll, knot, tail]), loose: floatingLocks() };
  return shapes;
}

/**
 * A relay runner. Webby wears the WebnD look from the mascot art (black suit,
 * teal cloak, curling hair, white glare); the others share his build.
 */
export default function Runner({ look, rigRef }: { look: Look; rigRef: React.RefObject<Rig | null> }) {
  const root = useRef<THREE.Group>(null);
  const hips = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const head = useRef<THREE.Group>(null);
  const eyes = useRef<THREE.Group>(null);
  const loose = useRef<THREE.Group>(null);
  const hairRef = useRef<THREE.Mesh>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const foreL = useRef<THREE.Group>(null);
  const foreR = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const shinL = useRef<THREE.Group>(null);
  const shinR = useRef<THREE.Group>(null);
  const hand = useRef<THREE.Object3D>(null);

  const g = useMemo(() => ({ ...getShapes(), hair: hairGeometry(look.hair), cloak: cloakGeometry() }), [look.hair]);
  const mats = useMemo(() => {
    const suit = sharedPbr(`suit:${look.suit}`, () => pbr({ color: look.suit, rough: 0.58, normal: tex.weave(), repeat: [9, 9], bump: 0.16, sheen: 0.42, sheenColor: "#8fb8c9" }));
    const cape = sharedPbr(`cape:${look.cape}`, () => pbr({ color: look.cape, rough: 0.74, normal: tex.weave(), repeat: 1, bump: 0.7, side: THREE.DoubleSide, sheen: 0.22, sheenColor: "#ffe6cf", emissive: look.cape, glow: 0.16 }));
    const hair = sharedPbr(`hair:${look.hairColor}`, () => pbr({ color: look.hairColor ?? "#17191a", rough: 0.42, sheen: 0.5, sheenColor: "#9cc3cf" }));
    const eye = new THREE.MeshBasicMaterial({ color: new THREE.Color(look.eye ?? "#ffffff").multiplyScalar(look.eye ? 1 : 1.35), toneMapped: false, side: THREE.DoubleSide });
    return { suit, cape, hair, eye };
  }, [look]);

  const seed = look.suit.charCodeAt(1) * 31 + look.hair.length;
  const sim = useRef({ phase: rng(seed)() * 6, run: 0, cheer: 0, wave: 0, look: 0, blink: 2 + rng(seed + 1)() * 3, lastStep: 0, wind: 0 });

  // register the rig with the director
  const ensureRig = () => {
    if (root.current && hand.current && rigRef.current?.root !== root.current) {
      (rigRef as React.RefObject<Rig | null>).current = {
        root: root.current,
        hand: hand.current,
        pose: { run: 0, stride: 0, cheer: 0, wave: 0, lift: 0, look: 1 },
      };
    }
  };

  useFrame(({ clock }, dtRaw) => {
    ensureRig();
    const rig = rigRef.current;
    if (!rig || !hips.current) return;
    const dt = Math.min(dtRaw, 0.05);
    const t = clock.elapsedTime;
    const s = sim.current;
    const P = rig.pose;
    const k = 1 - Math.exp(-dt * 6);

    s.run += (P.run - s.run) * k;
    s.cheer += (P.cheer - s.cheer) * k;
    s.wave += (P.wave - s.wave) * k;
    s.look += (P.look - s.look) * k;
    s.wind += (P.run - s.wind) * (1 - Math.exp(-dt * 2));
    // stride: ~1 full cycle per 1.9 units travelled
    s.phase += P.stride * 3.3 + dt * 0.4 * s.cheer * 8;
    const ph = s.phase;
    const run = s.run;
    const idle = 1 - Math.max(run, s.cheer);

    // footsteps
    const step = Math.floor(ph / Math.PI);
    if (step !== s.lastStep) {
      s.lastStep = step;
      if (run > 0.4) story.steps++;
    }

    // body
    const breathe = Math.sin(t * 2.2) * 0.012;
    const hop = s.cheer * Math.abs(Math.sin(t * 6.5)) * 0.35;
    hips.current.position.y = 0.86 + Math.abs(Math.sin(ph)) * 0.09 * run - 0.05 * run + breathe * idle + hop + P.lift;
    hips.current.rotation.y = Math.sin(ph) * 0.18 * run;
    torso.current!.rotation.x = 0.28 * run - 0.08 * s.cheer;
    torso.current!.rotation.z = Math.sin(ph) * 0.05 * run;

    // head: look at the pointer when calm, at the road when running
    const lx = story.pointer.x * 0.7 * s.look * (1 - run * 0.8);
    const ly = story.pointer.y * 0.35 * s.look * (1 - run * 0.8);
    head.current!.rotation.y += (lx - Math.sin(ph) * 0.15 * run - head.current!.rotation.y) * k;
    head.current!.rotation.x += (-ly - 0.18 * run + s.cheer * -0.2 - head.current!.rotation.x) * k;
    head.current!.position.y = 1.12 + Math.sin(ph * 2) * 0.015 * run;
    // hair lags the stride a little; the loose locks hover
    if (hairRef.current) {
      hairRef.current.rotation.x = -0.12 * s.wind + Math.sin(ph * 2 - 0.7) * 0.035 * run;
      hairRef.current.rotation.z = Math.sin(t * 1.4) * 0.012;
    }
    loose.current?.children.forEach((c, i) => {
      c.position.y = Math.sin(t * 1.8 + i * 1.7) * 0.03;
      c.position.z = -0.32 * s.wind * (0.6 + i * 0.15);
      c.rotation.z = Math.sin(t * 1.1 + i) * 0.12;
    });

    // blink
    s.blink -= dt;
    const blinkAmt = s.blink < 0.12 ? 0.1 : 1;
    if (s.blink < 0) s.blink = 2 + ((t * 7.31) % 1) * 4;
    eyes.current!.scale.y += (blinkAmt - eyes.current!.scale.y) * 0.6;

    // legs
    const legA = 0.95 * run;
    legL.current!.rotation.x = -Math.sin(ph) * legA - 0.25 * s.cheer * Math.abs(Math.sin(t * 6.5));
    legR.current!.rotation.x = Math.sin(ph) * legA - 0.25 * s.cheer * Math.abs(Math.sin(t * 6.5));
    shinL.current!.rotation.x = run * (0.2 + 1.35 * Math.max(0, Math.cos(ph))) + s.cheer * 0.4 * Math.abs(Math.sin(t * 6.5));
    shinR.current!.rotation.x = run * (0.2 + 1.35 * Math.max(0, -Math.cos(ph))) + s.cheer * 0.4 * Math.abs(Math.sin(t * 6.5));

    // arms: idle hang → sprint pump → cheer overhead → wave
    const pump = 1.0 * run;
    const cheerUp = -2.75 + Math.sin(t * 6.5) * 0.15;
    armL.current!.rotation.x = Math.sin(ph) * pump * (1 - s.cheer) + cheerUp * s.cheer;
    armL.current!.rotation.z = 0.14 * idle + 0.25 * s.cheer + 0.05 * run;
    armR.current!.rotation.x = -Math.sin(ph) * pump * (1 - s.cheer) * (1 - s.wave) + (cheerUp * s.cheer + -2.6 * s.wave) * 1;
    armR.current!.rotation.z = -0.14 * idle - 0.25 * s.cheer - 0.05 * run - s.wave * (0.45 + Math.sin(t * 9) * 0.35);
    foreL.current!.rotation.x = -0.25 * idle - 1.3 * run - 0.2 * s.cheer;
    foreR.current!.rotation.x = -0.25 * idle - 1.3 * run * (1 - s.wave) - 0.2 * s.cheer - 0.3 * s.wave;

    // cloak: flares over the shoulders at rest, streams back when sprinting
    const pos = g.cloak.attributes.position as THREE.BufferAttribute;
    const wind = Math.min(s.wind + s.cheer * 0.25, 1);
    let i = 0;
    for (let iv = 0; iv <= CV; iv++) {
      const v = iv / CV;
      for (let iu = 0; iu <= CU; iu++, i++) {
        const u = (iu / CU) * 2 - 1; // -1 right … 1 left, 0 = spine
        const au = Math.abs(u);
        const th = u * 2.15;
        const dx = Math.sin(th);
        const dz = -Math.cos(th);
        const len = (1.02 - 0.34 * au * au) * v;
        // the mascot's pointed shoulder wings
        const wing = Math.exp(-Math.pow((au - 0.62) / 0.2, 2)) * (1 - wind * 0.75);
        const out = 0.2 + 0.26 * v + wing * 0.62 * v * (1.15 - v * 0.35);
        const folds = Math.sin(u * 11 + 0.6) * 0.045 * v * (1 - wing * 0.6);
        const flap = Math.sin(t * (2.2 + wind * 9) - v * 5.5 + u * 2.6) * (0.018 + 0.11 * wind) * v;
        const drop = len * (1 - wing * 0.6) * (1 - wind * 0.62);
        const back = len * wind * 0.98;
        const r0 = out + folds;
        pos.setXYZ(i, dx * r0 * (1 - wind * 0.35 * v) + flap * 0.35, 0.02 - drop + flap * (0.35 + wind * 0.8) + wing * 0.12 * v, dz * (r0 * 0.9) - back - (dz > 0 ? dz * v * 0.55 * wind : 0) + flap * 0.4);
      }
    }
    pos.needsUpdate = true;
    g.cloak.computeVertexNormals();

    // keep hand world position fresh for the baton
    hand.current!.getWorldPosition(tmpPos);
  });

  return (
    <group ref={root}>
      <group ref={hips} position-y={0.86}>
        <group ref={legL} position={[0.1, 0.0, 0]}>
          <mesh geometry={g.thigh} material={mats.suit} castShadow />
          <group ref={shinL} position-y={-0.42}>
            <mesh geometry={g.shin} material={mats.suit} castShadow />
          </group>
        </group>
        <group ref={legR} position={[-0.1, 0.0, 0]}>
          <mesh geometry={g.thigh} material={mats.suit} castShadow />
          <group ref={shinR} position-y={-0.42}>
            <mesh geometry={g.shin} material={mats.suit} castShadow />
          </group>
        </group>

        <group ref={torso}>
          <mesh geometry={g.torso} material={mats.suit} castShadow receiveShadow />
          <mesh geometry={g.scarf} material={mats.cape} position={[0, 0.7, 0]} castShadow receiveShadow />
          <mesh geometry={g.cloak} material={mats.cape} position={[0, 0.69, -0.01]} castShadow receiveShadow frustumCulled={false} />

          <group ref={armL} position={[0.235, 0.56, 0]}>
            <mesh geometry={g.upper} material={mats.suit} castShadow />
            <group ref={foreL} position-y={-0.36}>
              <mesh geometry={g.fore} material={mats.suit} castShadow scale={[-1, 1, 1]} />
            </group>
          </group>
          <group ref={armR} position={[-0.235, 0.56, 0]}>
            <mesh geometry={g.upper} material={mats.suit} castShadow />
            <group ref={foreR} position-y={-0.36}>
              <mesh geometry={g.fore} material={mats.suit} castShadow />
              <object3D ref={hand} position={[0, -0.36, 0.08]} />
            </group>
          </group>

          <group ref={head} position-y={1.12}>
            <mesh geometry={g.head} material={mats.suit} castShadow receiveShadow />
            <group ref={eyes} position={[0, -0.02, 0]}>
              <mesh geometry={g.eyeL} material={mats.eye} />
              <mesh geometry={g.eyeR} material={mats.eye} />
            </group>
            <mesh ref={hairRef} geometry={g.hair} material={mats.hair} castShadow />
            {look.hair === "swirl" && (
              <group ref={loose}>
                {g.loose.map((l, i) => (
                  <mesh key={i} geometry={l} material={mats.hair} />
                ))}
              </group>
            )}
          </group>
        </group>
      </group>
    </group>
  );
}
