"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { Dashboard } from "@/lib/relay/types";

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

/** JSON request; throws an ApiError whose message can be shown as it is. */
export async function api<T = unknown>(path: string, method = "GET", body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { method, cache: "no-store", ...(body !== undefined ? { headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : {}) });
  } catch {
    throw new ApiError("No internet right now. Try again in a moment.", 0);
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(data?.error ?? "Something went wrong. Please try again.", res.status);
  return data as T;
}

export const CACHE_KEY = "cr5-dash";

export type State =
  | { kind: "loading" }
  | { kind: "ready"; data: Dashboard; offline: boolean }
  | { kind: "signed-out" }
  | { kind: "not-finalist"; crew: boolean; name: string | null }
  | { kind: "error"; message: string };

interface Store {
  data: Dashboard;
  offline: boolean;
  preview: boolean;
  /** the server's clock */
  now: () => number;
  refresh: () => Promise<void>;
  /** optimistic local change (also how the preview "saves") */
  patch: (fn: (d: Dashboard) => Dashboard) => void;
  toast: (text: string, tone?: "good" | "bad") => void;
  go: (view: string) => void;
}
export const DashContext = createContext<Store | null>(null);
export function useDash() {
  const s = useContext(DashContext);
  if (!s) throw new Error("useDash outside the dashboard");
  return s;
}

/** Loads the dashboard, keeps a copy on the phone, and refreshes while it's on screen. */
export function useDashboard(sample?: () => Dashboard) {
  const [state, setState] = useState<State>({ kind: "loading" });
  // the server's clock, as an offset from this phone's
  const [clock] = useState(() => {
    let skew = 0;
    return { now: () => Date.now() + skew, set: (v: number) => void (skew = v) };
  });

  const refresh = useCallback(async () => {
    if (sample) return;
    try {
      const sent = Date.now();
      const d = await api<Dashboard | { finalist: false; crew: boolean; name: string | null }>("/api/me");
      if (!d.finalist) return setState({ kind: "not-finalist", crew: d.crew, name: d.name });
      const skew = d.now - (sent + Date.now()) / 2;
      clock.set(skew);
      setState({ kind: "ready", data: d, offline: false });
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify({ d, skew }));
      } catch {
        /* storage full or blocked: only offline use is lost */
      }
    } catch (e) {
      const err = e as ApiError;
      if (err.status === 401) {
        localStorage.removeItem(CACHE_KEY);
        return setState({ kind: "signed-out" });
      }
      setState((s) => (s.kind === "ready" ? { ...s, offline: err.status === 0 } : { kind: "error", message: err.message }));
    }
  }, [sample, clock]);

  useEffect(() => {
    // The saved copy goes up first: the pass must open instantly at a gate.
    const start = () => {
      if (sample) return setState({ kind: "ready", data: sample(), offline: false });
      try {
        const saved = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null") as { d: Dashboard; skew: number } | null;
        if (saved?.d?.finalist) {
          clock.set(saved.skew);
          setState({ kind: "ready", data: saved.d, offline: false });
        }
      } catch {
        localStorage.removeItem(CACHE_KEY);
      }
      void refresh();
    };
    start();
    if (sample) return;
    const tick = window.setInterval(() => {
      if (!document.hidden) void refresh();
    }, 30_000);
    const wake = () => {
      if (!document.hidden) void refresh();
    };
    document.addEventListener("visibilitychange", wake);
    window.addEventListener("online", wake);
    return () => {
      window.clearInterval(tick);
      document.removeEventListener("visibilitychange", wake);
      window.removeEventListener("online", wake);
    };
  }, [refresh, sample, clock]);

  const patch = useCallback((fn: (d: Dashboard) => Dashboard) => setState((s) => (s.kind === "ready" ? { ...s, data: fn(s.data) } : s)), []);
  return { state, refresh, patch, now: clock.now };
}

/** Re-renders every `ms` with the server's time. */
export function useNow(ms = 1000) {
  const { now } = useDash();
  const [t, setT] = useState(now);
  useEffect(() => {
    const id = window.setInterval(() => setT(now()), ms);
    return () => window.clearInterval(id);
  }, [ms, now]);
  return t;
}

const IST = "Asia/Kolkata";
export const fmtTime = (t: number) => new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit", timeZone: IST }).format(t);
export const fmtDay = (t: number) => new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", timeZone: IST }).format(t);
export const dayKey = (t: number) => new Intl.DateTimeFormat("en-CA", { timeZone: IST }).format(t);
export function ago(t: number, now: number) {
  const m = Math.floor((now - t) / 60_000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  if (m < 24 * 60) return `${Math.floor(m / 60)} h ago`;
  return fmtDay(t);
}
