import MAP from "@/data/campus-map.json";
import PATHS from "@/data/campus-paths.json";

/** metres east and south of the map's north-west corner */
export type XY = readonly [x: number, y: number];
export type LatLng = [lat: number, lng: number];
export interface CrewPath {
  id: string;
  name: string;
  pts: LatLng[];
}
export interface Step {
  /** what to do at `at`, then how far to walk before the next one */
  text: string;
  turn: "start" | "left" | "right" | "slight-left" | "slight-right" | "path" | "end";
  metres: number;
  at: XY;
}
export interface Route {
  pts: XY[];
  /** straight bits between a building and the nearest road */
  lead: [XY, XY];
  tail: [XY, XY];
  metres: number;
  minutes: number;
  steps: Step[];
}

export const toXY = ([lat, lng]: LatLng): XY => [(lng - MAP.west) * MAP.kx, (MAP.north - lat) * MAP.ky];
export const toLatLng = ([x, y]: XY): LatLng => [+(MAP.north - y / MAP.ky).toFixed(6), +(MAP.west + x / MAP.kx).toFixed(6)];
export const onCampus = (p: XY) => p[0] > 100 && p[1] > 0 && p[0] < 2200 && p[1] < 1400;

/** big buildings people can see, for "turn left near…" */
const LANDMARKS: [string, string][] = [
  ["rushikulya", "RHR"], ["brahmaputra", "BHR"], ["ganga", "GHR"], ["sac", "SAC"], ["dominos", "Domino's"], ["main", "the Main Building"], ["udayagiri", "UHL"],
  ["mahanadi", "Mahanadi hostel"], ["subarnarekha", "Subarnarekha hostel"], ["guest-house", "the Guest House"], ["auditorium", "the Auditorium"], ["community", "the Community Centre"],
  ["shopping", "the Shopping Centre"], ["lalitgiri", "Lalitgiri Lecture Hall"], ["pushpagiri", "Pushpagiri Lecture Hall"],
];
const CENTRE = MAP.centre as Record<string, number[]>;

const dist = (a: XY, b: XY) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const near = (p: XY, max: number, not: string[] = []) => {
  let best: string | null = null;
  for (const [id, label] of LANDMARKS) {
    if (!CENTRE[id] || not.includes(id)) continue;
    const d = dist(p, CENTRE[id] as unknown as XY);
    if (d < max) [max, best] = [d, label];
  }
  return best;
};

interface Seg {
  a: number;
  b: number;
  name: string | null;
}

/** Every mapped road and footpath on campus, plus paths the crew has drawn. */
class Net {
  nodes: XY[] = (PATHS.nodes as number[][]).map((n) => [n[0], n[1]]);
  segs: Seg[] = [];

  constructor(extra: CrewPath[]) {
    for (const [a, b, , ...mid] of PATHS.edges as number[][]) {
      let from = a;
      for (let i = 0; i < mid.length; i += 2) {
        this.nodes.push([mid[i], mid[i + 1]]);
        this.segs.push({ a: from, b: this.nodes.length - 1, name: null });
        from = this.nodes.length - 1;
      }
      this.segs.push({ a: from, b, name: null });
    }
    for (const path of extra) {
      const ids = path.pts.map(toXY).map((p, i, all) => {
        const s = this.look(p);
        // the ends always join the nearest road; the middle only where it crosses one
        if (i === 0 || i === all.length - 1 || s.d < 8) return this.join(s);
        this.nodes.push(p);
        return this.nodes.length - 1;
      });
      for (let i = 1; i < ids.length; i++) if (ids[i] !== ids[i - 1]) this.segs.push({ a: ids[i - 1], b: ids[i], name: path.name });
    }
  }

  /** nearest point on any road */
  look(p: XY) {
    let best = { k: 0, d: Infinity, at: p, t: 0 };
    this.segs.forEach(({ a, b }, k) => {
      const [A, B] = [this.nodes[a], this.nodes[b]];
      const [dx, dy] = [B[0] - A[0], B[1] - A[1]];
      const t = Math.max(0, Math.min(1, ((p[0] - A[0]) * dx + (p[1] - A[1]) * dy) / (dx * dx + dy * dy || 1)));
      const at: XY = [A[0] + dx * t, A[1] + dy * t];
      const d = dist(p, at);
      if (d < best.d) best = { k, d, at, t };
    });
    return best;
  }

  /** a node at that point, splitting the road there if needed */
  join({ k, at }: { k: number; at: XY }) {
    const seg = this.segs[k];
    if (dist(at, this.nodes[seg.a]) < 0.5) return seg.a;
    if (dist(at, this.nodes[seg.b]) < 0.5) return seg.b;
    this.nodes.push(at);
    const id = this.nodes.length - 1;
    this.segs[k] = { ...seg, b: id };
    this.segs.push({ ...seg, a: id });
    return id;
  }
}

function shortest(net: Net, from: number, to: number) {
  const next = new Map<number, { to: number; len: number; name: string | null }[]>();
  const link = (a: number, b: number, name: string | null) => {
    if (!next.has(a)) next.set(a, []);
    next.get(a)!.push({ to: b, len: dist(net.nodes[a], net.nodes[b]), name });
  };
  for (const { a, b, name } of net.segs) {
    link(a, b, name);
    link(b, a, name);
  }
  const best = new Map([[from, 0]]);
  const came = new Map<number, { id: number; name: string | null }>();
  const open = new Set([from]);
  while (open.size) {
    let u = -1;
    for (const n of open) if (u < 0 || best.get(n)! < best.get(u)!) u = n;
    open.delete(u);
    if (u === to) break;
    for (const e of next.get(u) ?? []) {
      const d = best.get(u)! + e.len;
      if (d < (best.get(e.to) ?? Infinity)) {
        best.set(e.to, d);
        came.set(e.to, { id: u, name: e.name });
        open.add(e.to);
      }
    }
  }
  if (!best.has(to)) return null;
  const ids = [to];
  const names: (string | null)[] = [];
  while (ids[0] !== from) {
    const c = came.get(ids[0])!;
    ids.unshift(c.id);
    names.unshift(c.name);
  }
  return { ids, names, forks: ids.map((i) => (next.get(i)?.length ?? 0) > 2) };
}

const COMPASS = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
const heading = (a: XY, b: XY) => Math.atan2(b[0] - a[0], a[1] - b[1]); // 0 = north, clockwise
const wrap = (r: number) => Math.atan2(Math.sin(r), Math.cos(r));

/** Shortest walk along mapped roads and paths, with turn-by-turn steps. */
export function findRoute(from: XY, to: XY, opts: { extra?: CrewPath[]; toName: string; fromName?: string | null; skip?: string[] }): Route | null {
  const net = new Net(opts.extra ?? []);
  const a = net.join(net.look(from));
  const b = net.join(net.look(to));
  const found = shortest(net, a, b);
  if (!found) return null;
  const pts = found.ids.map((i) => net.nodes[i]);
  const along = [0];
  for (let i = 1; i < pts.length; i++) along.push(along[i - 1] + dist(pts[i - 1], pts[i]));
  const total = along[along.length - 1];
  /** the point `m` metres into the walk */
  const pointAt = (m: number): XY => {
    m = Math.max(0, Math.min(total, m));
    let i = along.findIndex((d) => d >= m);
    if (i <= 0) i = Math.min(1, pts.length - 1);
    if (!i) return pts[0];
    const k = (m - along[i - 1]) / (along[i] - along[i - 1] || 1);
    return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k];
  };

  // where the walk really changes direction: at a fork, or round a sharp corner
  const marks: { m: number; angle: number; path: string | null }[] = [];
  for (let i = 1; i < pts.length - 1; i++) {
    const m = along[i];
    const angle = wrap(heading(pts[i], pointAt(m + 14)) - heading(pointAt(m - 14), pts[i]));
    const path = found.names[i] && found.names[i] !== found.names[i - 1] ? found.names[i] : null;
    const deg = Math.abs(angle) * 57.3;
    if (!path && !(found.forks[i] ? deg > 32 : deg > 62)) continue;
    const last = marks[marks.length - 1];
    // a bend drawn with many points, or a roundabout, is one instruction
    if (last && m - last.m < 26 && !path) {
      last.angle = wrap(heading(pointAt(m), pointAt(m + 16)) - heading(pointAt(last.m - 16), pointAt(last.m)));
      continue;
    }
    marks.push({ m, angle, path });
  }

  const skip = opts.skip ?? [];
  const steps: Step[] = [];
  const first = COMPASS[Math.round(((heading(pts[0], pointAt(25)) * 57.3 + 360) % 360) / 45) % 8];
  if (total > 1) steps.push({ text: `${opts.fromName ? `From ${opts.fromName}, head` : "Head"} ${first}`, turn: "start", metres: 0, at: pts[0] });
  for (const { m, angle, path } of marks) {
    const deg = angle * 57.3;
    if (!path && Math.abs(deg) < 25) continue;
    const side = deg < 0 ? "left" : "right";
    const at = pointAt(m);
    const seenAt = near(at, 95, m > total - 70 ? skip : []);
    const by = seenAt && steps[steps.length - 1]?.text.endsWith(seenAt) ? null : seenAt;
    const text = path ? `Take ${path}` : `${Math.abs(deg) > 150 ? `Turn ${side} twice` : Math.abs(deg) < 48 ? `Keep ${side}` : `Turn ${side}`}${by ? ` near ${by}` : ""}`;
    steps.push({ text, turn: path ? "path" : Math.abs(deg) < 48 ? `slight-${side}` : side, metres: m, at });
  }
  // `metres` held the start of each step until here; turn it into its length
  steps.forEach((s, i) => (s.metres = (steps[i + 1]?.metres ?? total) - s.metres));
  steps.forEach((s, i) => {
    const start = steps.slice(0, i).reduce((n, x) => n + x.metres, 0);
    if (s.metres < 170) return;
    const seen = new Set<string>();
    for (let m = start + 60; m < start + s.metres - 60; m += 20) {
      const n = near(pointAt(m), 85, skip);
      if (n && !s.text.includes(n) && !steps[i + 1]?.text.includes(n)) seen.add(n);
    }
    if (seen.size) s.text += `, past ${[...seen].slice(0, 2).join(" and ")}`;
  });
  const end = pts[pts.length - 1];
  const off = dist(end, to);
  const turnTo = wrap(heading(end, to) - heading(pointAt(total - 15), end)) * 57.3;
  const where = off < 8 ? "is here" : Math.abs(turnTo) < 35 ? "is straight ahead" : `is on your ${turnTo < 0 ? "left" : "right"}`;
  steps.push({ text: `${opts.toName} ${where}`, turn: "end", metres: 0, at: end });

  const metres = total + dist(from, pts[0]) + off;
  return { pts, lead: [from, pts[0]], tail: [end, to], metres, minutes: Math.max(1, Math.round(metres / 75)), steps };
}

/** how far a drawn path's end is from the nearest road */
export const gapToRoad = (p: XY) => new Net([]).look(p).d;
export const metresText = (m: number) => (m < 950 ? `${Math.max(5, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1)} km`);
