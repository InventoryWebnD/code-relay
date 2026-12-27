"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import MAP from "@/data/campus-map.json";
import { PLACE_KINDS, PLACES, type Place } from "@/data/campus";

const MAPJ = MAP as typeof MAP & { named: Record<string, string>; centre: Record<string, number[]> };
const toXY = ([lat, lng]: [number, number]) => [(lng - MAPJ.west) * MAPJ.kx, (MAPJ.north - lat) * MAPJ.ky] as const;
/** the middle of the building when we have its outline, else the listed position */
const spotOf = (p: Place) => MAPJ.centre[p.id] ?? toXY(p.at!);
const kindOf = (p: Place) => PLACE_KINDS.find((k) => k.id === p.kind)!;

interface View {
  x: number;
  y: number;
  /** metres shown across the width */
  w: number;
}
const HOME = { x0: 300, y0: 290, x1: 1930, y1: 1190 };
const MIN_W = 220;
const MAX_W = 3400;

/** The campus, drawn from open map data: pinch, drag, tap a pin. */
export default function CampusMap({ show, selected, onSelect, here }: { show: Place[]; selected: Place | null; onSelect: (p: Place | null) => void; here: [number, number] | null }) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 360, h: 460 });
  const [view, setView] = useState<View | null>(null);
  const ratio = size.h / size.w;

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width || 360, h: e.contentRect.height || 460 }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const clamp = useCallback(
    (v: View): View => {
      const w = Math.min(MAX_W, Math.max(MIN_W, v.w));
      const h = w * ratio;
      const lim = (p: number, len: number, full: number) => Math.min(Math.max(p, -len * 0.5), full - len * 0.5);
      return { w, x: lim(v.x, w, MAPJ.w), y: lim(v.y, h, MAPJ.h) };
    },
    [ratio],
  );
  const home = useMemo(() => {
    const w = Math.max(HOME.x1 - HOME.x0, (HOME.y1 - HOME.y0) / ratio);
    return { w, x: (HOME.x0 + HOME.x1 - w) / 2, y: (HOME.y0 + HOME.y1 - w * ratio) / 2 };
  }, [ratio]);
  const v = view ?? home;

  // glide to a chosen place
  const target = useMemo(() => (selected?.at ? spotOf(selected) : null), [selected]);
  const latest = useRef(v);
  useEffect(() => {
    latest.current = v;
  });
  useEffect(() => {
    if (!target) return;
    const [cx, cy] = target;
    const from = latest.current;
    const w = Math.min(from.w, 760);
    const to = clamp({ w, x: cx - w / 2, y: cy - (w * ratio) * 0.42 });
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = calm ? 1 : Math.min(1, (t - t0) / 420);
      const e = 1 - Math.pow(1 - k, 3);
      setView({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, w: from.w + (to.w - from.w) * e });
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, clamp, ratio]);

  /* drag + pinch */
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(0);
  const zoomAt = useCallback(
    (cx: number, cy: number, k: number) =>
      setView((old) => {
        const o = old ?? latest.current;
        const w = Math.min(MAX_W, Math.max(MIN_W, o.w * k));
        const s = o.w / size.w;
        return clamp({ w, x: o.x + cx * s - (cx * w) / size.w, y: o.y + cy * s - (cy * w) / size.w });
      }),
    [clamp, size.w],
  );
  const at = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };
  const down = (e: React.PointerEvent) => {
    if (!fingers.current.size) moved.current = 0;
    fingers.current.set(e.pointerId, at(e));
  };
  const move = (e: React.PointerEvent) => {
    const prev = fingers.current.get(e.pointerId);
    if (!prev) return;
    const p = at(e);
    moved.current += Math.hypot(p.x - prev.x, p.y - prev.y);
    // capture only once it's a drag, so taps still reach the pins
    if (moved.current > 6 && !box.current!.hasPointerCapture(e.pointerId)) box.current!.setPointerCapture(e.pointerId);
    const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1];
    if (other) {
      const a = Math.hypot(prev.x - other.x, prev.y - other.y);
      const b = Math.hypot(p.x - other.x, p.y - other.y);
      if (a > 8 && b > 8) zoomAt((p.x + other.x) / 2, (p.y + other.y) / 2, a / b);
    } else {
      setView((old) => {
        const o = old ?? latest.current;
        const s = o.w / size.w;
        return clamp({ ...o, x: o.x - (p.x - prev.x) * s, y: o.y - (p.y - prev.y) * s });
      });
    }
    fingers.current.set(e.pointerId, p);
  };
  const up = (e: React.PointerEvent) => fingers.current.delete(e.pointerId);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAt(e.clientX - r.left, e.clientY - r.top, Math.exp(e.deltaY * 0.0016));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, [zoomAt]);

  /* pins live in screen space, so they stay one size; labels give way to each other */
  const px = size.w / v.w;
  const pins = show
    .filter((p) => p.at)
    .map((p) => {
      const [x, y] = spotOf(p);
      return { p, x: (x - v.x) * px, y: (y - v.y) * px };
    })
    .sort((a, b) => Number(b.p === selected) - Number(a.p === selected));
  const boxes: number[][] = pins.map((q) => [q.x - 15, q.y - 34, q.x + 15, q.y]);
  const labelled = pins.map((q, i) => {
    const w = q.p.short.length * 7.4 + 14;
    for (const [lx, ly] of [[q.x + 16, q.y - 29], [q.x - 16 - w, q.y - 29], [q.x - w / 2, q.y + 3]]) {
      const b = [lx, ly, lx + w, ly + 22];
      const free = b[0] > 2 && b[2] < size.w - 2 && boxes.every((o, j) => j === i || b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3]);
      if (free || q.p === selected) {
        boxes.push(b);
        return { ...q, label: [lx, ly] };
      }
    }
    return { ...q, label: null };
  });
  const me = here && toXY(here);

  return (
    <div
      ref={box}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onClick={() => moved.current < 7 && onSelect(null)}
      className="relative h-full w-full cursor-grab touch-none select-none overflow-hidden bg-[#e9e0d0] active:cursor-grabbing"
    >
      <svg viewBox={`${v.x} ${v.y} ${v.w} ${v.w * ratio}`} className="absolute inset-0 h-full w-full" aria-label="Map of the IIT Bhubaneswar campus" role="img">
        <path d={MAPJ.campus} fill="#f8f2e6" stroke="#c9b892" strokeWidth={5} strokeDasharray="14 10" />
        <path d={MAPJ.green} fill="#cfe0bd" />
        <path d={MAPJ.pitch} fill="#b9d6a6" stroke="#fff" strokeWidth={2} />
        <path d={MAPJ.water} fill="#a9d3d6" />
        <path d={MAPJ.rail} fill="none" stroke="#a59478" strokeWidth={4} strokeDasharray="12 7" />
        <g fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d={MAPJ.roads.foot} stroke="#cdbd9d" strokeWidth={3} strokeDasharray="6 7" />
          <path d={MAPJ.roads.minor} stroke="#dccdb0" strokeWidth={11} />
          <path d={MAPJ.roads.main} stroke="#d2bf98" strokeWidth={19} />
          <path d={MAPJ.roads.minor} stroke="#fff" strokeWidth={7} />
          <path d={MAPJ.roads.main} stroke="#fff" strokeWidth={14} />
        </g>
        <path d={MAPJ.other} fill="#e2d6c0" stroke="#d0c1a4" strokeWidth={1} />
        {Object.entries(MAPJ.named).map(([id, d]) => {
          const p = PLACES.find((q) => q.id === id);
          const on = p && show.includes(p);
          return <path key={id} d={d} fill={on ? kindOf(p).color : "#d5c6ab"} fillOpacity={on ? 0.82 : 1} stroke={p && p === selected ? "#15060B" : "#fff"} strokeWidth={p && p === selected ? 4 : 1.5} />;
        })}
        {me && (
          <g>
            <circle cx={me[0]} cy={me[1]} r={16 / px} fill="#1f6feb" opacity={0.2} />
            <circle cx={me[0]} cy={me[1]} r={7 / px} fill="#1f6feb" stroke="#fff" strokeWidth={2.5 / px} />
          </g>
        )}
      </svg>

      {[...labelled].reverse().map(({ p, x, y, label }) => {
        if (x < -40 || y < -10 || x > size.w + 40 || y > size.h + 50) return null;
        const k = kindOf(p);
        const big = p === selected;
        return (
          <button
            key={p.id}
            type="button"
            aria-label={p.name}
            aria-pressed={big}
            onClick={(e) => {
              e.stopPropagation();
              if (moved.current < 7) onSelect(p);
            }}
            className="absolute left-0 top-0 h-0 w-0 cursor-pointer"
            style={{ transform: `translate(${x}px, ${y}px)`, zIndex: big ? 5 : 1 }}
          >
            {/* a comfortable tap target around the pin */}
            <span className="absolute -left-[22px] -top-[40px] h-[46px] w-[44px]" />
            <svg viewBox="0 0 30 36" className="absolute transition-transform" style={{ left: -15, top: -35, width: 30, height: 36, transform: big ? "scale(1.35)" : undefined, transformOrigin: "50% 100%" }} aria-hidden>
              <path d="M15 34.5C15 34.5 27 23.5 27 14A12 12 0 0 0 3 14C3 23.5 15 34.5 15 34.5Z" fill={k.color} stroke="#fff" strokeWidth={2.2} />
              <circle cx="15" cy="14" r="4.5" fill="#fff" />
            </svg>
            {label && (
              <span className="absolute whitespace-nowrap rounded-md bg-[var(--paper)]/92 px-1.5 text-[13px] font-bold leading-[22px] text-[var(--ink)]" style={{ left: label[0] - x, top: label[1] - y }}>
                {p.short}
              </span>
            )}
          </button>
        );
      })}

      <div className="absolute right-3 top-3 grid overflow-hidden rounded-2xl border-2 border-[var(--ink)] bg-[var(--paper)]" onClick={(e) => e.stopPropagation()}>
        {([["+", "Zoom in", 0.62], ["−", "Zoom out", 1.6]] as const).map(([s, l, k]) => (
          <button key={l} type="button" aria-label={l} onClick={() => zoomAt(size.w / 2, size.h / 2, k)} className="grid h-11 w-11 place-items-center text-[22px] font-bold first:border-b-2 first:border-[var(--ink)]">
            {s}
          </button>
        ))}
      </div>
      <p className="pointer-events-none absolute bottom-1.5 left-2.5 text-[11px] text-[var(--ink)]/65">Map data © OpenStreetMap contributors, Overture Maps</p>
    </div>
  );
}
