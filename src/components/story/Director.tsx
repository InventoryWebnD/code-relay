"use client";
/* eslint-disable react-hooks/immutability -- three.js objects are mutated per frame by design */

import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Trail } from "@react-three/drei";
import * as THREE from "three";
import Runner, { type Look, type Rig } from "./Runner";
import { CHAPTERS, clamp, keyed, MARK, PAL, range, story, TEAM_U } from "./store";
import { frameAt, LEN, makeFrame } from "./track";
import { trackUniforms } from "./Environment";
import { merge, pbr } from "./gfx";

/* The cast ----------------------------------------------------------------- */
export const CAST: { name: string; role: string; look: Look }[] = [
  { name: "Webby", role: "The opener", look: { suit: "#1d2021", cape: "#4f9e9e", hair: "swirl", hairColor: "#16181a" } },
  { name: "Rubi", role: "The anchor", look: { suit: "#7f1631", cape: "#e2a010", hair: "bun", hairColor: "#1d090f" } },
  { name: "Kit", role: "The builder", look: { suit: "#d8cfc4", cape: "#a81f43", hair: "cap", hairColor: "#14244f", eye: "#1a0a10" } },
  { name: "Nova", role: "The designer", look: { suit: "#22336f", cape: "#dd9fb0", hair: "puff", hairColor: "#120c1a" } },
];

// lanes across the 3.4-wide road
const LANE_AFTER = [-0.42, 0.42, -1.22, 1.22];
// where the team waits for the opener (u), and how far each runs ahead of the pack
const WAIT = [0, MARK.pass + 0.002, MARK.pass + 0.0005, MARK.pass + 0.0035];
const LEAD = [-0.0012, 0.0016, -0.0004, 0.0004];

const pass = CHAPTERS.find((c) => c.id === "pass")!;
const idea = CHAPTERS.find((c) => c.id === "idea")!;
const HANDOFF: [number, number] = [0.578, 0.594];

/* Camera shots: [p, fwd, up, right, lookFwd, lookUp, lookRight, fov] ------- */
type Shot = [number, number, number, number, number, number, number, number];
const SHOTS: Shot[] = [
  [0.0, 8.2, 1.7, 2.6, 0, 1.45, 2.9, 34],
  [0.06, 8.8, 2.2, 3.6, 0, 1.35, 2.6, 38],
  [0.11, -6.2, 2.4, 2.4, 4, 1.0, -1.6, 42],
  [0.18, -7.5, 3.4, -3.2, 5, 1.0, -1.8, 46],
  [0.245, 15, 11, -15, -2, 5, 0, 48],
  [0.3, -9, 5.5, 0, 14, 3.5, 0, 52],
  [0.36, -8.5, 4.5, 0, 14, 4, 0, 56],
  [0.425, 12, 5, 1, -4, 3, 0, 54],
  [0.47, 6, 2.6, 4.6, 0, 1.4, 1.6, 42],
  [0.525, 11, 13, 15, -5, 0, 0, 50],
  [0.565, 3.4, 1.9, 5.4, 2.4, 1.3, 0, 38],
  [0.6, 2.2, 1.9, 5.2, 2.2, 1.3, 0, 40],
  [0.635, -7.5, 3.2, 3, 5, 1.2, -1.6, 44],
  [0.7, -6, 1.1, 1.8, 10, 6, 0, 54],
  [0.75, -2, 8, -32, 2, 5, 0, 44],
  [0.8, 9, 3.2, 4.5, -3, 2.2, 0, 48],
  [0.86, -7, 3, -3, 4, 1.3, -1.6, 42],
  [0.915, 6.4, 1.3, 1.9, 0, 1.75, 2.0, 40],
  [0.945, 5.6, 1.2, -3.6, -1, 2.3, -1.6, 46],
  [0.975, -5.5, 1.7, -4.4, 6, 2.6, 0.6, 46],
  [1.0, -9.5, 2.3, -2.4, 10, 3.0, 1.2, 44],
];

// phones: a tall, thin frame. Keep the team centred and look along the track so
// the hand-off, the crowd and the gantry stack up in depth instead of falling
// off the sides.
const SHOTS_TALL: Shot[] = [
  [0.0, 9.0, 1.9, 1.9, 0, 1.42, 0, 40],
  [0.06, 9.2, 2.2, 2.8, 0, 1.4, 0, 42],
  [0.11, -7.2, 2.9, 1.6, 4, 1.1, 0, 46],
  [0.18, -9, 4.2, -2.4, 5, 1.4, 0, 50],
  [0.245, 17, 9.5, -7, -4, 4.5, 0, 56],
  [0.3, -14, 6.2, 0, 14, 4.2, 0, 62],
  [0.36, -15, 5.6, 0, 14, 4.6, 0, 66],
  [0.425, 14, 6, 1, -4, 3, 0, 62],
  [0.47, 9, 3.2, 2.6, 0, 1.3, 0, 48],
  [0.525, 17, 11, 6, -5, 0.2, 0, 54],
  [0.565, 10.5, 2.5, 1.9, 2.4, 1.25, 0.1, 42],
  [0.6, 9, 2.3, 2.5, 2.0, 1.25, 0, 42],
  [0.635, -8.5, 3.4, 2, 5, 1.2, 0, 50],
  [0.7, -8, 1.4, 1.2, 10, 5.4, 0, 60],
  [0.75, -26, 6.5, -9, 2, 6, 0, 54],
  [0.8, 11, 3.2, 2.4, -3, 2.2, 0, 54],
  [0.86, -8, 3, -1.8, 4, 1.4, 0, 48],
  [0.915, 8.4, 1.5, 1.2, 0, 1.5, 0, 42],
  [0.945, 8, 1.3, -2.2, -1, 2.2, 0, 50],
  [0.975, -8, 1.9, -2.4, 6, 2.6, 0, 52],
  [1.0, -11, 2.2, -1.0, 10, 3.6, 0.6, 54],
];

const tracks = (shots: Shot[]) => Array.from({ length: 8 }, (_, k) => shots.map((s) => [s[0], s[k]] as [number, number]));
const WIDE_KEYS = tracks(SHOTS);
const TALL_KEYS = tracks(SHOTS_TALL);

const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const qA = new THREE.Quaternion();
const qB = new THREE.Quaternion();
const f = makeFrame();

function dampAngle(a: number, b: number, k: number) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * k;
}

export default function Director() {
  const rigs = [useRef<Rig | null>(null), useRef<Rig | null>(null), useRef<Rig | null>(null), useRef<Rig | null>(null)];
  const baton = useRef<THREE.Group>(null);
  const batonLight = useRef<THREE.PointLight>(null);
  const trail = useRef<THREE.Mesh>(null);
  const { batonMat, capMat, batonGeo } = useMemo(() => {
    const core = new THREE.CylinderGeometry(0.052, 0.052, 0.36, 24);
    const parts = [-1, 1].map((s) => {
      const c = new THREE.CapsuleGeometry(0.058, 0.09, 6, 20);
      c.translate(0, s * 0.22, 0);
      return c;
    });
    return {
      batonGeo: { core, caps: merge(parts) },
      batonMat: new THREE.MeshBasicMaterial({ color: new THREE.Color(PAL.sun), toneMapped: false }),
      capMat: pbr({ color: "#e8e2da", rough: 0.22, metal: 0.9 }),
    };
  }, []);
  const { camera, size } = useThree();
  const cam = useMemo(() => ({ pos: new THREE.Vector3(5, 2, 12), look: new THREE.Vector3(0, 1.2, 0), init: false, fov: 34, lift: -1 }), []);
  const sim = useMemo(() => ({ u: [0, WAIT[1], WAIT[2], WAIT[3]], yaw: [0, 0, 0, 0], lane: [0, LANE_AFTER[1], LANE_AFTER[2], LANE_AFTER[3]] }), []);

  useFrame((_, dtRaw) => {
    const dt = Math.max(Math.min(dtRaw, 0.05), 1e-4);
    // ease the scroll so the world glides instead of jumping
    story.p += (story.target - story.p) * (1 - Math.exp(-dt * 3.2));
    if (Math.abs(story.target - story.p) < 1e-5) story.p = story.target;
    const p = story.p;
    const teamU = keyed(TEAM_U, p);
    trackUniforms.uLit.value = teamU;
    const now = performance.now() / 1000;

    const cheer = range(p, 0.93, 0.95);
    const passK = range(p, pass.from + 0.06, pass.from + 0.13);

    for (let i = 0; i < 4; i++) {
      const rig = rigs[i].current;
      if (!rig) continue;
      let u: number;
      let lane: number;
      let wantYaw: number;
      let wave = 0;
      if (i === 0) {
        u = teamU + LEAD[0] * passK;
        lane = LANE_AFTER[0] * passK;
      } else {
        u = Math.max(WAIT[i], teamU + LEAD[i]);
        lane = LANE_AFTER[i];
      }
      const du = u - sim.u[i];
      sim.u[i] = u;
      const dist = Math.abs(du) * LEN;
      const speed = dist / dt;
      const moving = clamp((speed - 0.4) / 3);
      frameAt(u, f);
      const forwardYaw = Math.atan2(f.fwd.x, f.fwd.z);
      if (i > 0 && u <= WAIT[i] + 1e-6) {
        // waiting at the exchange zone: face the opener, wave them in
        const gap = WAIT[i] - teamU;
        const turn = gap < 0.01 ? 0 : 1;
        wantYaw = forwardYaw + Math.PI * turn;
        wave = i === 1 ? clamp(1 - gap / 0.05) * (gap > 0.004 ? 1 : 0) : 0;
      } else {
        wantYaw = du < 0 ? forwardYaw + Math.PI : forwardYaw;
      }
      sim.yaw[i] = dampAngle(sim.yaw[i], wantYaw, 1 - Math.exp(-dt * 8));
      sim.lane[i] += (lane - sim.lane[i]) * (1 - Math.exp(-dt * 4));

      // hero hops when you click the stage
      let lift = 0;
      if (i === 0) {
        const j = (now - story.jumpAt) / 0.62;
        if (j >= 0 && j <= 1) lift = 4 * 0.75 * j * (1 - j);
      }

      rig.root.position.copy(f.pos).addScaledVector(f.right, sim.lane[i]);
      rig.root.position.y += lift;
      rig.root.rotation.y = sim.yaw[i];
      rig.pose.run = moving * (1 - cheer);
      rig.pose.stride = dist;
      rig.pose.cheer = cheer;
      rig.pose.wave = wave;
      rig.pose.lift = 0;
      rig.pose.look = i === 0 ? 1 : 0.4;
      rig.root.visible = i === 0 || p > pass.from - 0.1;
    }

    // baton: hero's hand → handoff → anchor's hand
    const h0 = rigs[0].current;
    const h1 = rigs[1].current;
    if (h0 && h1 && baton.current) {
      h0.root.updateMatrixWorld(true);
      h1.root.updateMatrixWorld(true);
      h0.hand.getWorldPosition(tmpA);
      h1.hand.getWorldPosition(tmpB);
      h0.hand.getWorldQuaternion(qA);
      h1.hand.getWorldQuaternion(qB);
      const x = range(p, HANDOFF[0], HANDOFF[1]);
      const e = x * x * (3 - 2 * x);
      baton.current.position.lerpVectors(tmpA, tmpB, e);
      baton.current.position.y += Math.sin(e * Math.PI) * 0.35;
      baton.current.quaternion.slerpQuaternions(qA, qB, e);
      story.baton.copy(baton.current.position);
      if (trail.current) trail.current.visible = p > 0.085 && cheer < 0.6;
      const charge = range(p, idea.from, idea.to - 0.03);
      const pulse = 1 + Math.sin(now * 6) * 0.08 * charge;
      batonMat.color.set(PAL.sun).multiplyScalar((0.35 + charge * 3.2) * pulse);
      if (batonLight.current) batonLight.current.intensity = (1.2 + charge * 9) * pulse;
    }

    // camera rides the team
    const focusU = teamU;
    frameAt(focusU, f);
    story.focus.copy(f.pos);
    // phones and any portrait viewport (tablets upright, split-screen windows)
    const narrow = size.width < 820 || size.width / size.height < 0.85;
    const keys = narrow ? TALL_KEYS : WIDE_KEYS;
    const shotAt = (k: number) => keyed(keys[k], p);
    const pf = shotAt(1);
    const pu = shotAt(2);
    const pr = shotAt(3);
    tmpA.copy(f.pos).addScaledVector(f.fwd, pf).addScaledVector(f.up, pu).addScaledVector(f.right, pr);
    tmpA.addScaledVector(f.right, story.pointer.x * -0.5).addScaledVector(f.up, story.pointer.y * 0.3);
    tmpB.copy(f.pos)
      .addScaledVector(f.fwd, shotAt(4))
      .addScaledVector(f.up, shotAt(5))
      .addScaledVector(f.right, shotAt(6));
    if (story.snap) {
      story.p = story.target;
      cam.init = false;
      story.snap = false;
    }
    if (!cam.init) {
      cam.pos.copy(tmpA);
      cam.look.copy(tmpB);
      cam.init = true;
    }
    const kc = 1 - Math.exp(-dt * 3);
    cam.pos.lerp(tmpA, kc);
    cam.look.lerp(tmpB, kc);
    camera.position.copy(cam.pos);
    camera.lookAt(cam.look);
    const pc = camera as THREE.PerspectiveCamera;
    // phones: the copy fills the lower half, so lift the whole picture up
    const lift = narrow ? Math.round(size.height * 0.14) : 0;
    const liftKey = lift * 100000 + size.width;
    if (liftKey !== cam.lift) {
      cam.lift = liftKey;
      if (lift) pc.setViewOffset(size.width, size.height, 0, lift, size.width, size.height);
      else pc.clearViewOffset();
    }
    const fov = shotAt(7);
    if (Math.abs(pc.fov - fov) > 0.01) {
      pc.fov += (fov - pc.fov) * kc;
      pc.updateProjectionMatrix();
    }
  });

  return (
    <>
      {CAST.map((c, i) => (
        <Runner key={c.name} look={c.look} rigRef={rigs[i]} />
      ))}
      <group ref={baton}>
        <Trail ref={trail as never} width={0.55} length={3.4} decay={1.6} color={new THREE.Color(PAL.sun).multiplyScalar(1.5)} attenuation={(w) => w * w}>
          <mesh material={batonMat} geometry={batonGeo.core} />
        </Trail>
        <mesh material={capMat} geometry={batonGeo.caps} castShadow />
        <pointLight ref={batonLight} color={PAL.sun} distance={8} decay={1.6} intensity={2} />
      </group>
    </>
  );
}
