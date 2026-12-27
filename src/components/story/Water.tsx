"use client";
/* eslint-disable react-hooks/immutability -- three.js objects are mutated per frame by design */

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { air, SKY_GLSL, tex, type Tier } from "./gfx";

const FLIP_X = new THREE.Matrix4().makeScale(-1, 1, 1);
const UP = new THREE.Vector3(0, 1, 0);
const MIRROR = 1; // render layer of everything the lake reflects

/**
 * The lake: wind ripples from a procedural normal map, Fresnel reflections of
 * the analytic sky, a half-size planar mirror of the track, hills and runners,
 * and sun glitter that only appears once the sun is up.
 */
export default function Water({ tier, y }: { tier: Tier; y: number }) {
  const { gl, scene, size } = useThree();
  const mesh = useRef<THREE.Mesh>(null);

  const { mat, rt, cam } = useMemo(() => {
    const cam = new THREE.PerspectiveCamera();
    cam.layers.set(MIRROR);
    cam.matrixAutoUpdate = false;
    const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: true, stencilBuffer: false, samples: 0 });
    const mat = new THREE.ShaderMaterial({
      toneMapped: false,
      uniforms: {
        ...(air as unknown as Record<string, THREE.IUniform>),
        uRipple: { value: tex.water() },
        uMirror: { value: rt.texture },
        uMirrorM: { value: new THREE.Matrix4() },
      },
      vertexShader: /* glsl */ `
        uniform mat4 uMirrorM; varying vec3 vW; varying vec4 vM;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vW = w.xyz;
          vM = uMirrorM * w;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vW; varying vec4 vM;
        uniform sampler2D uRipple, uMirror;
        ${SKY_GLSL}
        void main() {
          vec3 toFrag = vW - cameraPosition;
          float dist = length(toFrag);
          vec3 d = toFrag / dist;
          vec2 p = vW.xz;
          float t = uTime;
          vec3 a = texture2D(uRipple, p * 0.052 + vec2(t * 0.011, t * 0.006)).xyz * 2.0 - 1.0;
          vec3 b = texture2D(uRipple, p * vec2(0.13, 0.17) - vec2(t * 0.019, -t * 0.012)).xyz * 2.0 - 1.0;
          vec3 c = texture2D(uRipple, p * 0.47 + vec2(-t * 0.03, t * 0.035)).xyz * 2.0 - 1.0;
          // calm lanes and breezy patches
          float gust = smoothstep(0.35, 0.7, texture2D(uNoise, p * 0.0065 + t * 0.002).r);
          float k = (0.055 + 0.12 * gust) / (1.0 + dist * 0.012);
          vec2 slope = (a.xy * 0.9 + b.xy * 0.7 + c.xy * 0.45) * k;
          vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));

          float cosv = max(dot(-d, N), 0.0);
          float F = 0.02 + 0.98 * pow(1.0 - cosv, 5.0);
          vec3 R = reflect(d, N);
          R.y = abs(R.y) + 0.004;
          vec3 refl = skyFull(normalize(R), 0.0);

          vec2 muv = vM.xy / vM.w + slope * vec2(0.55, 0.9);
          if (vM.w > 0.0) {
            vec4 m = texture2D(uMirror, clamp(muv, 0.002, 0.998));
            refl = mix(refl, m.rgb / max(m.a, 0.001), clamp(m.a, 0.0, 1.0));
          }

          // light that enters the water and comes back out green-blue
          float into = pow(max(dot(normalize(vec3(d.x, 0.0, d.z)), normalize(vec3(uSunDir.x, 0.0, uSunDir.z))), 0.0), 2.0);
          vec3 deep = mix(vec3(0.006, 0.022, 0.036), vec3(0.016, 0.06, 0.066), 0.35 + 0.65 * uSunUp);
          vec3 body = deep + (uHor * 0.035 + uSun * 0.045 * into) * (0.35 + 0.65 * uSunUp) * (0.7 + 2.0 * slope.x);
          vec3 col = mix(body, refl, clamp(F * 1.12, 0.0, 1.0));

          // glitter: many tiny mirrors of the sun
          float g = max(dot(normalize(R), uSunDir), 0.0);
          col += uSun * (pow(g, 420.0) * 26.0 + pow(g, 60.0) * 0.9) * uSunUp * (0.35 + F);
          col += uSun * pow(g, 14.0) * 0.18;

          col = applyAir(col, toFrag);
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    return { mat, rt, cam };
  }, []);

  useEffect(() => {
    const k = tier === "high" ? 0.6 : 0.4;
    rt.setSize(Math.max(Math.round(size.width * k), 128), Math.max(Math.round(size.height * k), 128));
  }, [size, tier, rt]);
  useEffect(
    () => () => {
      rt.dispose();
      mat.dispose();
    },
    [rt, mat]
  );

  const v = useMemo(
    () => ({ plane: new THREE.Plane(), clip: new THREE.Vector4(), q: new THREE.Vector4(), pos: new THREE.Vector3(), M: new THREE.Matrix4().makeScale(1, -1, 1), frames: 0, clear: new THREE.Color() }),
    []
  );

  useFrame(({ camera }) => {
    const m = mesh.current;
    if (!m) return;
    m.position.set(Math.round(camera.position.x / 20) * 20, y, Math.round(camera.position.z / 20) * 20);
    // set pieces mount over the first frames; tag them as mirrored
    if (v.frames % (v.frames < 240 ? 30 : 600) === 0)
      scene.traverse((o) => {
        if (!o.userData.noMirror) o.layers.enable(MIRROR);
      });
    v.frames++;
    camera.updateMatrixWorld();
    // mirror the camera about the lake; the extra x flip keeps the winding
    // right-handed (the lookup matrix below flips it back)
    v.M.makeScale(1, -1, 1);
    v.M.elements[13] = 2 * y;
    cam.matrixWorldInverse.copy(FLIP_X).multiply(camera.matrixWorldInverse).multiply(v.M);
    cam.matrixWorld.copy(cam.matrixWorldInverse).invert();
    cam.projectionMatrix.copy(camera.projectionMatrix);
    // near plane = the water surface, so nothing below it leaks in
    v.plane.set(UP, -(y - 0.02)).applyMatrix4(cam.matrixWorldInverse);
    v.clip.set(v.plane.normal.x, v.plane.normal.y, v.plane.normal.z, v.plane.constant);
    const P = cam.projectionMatrix;
    v.q.x = (Math.sign(v.clip.x) + P.elements[8]) / P.elements[0];
    v.q.y = (Math.sign(v.clip.y) + P.elements[9]) / P.elements[5];
    v.q.z = -1;
    v.q.w = (1 + P.elements[10]) / P.elements[14];
    v.clip.multiplyScalar(2 / v.clip.dot(v.q));
    P.elements[2] = v.clip.x;
    P.elements[6] = v.clip.y;
    P.elements[10] = v.clip.z + 1;
    P.elements[14] = v.clip.w;
    cam.projectionMatrixInverse.copy(P).invert();

    mat.uniforms.uMirrorM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(P).multiply(cam.matrixWorldInverse);

    const prev = gl.getRenderTarget();
    const auto = gl.shadowMap.autoUpdate;
    const alpha = gl.getClearAlpha();
    gl.getClearColor(v.clear);
    gl.shadowMap.autoUpdate = false;
    m.visible = false;
    cam.matrixWorldAutoUpdate = false;
    gl.setRenderTarget(rt);
    gl.setClearColor(0x000000, 0);
    gl.clear();
    gl.render(scene, cam);
    gl.setClearColor(v.clear, alpha);
    gl.setRenderTarget(prev);
    gl.shadowMap.autoUpdate = auto;
    m.visible = true;
  });

  return (
    <mesh ref={mesh} material={mat} rotation-x={-Math.PI / 2} renderOrder={-5} frustumCulled={false} userData={{ noMirror: true }}>
      <planeGeometry args={[2400, 2400]} />
    </mesh>
  );
}
