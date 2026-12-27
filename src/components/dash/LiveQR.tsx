"use client";

import { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import { liveCode, STEP_MS, stepAt } from "@/lib/relay/live-code";
import { useDash } from "./store";

/** QR modules as one SVG path: crisp at any size, one DOM node. */
export function QrPath({ text }: { text: string }) {
  const { size, d } = useMemo(() => {
    const m = QRCode.create(text, { errorCorrectionLevel: "M" }).modules;
    let path = "";
    for (let y = 0; y < m.size; y++) {
      for (let x = 0; x < m.size; x++) {
        if (!m.get(y, x)) continue;
        let run = 1;
        while (x + run < m.size && m.get(y, x + run)) run++;
        path += `M${x} ${y}h${run}v1h-${run}z`;
        x += run - 1;
      }
    }
    return { size: m.size, d: path };
  }, [text]);
  return (
    <svg viewBox={`-2 -2 ${size + 4} ${size + 4}`} className="block h-full w-full" shapeRendering="crispEdges" role="img" aria-label="Your live pass QR code">
      <rect x={-2} y={-2} width={size + 4} height={size + 4} fill="#fff" />
      <path d={d} fill="#15060B" />
    </svg>
  );
}

/**
 * The live code. A runner laps the track around it every five seconds; when
 * they cross the line the baton passes and a new code takes over.
 */
export default function LiveQR() {
  const { data, now } = useDash();
  const { code, secret } = data.pass;
  const [text, setText] = useState<string | null>(null);
  const [left, setLeft] = useState(5);
  const [lap, setLap] = useState({ key: 0, delay: 0 });

  useEffect(() => {
    let live = true;
    let timer = 0;
    const run = async () => {
      const t = now();
      const step = stepAt(t);
      const next = await liveCode(code, secret, step);
      if (!live) return;
      setText(next);
      setLap({ key: step, delay: t - step * STEP_MS });
      timer = window.setTimeout(run, Math.max(60, STEP_MS - (now() % STEP_MS) + 15));
    };
    void run();
    const wake = () => {
      if (document.hidden) return;
      window.clearTimeout(timer);
      void run();
    };
    const tick = window.setInterval(() => setLeft(Math.max(1, Math.ceil((STEP_MS - (now() % STEP_MS)) / 1000))), 250);
    document.addEventListener("visibilitychange", wake);
    return () => {
      live = false;
      window.clearTimeout(timer);
      window.clearInterval(tick);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [code, secret, now]);

  // keep the screen awake while the pass is showing
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const hold = async () => {
      try {
        if (!document.hidden) lock = await navigator.wakeLock?.request("screen");
      } catch {
        /* low battery or unsupported */
      }
    };
    void hold();
    document.addEventListener("visibilitychange", hold);
    return () => {
      document.removeEventListener("visibilitychange", hold);
      void lock?.release().catch(() => {});
    };
  }, []);

  return (
    <div>
      <div className="relative mx-auto aspect-square w-full max-w-[290px]">
        <svg viewBox="0 0 200 200" className="absolute inset-0 h-full w-full" aria-hidden>
          <rect x="7" y="7" width="186" height="186" rx="34" fill="none" stroke="rgba(246,240,232,.16)" strokeWidth="13" />
          <rect x="7" y="7" width="186" height="186" rx="34" fill="none" stroke="rgba(246,240,232,.35)" strokeWidth="1" strokeDasharray="5 5" />
          <g key={lap.key} style={{ ["--lap-delay" as string]: `-${lap.delay}ms` }}>
            <rect pathLength={1} x="7" y="7" width="186" height="186" rx="34" fill="none" stroke="var(--sun)" strokeWidth="5" strokeLinecap="round" className="lap-trail" />
            <rect pathLength={1} x="7" y="7" width="186" height="186" rx="34" fill="none" stroke="#fff" strokeWidth="13" strokeLinecap="round" className="lap-runner" />
          </g>
        </svg>
        <div className="absolute inset-[9%] overflow-hidden rounded-[18px] bg-white">{text ? <QrPath text={text} /> : <div className="h-full w-full animate-pulse bg-[var(--cream)]" />}</div>
      </div>
      <p className="mt-3 text-center text-[14px] font-semibold text-[var(--cream)]/80">
        Live pass · next baton in <span className="inline-block w-[2.6ch] whitespace-nowrap tabular-nums text-[var(--sun)]">{left} s</span>
      </p>
    </div>
  );
}
