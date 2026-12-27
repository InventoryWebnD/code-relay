"use client";

import { useState } from "react";
import { Canvas } from "@react-three/fiber";
import { PerformanceMonitor, Preload } from "@react-three/drei";
import { Bloom, EffectComposer, N8AO, Noise, SMAA, ToneMapping, Vignette } from "@react-three/postprocessing";
import { BlendFunction, ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import Environment from "./Environment";
import SetPieces from "./SetPieces";
import Director from "./Director";
import type { Tier } from "./gfx";

// postprocessing reads gl.getContextAttributes().alpha, which is null once the
// WebGL context is lost (GPU reset, dev remount, too many contexts) — only mount
// the composer while the context is alive.
const contextAlive = (gl: THREE.WebGLRenderer) => {
  const ctx = gl.getContext();
  return !ctx.isContextLost() && ctx.getContextAttributes() !== null;
};

/** phones, tablets and modest laptops start on the light tier */
function initialTier(): Tier {
  const nav = navigator as Navigator & { deviceMemory?: number };
  const small = window.innerWidth < 820;
  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const weak = (nav.deviceMemory ?? 8) <= 4 || (nav.hardwareConcurrency ?? 8) <= 4;
  return small || coarse || weak ? "low" : "high";
}

const DPR: Record<Tier, [number, number]> = { high: [1, 1.75], low: [1, 1.5] };

export default function StoryCanvas({ active, onReady }: { active: boolean; onReady?: () => void }) {
  const [fx, setFx] = useState(false);
  const [glr, setGlr] = useState<THREE.WebGLRenderer | null>(null);
  const [tier, setTier] = useState<Tier>(initialTier);
  const [dpr, setDpr] = useState<[number, number] | number>(() => DPR[tier]);

  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      dpr={dpr}
      shadows={{ type: THREE.PCFShadowMap }}
      camera={{ position: [5, 2, 12], fov: 34, near: 0.2, far: 1600 }}
      gl={{ antialias: false, powerPreference: "high-performance", stencil: false }}
      style={{ touchAction: "pan-y" }}
      onCreated={({ gl }) => {
        setGlr(gl);
        gl.toneMapping = THREE.NoToneMapping;
        const canvas = gl.domElement;
        canvas.addEventListener("webglcontextlost", (e) => {
          e.preventDefault(); // allow the browser to restore the context
          setFx(false);
        });
        canvas.addEventListener("webglcontextrestored", () => setFx(contextAlive(gl)));
        setFx(contextAlive(gl));
        requestAnimationFrame(() => requestAnimationFrame(() => onReady?.()));
      }}
    >
      {/* drop to the light tier (then to 1x pixels) if the device can't hold the frame rate */}
      <PerformanceMonitor
        flipflops={3}
        onDecline={() => {
          setTier("low");
          setDpr(DPR.low);
        }}
        onFallback={() => {
          setTier("low");
          setDpr(1);
        }}
      />
      {/* keyed: instanced props hold per-instance colours that must be rebuilt with the tier */}
      <Environment key={`e-${tier}`} tier={tier} />
      <SetPieces key={`s-${tier}`} tier={tier} />
      <Director />
      {/* re-checked every render: the composer is rebuilt on tier changes, and the
          context can be lost between the lost-event and that rebuild */}
      {fx && glr && contextAlive(glr) && (
        <EffectComposer multisampling={tier === "high" ? 4 : 0}>
          {/* contact shading in creases and under feet: too costly for phones,
              where the soft sun shadow does the grounding on its own */}
          {/* (halfRes is left off on purpose: n8ao's half-size target breaks on this three.js) */}
          {tier === "high" ? <N8AO quality="performance" aoRadius={0.7} distanceFalloff={0.9} intensity={2.4} color="#1a0f1e" /> : <></>}
          <Bloom mipmapBlur luminanceThreshold={1.05} luminanceSmoothing={0.25} intensity={0.7} radius={0.72} />
          {tier === "low" ? <SMAA /> : <></>}
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          <Vignette offset={0.3} darkness={0.5} />
          {tier === "high" ? <Noise blendFunction={BlendFunction.OVERLAY} opacity={0.035} /> : <></>}
        </EffectComposer>
      )}
      {/* compile every shader up front so no chapter hitches the first time it appears */}
      <Preload all />
    </Canvas>
  );
}
