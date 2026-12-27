"use client";
/* eslint-disable react-hooks/immutability -- three.js objects are mutated per frame by design */

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { keyed, PAL, story } from "./store";
import { at, buildRibbon, LEN, TRACK_W, yawAt } from "./track";
import { air, pbr, rng, SKY_GLSL, tex, type Tier, WATER_Y } from "./gfx";
import Water from "./Water";
import Landscape from "./Landscape";

/* -------------------------------------------------------------------------- */
/* Atmosphere: blue hour → first light → golden sunrise, keyed to the story     */
/* -------------------------------------------------------------------------- */

// p, zenith, mid sky, horizon, sun
type SkyKey = [number, string, string, string, string];
const SKY: SkyKey[] = [
  [0.0, "#14264f", "#5a63a0", "#f0a08e", "#ff9468"],
  [0.2, "#162c59", "#5f6fa8", "#f2a68a", "#ff9862"],
  [0.4, "#1a3565", "#6c80b0", "#f4ae88", "#ffa066"],
  [0.62, "#214679", "#8598bd", "#f8bd8e", "#ffb06e"],
  [0.8, "#27568f", "#8ba3c2", "#f6bd84", "#ffb468"],
  [1.0, "#2f6db4", "#93b2cc", "#f7c88e", "#ffc27c"],
];

export const atmos = {
  /** 1 before first light, 0 in full day */
  night: 1,
  /** 0 → 1 as the sun clears the hills */
  dawn: 0,
};

const ca = new THREE.Color();
const cb = new THREE.Color();
function lerpSky(p: number) {
  let i = 0;
  while (i < SKY.length - 2 && p > SKY[i + 1][0]) i++;
  const a = SKY[i];
  const b = SKY[i + 1];
  const t = THREE.MathUtils.smoothstep(p, a[0], b[0]);
  const set = (out: THREE.Color, k: 1 | 2 | 3 | 4) => out.copy(ca.set(a[k])).lerp(cb.set(b[k]), t);
  set(air.uTop.value, 1);
  set(air.uMid.value, 2);
  set(air.uHor.value, 3);
  set(air.uSun.value, 4);
  const elev = keyed([[0, -0.02], [0.35, 0.0], [0.55, 0.035], [0.8, 0.085], [1, 0.15]], p);
  air.uSunDir.value.set(keyed([[0, 0.3], [0.8, 0.3], [1, 0.12]], p), elev, -1).normalize();
  atmos.dawn = THREE.MathUtils.smoothstep(p, 0.38, 0.95);
  atmos.night = 1 - THREE.MathUtils.smoothstep(p, 0.1, 0.7);
  air.uSunUp.value = THREE.MathUtils.smoothstep(p, 0.42, 0.8);
  air.uNight.value = atmos.night;
}

const skyVert = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_Position = p.xyww; // pinned to the far plane
  }`;

function skyMaterial(forEnv: boolean) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    uniforms: air as unknown as Record<string, THREE.IUniform>,
    vertexShader: skyVert,
    fragmentShader: /* glsl */ `
      varying vec3 vDir;
      ${SKY_GLSL}
      void main() {
        vec3 d = normalize(vDir);
        vec3 col;
        if (d.y > 0.0) {
          col = skyFull(d, ${forEnv ? "0.0" : "1.0"});
          ${forEnv ? "col += uSun * pow(max(dot(d, uSunDir), 0.0), 60.0) * 5.0 * (0.25 + 0.75 * uSunUp);" : "col += sunDisc(d);"}
        } else {
          // the lake, seen from below the horizon line (also the ground bounce of the IBL)
          vec3 m = skyBase(vec3(d.x, -d.y, d.z));
          col = mix(skyBase(vec3(d.x, 0.02, d.z)), m * vec3(0.16, 0.2, 0.26), smoothstep(0.0, -0.22, d.y));
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
}

function Sky() {
  const mat = useMemo(() => skyMaterial(false), []);
  const ref = useRef<THREE.Mesh>(null);
  useFrame(({ camera }) => void ref.current?.position.copy(camera.position));
  return (
    <mesh ref={ref} material={mat} renderOrder={-10} frustumCulled={false} userData={{ noMirror: true }}>
      <sphereGeometry args={[900, 32, 16]} />
    </mesh>
  );
}

/** image-based light: the sky itself is prefiltered and re-used by every material */
function SkyLight({ tier }: { tier: Tier }) {
  const { gl, scene } = useThree();
  const st = useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const envScene = new THREE.Scene();
    envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), skyMaterial(true)));
    return { pm, envScene, last: -1, rt: null as THREE.WebGLRenderTarget | null, wait: 0 };
  }, [gl]);
  useEffect(
    () => () => {
      scene.environment = null;
      st.rt?.dispose();
      st.pm.dispose();
    },
    [st, scene]
  );
  useFrame((_, dt) => {
    st.wait -= dt;
    if (Math.abs(story.p - st.last) < 0.03 || (st.wait > 0 && st.last >= 0)) return;
    st.last = story.p;
    st.wait = 0.25;
    const next = st.pm.fromScene(st.envScene, 0.03, 0.1, 50, { size: tier === "high" ? 128 : 64 });
    scene.environment = next.texture;
    st.rt?.dispose();
    st.rt = next;
  });
  return null;
}

function Stars() {
  const { geo, mat } = useMemo(() => {
    const r = rng(7);
    const n = 900;
    const pos = new Float32Array(n * 3);
    const size = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const th = r() * Math.PI * 2;
      const y = 0.16 + Math.pow(r(), 0.8) * 0.84;
      const rr = Math.sqrt(1 - y * y);
      pos.set([Math.cos(th) * rr * 600, y * 600, Math.sin(th) * rr * 600], i * 3);
      size[i] = 0.7 + Math.pow(r(), 8) * 2.2;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uOpacity: { value: 1 }, uTime: air.uTime, uPx: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute float aSize; uniform float uTime; uniform float uPx; varying float vTw;
        void main() {
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          vTw = (0.65 + 0.35 * sin(uTime * 2.0 + position.x * 0.13 + position.z * 0.07)) * smoothstep(90.0, 380.0, position.y);
          gl_PointSize = aSize * uPx * 1.5;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uOpacity; varying float vTw;
        void main() {
          float a = smoothstep(0.5, 0.0, length(gl_PointCoord - 0.5));
          gl_FragColor = vec4(vec3(1.0, 0.96, 0.92), a * uOpacity * vTw);
        }`,
    });
    return { geo, mat };
  }, []);
  const ref = useRef<THREE.Points>(null);
  const dpr = useThree((s) => s.viewport.dpr);
  useFrame(({ camera }) => {
    ref.current?.position.copy(camera.position);
    mat.uniforms.uOpacity.value = Math.pow(atmos.night, 1.5) * 0.85;
    mat.uniforms.uPx.value = dpr;
  });
  return <points ref={ref} geometry={geo} material={mat} frustumCulled={false} renderOrder={-9} userData={{ noMirror: true }} />;
}

/* -------------------------------------------------------------------------- */
/* The track: a rubber running track on a concrete causeway                     */
/* -------------------------------------------------------------------------- */

export const trackUniforms = { uLit: { value: 0 } };

const HW = TRACK_W / 2;
const KERB = 0.34;
const DECK = 0.62;

function Track() {
  const { surface, deck, rubber, concrete } = useMemo(() => {
    const surface = buildRibbon([[-HW, 0, HW, 0]], 900);
    const o = HW + KERB;
    const deck = buildRibbon(
      [
        [HW, -0.005, HW, 0.07],
        [HW, 0.07, o, 0.07],
        [o, 0.07, o, -DECK * 0.62],
        [o, -DECK * 0.62, 1.1, -DECK],
        [1.1, -DECK, -1.1, -DECK],
        [-1.1, -DECK, -o, -DECK * 0.62],
        [-o, -DECK * 0.62, -o, 0.07],
        [-o, 0.07, -HW, 0.07],
        [-HW, 0.07, -HW, -0.005],
      ],
      420
    );
    const rubber = pbr({
      color: "#8f2536",
      rough: 0.82,
      normal: tex.crumb(),
      repeat: [1.9, 1.9],
      bump: 0.36,
      patchKey: "tartan",
      patch: (s) => {
        s.uniforms.uLit = trackUniforms.uLit;
        s.vertexShader = s.vertexShader
          .replace("#include <common>", "#include <common>\nattribute float aU; attribute float aLat; varying vec3 vTr;")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\nvTr = vec3(aLat, uv.y, aU);");
        s.fragmentShader = s.fragmentShader
          .replace("#include <common>", "#include <common>\nvarying vec3 vTr; uniform float uLit; float paint; float damp;")
          .replace(
            "#include <color_fragment>",
            `#include <color_fragment>
            {
              vec2 q = vec2(vTr.x, vTr.y);
              float grain = texture2D(uNoise, q * 0.9).b;
              float wear = texture2D(uNoise, q * vec2(0.16, 0.05)).r;
              damp = smoothstep(0.58, 0.76, texture2D(uNoise, q * vec2(0.1, 0.045) + 0.37).g);
              // footfall darkens the middle of each lane
              float lane = abs(fract((vTr.x + ${HW.toFixed(3)}) / ${(TRACK_W / 4).toFixed(3)}) - 0.5) * 2.0;
              diffuseColor.rgb *= (0.72 + 0.5 * grain) * (0.8 + 0.4 * wear) * (0.88 + 0.16 * lane);
              diffuseColor.rgb *= 1.0 - 0.38 * damp;
              // painted lines, slightly worn
              float fw = max(fwidth(vTr.x), 0.0008);
              paint = 0.0;
              for (int i = 1; i < 4; i++) {
                float c = -${HW.toFixed(3)} + float(i) * ${(TRACK_W / 4).toFixed(3)};
                paint += 1.0 - smoothstep(0.022, 0.022 + fw * 1.5, abs(vTr.x - c));
              }
              paint += 1.0 - smoothstep(0.028, 0.028 + fw * 1.5, abs(abs(vTr.x) - ${(HW - 0.06).toFixed(3)}));
              paint = clamp(paint, 0.0, 1.0) * smoothstep(0.22, 0.5, wear + grain * 0.35);
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.83, 0.79, 0.73) * (0.8 + 0.3 * grain), paint);
            }`
          )
          .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor, 0.6, paint), 0.34, damp * 0.8);");
      },
    });
    const concrete = pbr({
      color: "#9a918c",
      rough: 0.86,
      normal: tex.concrete(),
      repeat: [0.4, 0.4],
      bump: 0.8,
      patchKey: "deck",
      patch: (s) => {
        s.uniforms.uLit = trackUniforms.uLit;
        s.vertexShader = s.vertexShader
          .replace("#include <common>", "#include <common>\nattribute float aU; attribute float aLat; varying vec3 vTr; varying float vH;")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\nvTr = vec3(aLat, uv.y, aU); vH = position.y;");
        s.fragmentShader = s.fragmentShader
          .replace("#include <common>", "#include <common>\nvarying vec3 vTr; varying float vH; uniform float uLit;")
          .replace(
            "#include <color_fragment>",
            `#include <color_fragment>
            {
              float st = texture2D(uNoise, vec2(vTr.y * 0.09, vH * 0.35)).r;
              float gr = texture2D(uNoise, vec2(vTr.y, vTr.x + vH) * 0.7).b;
              diffuseColor.rgb *= (0.62 + 0.62 * st) * (0.85 + 0.3 * gr);
              // expansion joints
              float j = abs(fract(vTr.y / 4.0) - 0.5) * 4.0;
              diffuseColor.rgb *= 0.55 + 0.45 * smoothstep(1.975, 1.95, j);
            }`
          )
          // a slim light strip let into the kerb: on once the baton has passed
          .replace(
            "#include <emissivemap_fragment>",
            `#include <emissivemap_fragment>
            {
              float k = 1.0 - smoothstep(0.018, 0.03, abs(abs(vTr.x) - ${(HW + 0.09).toFixed(3)}));
              float on = smoothstep(uLit + 0.002, uLit - 0.006, vTr.z);
              totalEmissiveRadiance += k * step(0.5, normal.y + 1.5) * mix(vec3(0.02, 0.005, 0.008), vec3(2.3, 0.32, 0.42), on);
            }`
          );
      },
    });
    return { surface, deck, rubber, concrete };
  }, []);
  return (
    <>
      <mesh geometry={surface} material={rubber} receiveShadow />
      <mesh geometry={deck} material={concrete} receiveShadow castShadow />
    </>
  );
}

/** piers carrying the causeway, and bollard lamps that wake as the baton passes */
function Structure() {
  const nP = Math.floor(LEN / 9);
  const nL = Math.floor(LEN / 7);
  const piers = useRef<THREE.InstancedMesh>(null);
  const posts = useRef<THREE.InstancedMesh>(null);
  const bulbs = useRef<THREE.InstancedMesh>(null);
  const mats = useMemo(
    () => ({
      pier: pbr({ color: "#857c78", rough: 0.9, normal: tex.concrete(), repeat: [2, 1], bump: 1 }),
      post: pbr({ color: "#2b2a2e", rough: 0.38, metal: 0.85 }),
      bulb: new THREE.MeshBasicMaterial({ toneMapped: false }),
      on: new THREE.Color(PAL.sun).lerp(new THREE.Color("#ffdf9a"), 0.35).multiplyScalar(3.4),
      off: new THREE.Color("#3b3138"),
    }),
    []
  );
  const geo = useMemo(() => {
    const pier = new THREE.CylinderGeometry(0.3, 0.42, 4.4, 14);
    pier.translate(0, -2.2, 0);
    const post = new THREE.CylinderGeometry(0.055, 0.075, 0.78, 12);
    post.translate(0, 0.39, 0);
    const bulb = new THREE.CylinderGeometry(0.062, 0.058, 0.15, 12);
    bulb.translate(0, 0.86, 0);
    return { pier, post, bulb };
  }, []);
  const lamps = useMemo(() => {
    const out: { u: number; p: THREE.Vector3; yaw: number }[] = [];
    for (let i = 1; i < nL; i++) for (const s of [-1, 1]) out.push({ u: i / nL, p: at(i / nL, s * (HW + KERB - 0.1), 0.07), yaw: yawAt(i / nL) });
    return out;
  }, [nL]);
  const lit = useMemo(() => new Uint8Array(lamps.length).fill(2), [lamps]);

  useEffect(() => {
    const o = new THREE.Object3D();
    const pm = piers.current;
    if (pm) {
      for (let i = 0; i < nP; i++)
        [-1, 1].forEach((s, k) => {
          o.position.copy(at((i + 0.5) / nP, s * 0.82, -DECK + 0.05));
          o.updateMatrix();
          pm.setMatrixAt(i * 2 + k, o.matrix);
        });
      pm.instanceMatrix.needsUpdate = true;
    }
    lamps.forEach((l, i) => {
      o.position.copy(l.p);
      o.rotation.y = l.yaw;
      o.updateMatrix();
      posts.current?.setMatrixAt(i, o.matrix);
      bulbs.current?.setMatrixAt(i, o.matrix);
      bulbs.current?.setColorAt(i, mats.off);
    });
    if (posts.current) posts.current.instanceMatrix.needsUpdate = true;
    if (bulbs.current) bulbs.current.instanceMatrix.needsUpdate = true;
  }, [lamps, nP, mats]);

  useFrame(() => {
    const b = bulbs.current;
    if (!b) return;
    let dirty = false;
    const u = trackUniforms.uLit.value;
    lamps.forEach((d, i) => {
      const s = d.u < u + 0.014 ? 1 : 0;
      if (lit[i] !== s) {
        lit[i] = s;
        b.setColorAt(i, s ? mats.on : mats.off);
        dirty = true;
      }
    });
    if (dirty && b.instanceColor) b.instanceColor.needsUpdate = true;
  });
  return (
    <>
      <instancedMesh ref={piers} args={[geo.pier, mats.pier, nP * 2]} frustumCulled={false} />
      <instancedMesh ref={posts} args={[geo.post, mats.post, lamps.length]} frustumCulled={false} castShadow />
      <instancedMesh ref={bulbs} args={[geo.bulb, mats.bulb, lamps.length]} frustumCulled={false} />
    </>
  );
}

/** golden dust hanging in the light, always around the camera */
function Motes({ tier }: { tier: Tier }) {
  const { geo, mat } = useMemo(() => {
    const n = tier === "high" ? 260 : 110;
    const r = rng(19);
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) pos[i] = r();
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: air.uTime, uSun: air.uSun, uSunDir: air.uSunDir, uC: { value: new THREE.Vector3() }, uK: { value: 0 }, uPx: { value: 1 } },
      vertexShader: /* glsl */ `
        uniform float uTime, uPx; uniform vec3 uC, uSunDir; varying float vA;
        void main() {
          vec3 box = vec3(18.0, 7.0, 18.0);
          vec3 drift = vec3(uTime * 0.18 + sin(uTime * 0.4 + position.y * 20.0) * 0.3, uTime * 0.05, uTime * 0.11);
          vec3 p = (fract(position + (drift - uC) / box) - 0.5) * box + uC;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          float d = -mv.z;
          float back = pow(max(dot(normalize(p - cameraPosition), uSunDir), 0.0), 3.0);
          vA = smoothstep(0.6, 2.5, d) * smoothstep(11.0, 5.0, d) * (0.18 + back) * (0.6 + 0.4 * sin(uTime * 2.0 + position.x * 60.0));
          gl_PointSize = clamp((0.5 + position.x) * uPx * 16.0 / d, 1.0, 9.0 * uPx);
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uSun; uniform float uK; varying float vA;
        void main() {
          float a = smoothstep(0.5, 0.05, length(gl_PointCoord - 0.5));
          gl_FragColor = vec4(uSun * 1.8, a * vA * uK);
        }`,
    });
    return { geo, mat };
  }, [tier]);
  const dpr = useThree((s) => s.viewport.dpr);
  useFrame(({ camera }) => {
    mat.uniforms.uC.value.copy(camera.position);
    mat.uniforms.uK.value = 0.35 + 0.65 * atmos.dawn;
    mat.uniforms.uPx.value = dpr;
  });
  return <points geometry={geo} material={mat} frustumCulled={false} userData={{ noMirror: true }} />;
}

/* -------------------------------------------------------------------------- */

/** the sun: one soft-shadowed directional light that rides with the team */
function SunLight({ tier }: { tier: Tier }) {
  const key = useRef<THREE.DirectionalLight>(null);
  const cool = useRef<THREE.DirectionalLight>(null);
  const dir = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const l = key.current;
    if (!l) return;
    const s = air.uSunDir.value;
    dir.set(s.x + 0.25, Math.max(s.y, 0.0) * 0.8 + 0.42, s.z).normalize();
    l.color.copy(air.uSun.value).lerp(ca.set("#fff1de"), 0.45 + atmos.dawn * 0.15);
    l.intensity = 1.7 + atmos.dawn * 3.4;
    // snap to shadow texels so the edges don't crawl while the team runs
    const step = 0.05;
    const fx = Math.round(story.focus.x / step) * step;
    const fz = Math.round(story.focus.z / step) * step;
    l.position.set(fx, story.focus.y, fz).addScaledVector(dir, 34);
    l.target.position.set(fx, story.focus.y, fz);
    l.target.updateMatrixWorld();
    if (cool.current) {
      // the sky opposite the sun: a cool kicker that keeps dark suits readable
      cool.current.position.set(fx - s.x * 20 - 6, story.focus.y + 11, fz - s.z * 20);
      cool.current.target.position.copy(l.target.position);
      cool.current.target.updateMatrixWorld();
      cool.current.color.set("#c3cfff").lerp(ca.set("#ffc9b0"), atmos.dawn * 0.4);
      cool.current.intensity = 1.9 - atmos.dawn * 0.9;
    }
  });
  const size = tier === "high" ? 2048 : 1024;
  const r = tier === "high" ? 13 : 9;
  return (
    <>
      <directionalLight
        ref={key}
        castShadow
        shadow-mapSize={[size, size]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.035}
        shadow-radius={tier === "high" ? 5 : 3}
        shadow-camera-left={-r}
        shadow-camera-right={r}
        shadow-camera-top={r}
        shadow-camera-bottom={-r}
        shadow-camera-near={4}
        shadow-camera-far={70}
      />
      <directionalLight ref={cool} />
    </>
  );
}

export default function Environment({ tier }: { tier: Tier }) {
  useMemo(() => {
    air.uNoise.value ??= tex.noise();
    lerpSky(story.p);
  }, []);
  useFrame(({ clock }) => {
    lerpSky(story.p);
    air.uTime.value = clock.elapsedTime;
  });
  return (
    <>
      <SkyLight tier={tier} />
      <SunLight tier={tier} />
      <Sky />
      <Stars />
      <Water tier={tier} y={WATER_Y} />
      <Landscape tier={tier} />
      <Track />
      <Structure />
      <Motes tier={tier} />
    </>
  );
}
