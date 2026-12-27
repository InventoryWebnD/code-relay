"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { Icon } from "@/components/dash/icons";
import { api, ApiError, ago } from "@/components/dash/store";
import { Btn, Card, Empty } from "@/components/dash/ui";
import { GATES } from "@/data/finale";
import { CrewContext, useCrew } from "./context";
import GateDesk from "./GateDesk";
import { DoubtDesk, InfoDesk, NoticeDesk, PeopleDesk, ScheduleDesk } from "./Desks";

interface Overview {
  role: string;
  name: string | null;
  counts: { teams: number; people: number; checkedIn: number; onCampus: number; inVenue: number; openDoubts: number; submitted: number };
  recent: { id: string; name: string | null; code: string; gate: string; direction: "IN" | "OUT"; method: string; at: number }[];
}

const TABS = [
  { id: "gate", label: "Gate", icon: "scan", admin: false },
  { id: "live", label: "Live", icon: "team", admin: false },
  { id: "doubts", label: "Doubts", icon: "ask", admin: false },
  { id: "notices", label: "Notices", icon: "bell", admin: true },
  { id: "schedule", label: "Itinerary", icon: "schedule", admin: true },
  { id: "people", label: "Teams", icon: "pass", admin: true },
  { id: "info", label: "Set-up", icon: "settings", admin: true },
] as const;

/** on phones the tab row scrolls: keep the open one visible */
const intoView = (el: HTMLAnchorElement | null) => {
  if (el?.parentElement) el.parentElement.scrollLeft = el.offsetLeft - 60;
};

export default function Crew() {
  const router = useRouter();
  const [data, setData] = useState<Overview | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [tab, setTab] = useState("gate");
  const [toast, setToast] = useState<{ text: string; bad: boolean } | null>(null);

  const refresh = useCallback(async () => {
    try {
      setData(await api<Overview>("/api/crew/overview"));
      setError(null);
    } catch (e) {
      const err = e as ApiError;
      if (err.status === 401) router.replace("/login");
      setError(err);
    }
  }, [router]);
  useEffect(() => {
    const read = () => setTab(location.hash.slice(1) || "gate");
    read();
    const first = window.setTimeout(refresh, 0);
    const id = window.setInterval(() => !document.hidden && void refresh(), 15_000);
    window.addEventListener("hashchange", read);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
      window.removeEventListener("hashchange", read);
    };
  }, [refresh]);
  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(id);
  }, [toast]);

  const say = useCallback((text: string, bad = false) => setToast({ text, bad }), []);
  if (!data) {
    return (
      <main className="grid min-h-dvh place-items-center px-6 text-center">
        {error && error.status !== 401 ? (
          <div className="max-w-[380px]">
            <h1 className="font-display text-[26px] !normal-case !leading-tight">{error.status === 403 ? "Crew only" : "The desk didn't load"}</h1>
            <p className="mt-3 text-[16px] text-[var(--ink)]/75">{error.status === 403 ? "This account isn't on the crew. Ask an organiser to add you." : error.message}</p>
            <Btn className="mt-6 w-full" onClick={error.status === 403 ? () => signOut({ redirectTo: "/login" }) : refresh}>
              {error.status === 403 ? "Sign in with another account" : "Try again"}
            </Btn>
          </div>
        ) : (
          <p className="text-[16px] font-bold">Opening the crew desk…</p>
        )}
      </main>
    );
  }

  const admin = data.role === "ADMIN";
  const tabs = TABS.filter((t) => admin || !t.admin);
  const current = tabs.find((t) => t.id === tab)?.id ?? "gate";

  return (
    <CrewContext.Provider value={{ admin, say, refresh }}>
      <div className="mx-auto max-w-[1080px] px-4 pb-16 pt-[calc(14px+env(safe-area-inset-top))] sm:px-6">
        <header className="no-print mb-4 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/cr-logo-128.png" alt="" className="h-10 w-10 rounded-full bg-[var(--paper)] p-1 ring-2 ring-[var(--ink)]" />
          <p className="min-w-0 flex-1 leading-tight">
            <span className="block text-[17px] font-bold">Crew desk</span>
            <span className="block truncate text-[14px] text-[var(--ink)]/65">{data.name} · {admin ? "Organiser" : "Volunteer"}</span>
          </p>
          <button type="button" onClick={() => signOut({ redirectTo: "/login" })} className="min-h-[44px] px-2 text-[14px] font-bold underline underline-offset-4">
            Sign out
          </button>
        </header>
        <nav aria-label="Crew desk" className="no-print no-bar sticky top-0 z-30 -mx-4 mb-5 flex gap-2 overflow-x-auto bg-[var(--cream)]/95 px-4 py-2 sm:-mx-6 sm:px-6">
          {tabs.map((t) => (
            <a key={t.id} href={`#${t.id}`} ref={current === t.id ? intoView : undefined} aria-current={current === t.id ? "page" : undefined} className={`dash-press flex min-h-[46px] shrink-0 items-center gap-2 rounded-full border-2 border-[var(--ink)] px-4 text-[15px] font-bold ${current === t.id ? "bg-[var(--crimson)] text-[var(--cream)]" : "bg-[var(--paper)]"}`}>
              <Icon name={t.icon} className="h-5 w-5" />
              {t.label}
              {t.id === "doubts" && data.counts.openDoubts > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-[var(--sun)] px-1 text-[13px] text-[var(--ink)]">{data.counts.openDoubts}</span>}
            </a>
          ))}
        </nav>
        <main key={current} className="dash-in">
          {current === "gate" && <GateDesk />}
          {current === "live" && <Live data={data} />}
          {current === "doubts" && <DoubtDesk />}
          {current === "notices" && <NoticeDesk />}
          {current === "schedule" && <ScheduleDesk />}
          {current === "people" && <PeopleDesk />}
          {current === "info" && <InfoDesk />}
        </main>
        <div aria-live="polite" className="no-print pointer-events-none fixed inset-x-4 bottom-6 z-50 mx-auto max-w-[440px]">
          {toast && <p className={`webby-say rounded-2xl border-2 border-[var(--ink)] px-4 py-3 text-[15px] font-bold shadow-[0_4px_0_0_var(--ink)] ${toast.bad ? "bg-[var(--crimson)] text-[var(--cream)]" : "bg-[var(--sun)]"}`}>{toast.text}</p>}
        </div>
      </div>
    </CrewContext.Provider>
  );
}

function Live({ data }: { data: Overview }) {
  const { refresh } = useCrew();
  const c = data.counts;
  const [now, setNow] = useState(0);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 15_000);
    void refresh();
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [refresh]);
  const rows = [
    ["Checked in", c.checkedIn, c.people],
    ["On campus now", c.onCampus, c.checkedIn],
    ["In the hall now", c.inVenue, c.checkedIn],
    ["Projects submitted", c.submitted, c.teams],
  ] as const;
  return (
    <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
      <Card className="px-5 py-2">
        {rows.map(([label, n, of]) => (
          <div key={label} className="border-t-2 border-[var(--ink)]/10 py-4 first:border-t-0">
            <p className="flex items-baseline justify-between gap-3">
              <span className="text-[16px] font-bold">{label}</span>
              <span className="tabular-nums">
                <strong className="text-[24px]">{n}</strong> <span className="text-[15px] text-[var(--ink)]/65">of {of}</span>
              </span>
            </p>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-[var(--ink)]/10">
              <div className="h-full rounded-full bg-[var(--crimson)]" style={{ width: `${of ? (n / of) * 100 : 0}%` }} />
            </div>
          </div>
        ))}
      </Card>
      <Card className="p-5">
        <h2 className="text-[17px] font-bold">Latest scans</h2>
        {data.recent.length === 0 ? (
          <div className="mt-3"><Empty title="No scans yet">Entries and exits show up here as they happen.</Empty></div>
        ) : (
          <ul className="mt-2 divide-y-2 divide-[var(--ink)]/10">
            {data.recent.map((s) => (
              <li key={s.id} className="flex items-center gap-3 py-2.5 text-[15px]">
                <Icon name={s.direction === "IN" ? "in" : "out"} className={`h-5 w-5 shrink-0 ${s.direction === "IN" ? "text-[#1e7d52]" : "text-[var(--crimson)]"}`} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{s.name}</span>
                  <span className="block text-[13px] text-[var(--ink)]/65">
                    {s.code} · {GATES.find((g) => g.id === s.gate)?.name}
                    {s.method === "POSTER" && " · by poster"}
                  </span>
                </span>
                <span className="shrink-0 text-[13px] text-[var(--ink)]/65">{now > 0 && ago(s.at, now)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
