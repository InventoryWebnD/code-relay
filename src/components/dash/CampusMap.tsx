"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import MAP from "@/data/campus-map.json";
import { PLACE_KINDS, type Place } from "@/data/campus";
import { toXY, type CrewPath, type Route, type XY } from "@/lib/campus/route";

const MAPJ = MAP as typeof MAP & { named: Record<string, string>; centre: Record<string, number[]> };
/** the middle of the building when we have its outline, unless the crew moved the pin */
export const spotOf = (p: Place): XY => (!p.moved && (MAPJ.centre[p.id] as unknown as XY)) || toXY(p.at!);
const kindOf = (p: Place) => PLACE_KINDS.find((k) => k.id === p.kind)!;

export type Box = [x0: number, y0: number, x1: number, y1: number];
export const boxOf = (pts: XY[], room = 60): Box => [Math.min(...pts.map((p) => p[0])) - room, Math.min(...pts.map((p) => p[1])) - room, Math.max(...pts.map((p) => p[0])) + room, Math.max(...pts.map((p) => p[1])) + room];
interface View {
  x: number;
  y: number;
  /** metres shown across the width */
  w: number;
}
const HOME: Box = [300, 330, 1960, 1170];
const MIN_W = 200;
const MAX_W = 3600;
const line = (pts: XY[]) => `M${pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("L")}`;

interface Props {
  show: Place[];
  selected?: Place | null;
  onSelect?: (p: Place | null) => void;
  /** editing: a tap on bare ground gives its position */
  onTap?: (p: XY) => void;
  me?: XY | null;
  route?: Route | null;
  /** what must be in view; the map glides there whenever this changes */
  frame?: Box | null;
  /** pixels covered by panels on top of the map */
  pad?: { top: number; bottom: number; left: number; right: number };
  paths?: CrewPath[];
  draft?: XY[];
  buttons?: string;
}

/** The campus at dusk, drawn from open map data: pinch, drag, tap a pin. */
export default function CampusMap({ show, selected = null, onSelect, onTap, me, route, frame, pad, paths = [], draft, buttons = "right-3 top-3" }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 360, h: 640 });
  const [view, setView] = useState<View | null>(null);
  const ratio = size.h / size.w;
  const { top = 0, bottom = 0, left = 0, right = 0 } = pad ?? {};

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
      const lim = (p: number, len: number, full: number) => Math.min(Math.max(p, -len * 0.6), full - len * 0.4);
      return { w, x: lim(v.x, w, MAPJ.w), y: lim(v.y, h, MAPJ.h) };
    },
    [ratio],
  );
  /** the view that shows a box in the part of the map no panel covers */
  const fit = useCallback(
    ([x0, y0, x1, y1]: Box): View => {
      const freeW = Math.max(80, size.w - left - right);
      const freeH = Math.max(80, size.h - top - bottom);
      const scale = Math.min(freeW / (x1 - x0), freeH / (y1 - y0));
      const w = Math.min(MAX_W, Math.max(MIN_W, size.w / scale));
      const m = w / size.w;
      return { w, x: (x0 + x1) / 2 - (left + freeW / 2) * m, y: (y0 + y1) / 2 - (top + freeH / 2) * m };
    },
    [size, top, bottom, left, right],
  );
  const v = view ?? fit(HOME);

  const latest = useRef(v);
  useEffect(() => {
    latest.current = v;
  });
  const goal = frame ? frame.map(Math.round).join() : "";
  useEffect(() => {
    if (!goal) return;
    const from = latest.current;
    const to = fit(goal.split(",").map(Number) as Box);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const k = calm ? 1 : Math.min(1, Math.max(0, (t - t0) / 520));
      const e = 1 - Math.pow(1 - k, 3);
      setView({ x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, w: from.w + (to.w - from.w) * e });
      if (k < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [goal, fit]);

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
  const at = (e: React.PointerEvent | React.MouseEvent) => {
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
  const tap = (e: React.MouseEvent) => {
    if (moved.current >= 7) return;
    const p = at(e);
    if (onTap) onTap([v.x + (p.x * v.w) / size.w, v.y + (p.y * v.w) / size.w]);
    else onSelect?.(null);
  };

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

  /* the drawing itself only changes with the places shown, not with every drag */
  const ground = useMemo(
    () => (
      <>
        <path d={MAPJ.campus} fill="#24110f" stroke="#5a3a30" strokeWidth={4} strokeDasharray="14 10" />
        <path d={MAPJ.green} fill="#24443a" />
        <path d={MAPJ.pitch} fill="#2c5748" stroke="#4d7f6c" strokeWidth={2} />
        <path d={MAPJ.water} fill="#1f5560" />
        <path d={MAPJ.rail} fill="none" stroke="#4a332c" strokeWidth={4} strokeDasharray="12 7" />
        <g fill="none" strokeLinecap="round" strokeLinejoin="round" stroke="#65493f">
          <path d={MAPJ.roads.foot} strokeWidth={3} strokeDasharray="6 7" />
          <path d={MAPJ.roads.minor} strokeWidth={9} />
          <path d={MAPJ.roads.main} stroke="#8b6b58" strokeWidth={16} />
        </g>
        <path d={MAPJ.other} fill="#38201f" />
      </>
    ),
    [],
  );

  /* pins live in screen space, so they stay one size; labels give way to each other */
  const px = size.w / v.w;
  const pins = show
    .filter((p) => p.at)
    .map((p) => {
      const [x, y] = spotOf(p);
      return { p, x: (x - v.x) * px, y: (y - v.y) * px };
    })
    // who gets a label first when space is short
    .sort((a, b) => Number(b.p.id === selected?.id) - Number(a.p.id === selected?.id) || Number(a.p.kind === "food") - Number(b.p.kind === "food"));
  const boxes: number[][] = pins.map((q) => [q.x - 15, q.y - 34, q.x + 15, q.y]);
  // the zoom buttons take up room too
  if (bottom) boxes.push([size.w - 64, size.h - bottom - 100, size.w - 12, size.h - bottom]);
  const labelled = pins.map((q, i) => {
    const w = q.p.short.length * 8 + 6;
    for (const [lx, ly] of [[q.x + 17, q.y - 30], [q.x - 17 - w, q.y - 30], [q.x - w / 2, q.y + 2], [q.x - w / 2, q.y - 58]]) {
      const b = [lx, ly, lx + w, ly + 22];
      const free = b[0] > 2 && b[2] < size.w - 2 && boxes.every((o, j) => j === i || b[2] < o[0] || b[0] > o[2] || b[3] < o[1] || b[1] > o[3]);
      if (free || q.p.id === selected?.id) {
        boxes.push(b);
        return { ...q, label: [lx, ly] };
      }
    }
    return { ...q, label: null };
  });

  return (
    <div ref={box} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onClick={tap} className={`relative h-full w-full touch-none select-none overflow-hidden bg-[#14080b] ${onTap ? "cursor-crosshair" : "cursor-grab active:cursor-grabbing"}`}>
      <svg viewBox={`${v.x} ${v.y} ${v.w} ${v.w * ratio}`} className="absolute inset-0 h-full w-full" aria-label="Map of the IIT Bhubaneswar campus" role="img">
        {ground}
        {Object.entries(MAPJ.named).map(([id, d]) => {
          const p = show.find((q) => q.id === id);
          return <path key={id} d={d} fill={p ? kindOf(p).color : "#4a2a28"} fillOpacity={p ? 0.9 : 1} />;
        })}
        {paths.map((p) => (
          <path key={p.id} d={line(p.pts.map(toXY))} fill="none" stroke="#5fd0c5" strokeWidth={4 / px} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${9 / px} ${8 / px}`} />
        ))}
        {route && (
          <g fill="none" strokeLinecap="round" strokeLinejoin="round">
            <path d={line(route.lead) + line(route.tail)} stroke="#f5b000" strokeWidth={4 / px} strokeDasharray={`0.1 ${8 / px}`} />
            <path d={line(route.pts)} stroke="#14080b" strokeWidth={13 / px} />
            <path d={line(route.pts)} stroke="#f5b000" strokeWidth={8 / px} />
            {/* chalk dashes that walk the way you should */}
            <path d={line(route.pts)} stroke="#14080b" strokeWidth={2.4} vectorEffect="non-scaling-stroke" strokeDasharray="7 19" className="route-walk" opacity={0.75} />
            <circle cx={route.lead[0][0]} cy={route.lead[0][1]} r={8 / px} fill="#fbf1e6" stroke="#14080b" strokeWidth={4 / px} />
          </g>
        )}
        {draft && draft.length > 0 && (
          <g fill="none" stroke="#f5b000" strokeWidth={5 / px} strokeLinecap="round" strokeLinejoin="round">
            <path d={line(draft)} />
            {draft.map((p, i) => (
              <circle key={i} cx={p[0]} cy={p[1]} r={7 / px} fill="#fbf1e6" strokeWidth={3 / px} />
            ))}
          </g>
        )}
        {me && (
          <g>
            <circle cx={me[0]} cy={me[1]} r={20 / px} fill="#63a4ff" opacity={0.28} />
            <circle cx={me[0]} cy={me[1]} r={8 / px} fill="#3b86ff" stroke="#fff" strokeWidth={3 / px} />
          </g>
        )}
      </svg>

      {[...labelled].reverse().map(({ p, x, y, label }) => {
        if (x < -40 || y < -10 || x > size.w + 40 || y > size.h + 50) return null;
        const k = kindOf(p);
        const big = p.id === selected?.id;
        return (
          <button
            key={p.id}
            type="button"
            aria-label={p.name}
            aria-pressed={big}
            tabIndex={onTap ? -1 : 0}
            onClick={(e) => {
              if (onTap) return;
              e.stopPropagation();
              if (moved.current < 7) onSelect?.(p);
            }}
            className={`absolute left-0 top-0 h-0 w-0 ${onTap ? "pointer-events-none" : "cursor-pointer"}`}
            style={{ transform: `translate(${x}px, ${y}px)`, zIndex: big ? 5 : 1 }}
          >
            {/* a comfortable tap target around the pin */}
            <span className="absolute -left-[22px] -top-[40px] h-[46px] w-[44px]" />
            <svg viewBox="0 0 30 36" className="absolute transition-transform" style={{ left: -15, top: -35, width: 30, height: 36, transform: big ? "scale(1.35)" : undefined, transformOrigin: "50% 100%" }} aria-hidden>
              <path d="M15 34.5C15 34.5 27 23.5 27 14A12 12 0 0 0 3 14C3 23.5 15 34.5 15 34.5Z" fill={k.color} stroke="#14080b" strokeWidth={2.2} />
              <circle cx="15" cy="14" r="4.5" fill="#14080b" />
            </svg>
            {label && (
              <span className="absolute whitespace-nowrap text-[14px] font-bold leading-[22px] text-[#fff8ef] [text-shadow:0_0_4px_#14080b,0_0_4px_#14080b,0_0_3px_#14080b,0_1px_2px_#14080b]" style={{ left: label[0] - x, top: label[1] - y }}>
                {p.short}
              </span>
            )}
          </button>
        );
      })}

      <div className={`absolute grid overflow-hidden rounded-xl bg-[#3f1b1c] ${buttons}`} style={bottom ? { bottom: bottom + 8 } : undefined} onClick={(e) => e.stopPropagation()}>
        {([["+", "Zoom in", 0.62], ["−", "Zoom out", 1.6]] as const).map(([s, l, k]) => (
          <button key={l} type="button" aria-label={l} onClick={() => zoomAt(left + (size.w - left) / 2, top + (size.h - top - bottom) / 2, k)} className="grid h-11 w-11 place-items-center text-[22px] font-bold first:border-b first:border-[var(--line)]">
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}
