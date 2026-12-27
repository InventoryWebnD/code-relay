"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { WebbySprite } from "@/components/world/Webby";
import { sampleDashboard } from "./sample";
import { Icon } from "./icons";
import PassTab from "./PassTab";
import ScheduleTab from "./ScheduleTab";
import ScanTab from "./ScanTab";
import MapTab from "./MapTab";
import { Alerts, Ask, Contacts, Faqs, leave, MoreMenu, Partners, Ready, Settings, Stay, TeamPage, unreadCount } from "./MoreTab";
import { DashContext, useDash, useDashboard } from "./store";
import { Btn } from "./ui";

const TABS = [
  { id: "pass", label: "Pass" },
  { id: "schedule", label: "Schedule" },
  { id: "scan", label: "Scan" },
  { id: "map", label: "Map" },
  { id: "more", label: "More" },
] as const;
const MORE: Record<string, () => React.ReactNode> = { alerts: Alerts, ask: Ask, team: TeamPage, stay: Stay, contacts: Contacts, faqs: Faqs, ready: Ready, partners: Partners, settings: Settings };

/** The view lives in the URL hash: the phone's back button works and it needs no network. */
function useView() {
  const [view, setView] = useState("pass");
  useEffect(() => {
    const read = () => {
      const h = decodeURIComponent(location.hash.slice(1));
      setView(TABS.some((t) => t.id === h.split("/")[0]) || MORE[h] ? h : "pass");
      window.scrollTo(0, 0);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  const go = useCallback((v: string) => {
    if (location.hash.slice(1) === v) window.scrollTo({ top: 0, behavior: "smooth" });
    else location.hash = v;
  }, []);
  return [view, go] as const;
}

export default function Dash({ preview = false }: { preview?: boolean }) {
  const router = useRouter();
  const { state, refresh, patch, now } = useDashboard(preview ? sampleDashboard : undefined);
  const [view, go] = useView();
  const [toasts, setToasts] = useState<{ id: number; text: string; tone: "good" | "bad" }[]>([]);
  const toast = useCallback((text: string, tone: "good" | "bad" = "good") => {
    const id = performance.now();
    setToasts((t) => [...t.slice(-1), { id, text, tone }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  useEffect(() => {
    if (state.kind === "signed-out") router.replace("/login");
  }, [state.kind, router]);
  useEffect(() => {
    if (!preview && process.env.NODE_ENV === "production") navigator.serviceWorker?.register("/sw.js", { scope: "/" }).catch(() => {});
  }, [preview]);

  const store = useMemo(() => (state.kind === "ready" ? { data: state.data, offline: state.offline, preview, now, refresh, patch, toast, go } : null), [state, preview, now, refresh, patch, toast, go]);

  if (!store) return <Waiting state={state} retry={refresh} />;
  return (
    <DashContext.Provider value={store}>
      <Shell view={view} />
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-[calc(96px+env(safe-area-inset-bottom))] z-50 mx-auto grid max-w-[440px] gap-2 lg:bottom-8">
        {toasts.map((t) => (
          <p key={t.id} className={`webby-say rounded-xl px-4 py-3.5 text-[16px] font-bold shadow-[0_12px_30px_-8px_rgba(16,2,6,.8)] ${t.tone === "bad" ? "bg-[var(--crimson)]" : "bg-[var(--sun)]"}`}>
            {t.text}
          </p>
        ))}
      </div>
    </DashContext.Provider>
  );
}

function Shell({ view }: { view: string }) {
  const { data, offline, preview, go } = useDash();
  const [tab, focus, act] = view.split("/");
  const current = MORE[tab] ? "more" : tab;
  const unread = unreadCount(data);
  const Page = MORE[tab];
  const urgent = data.notices.find((x) => x.urgent && x.at > data.pass.noticesReadAt);

  return (
    <div className="min-h-dvh lg:pl-[96px]" style={{ ["--strip" as string]: preview ? "30px" : "0px" }}>
      {preview && (
        <p className="fixed inset-x-0 top-0 z-50 grid h-[30px] place-items-center bg-[var(--sun)] text-[14px] font-bold lg:left-[96px]">Sample data. Nothing here is saved.</p>
      )}

      {/* phones: a bar under the thumb. Laptops: a rail on the left. */}
      <nav aria-label="Dashboard" className="fixed inset-x-0 bottom-0 z-40 border-t border-[var(--line)] bg-[var(--bar)] pb-[env(safe-area-inset-bottom)] lg:inset-y-0 lg:left-0 lg:right-auto lg:w-[96px] lg:border-r lg:border-t-0 lg:pb-0">
        <ul className="mx-auto grid h-[72px] max-w-[560px] grid-cols-5 lg:h-full lg:grid-cols-1 lg:content-center lg:gap-2">
          {TABS.map((t) => {
            const on = current === t.id;
            const scan = t.id === "scan";
            return (
              <li key={t.id} className="relative">
                <button type="button" onClick={() => go(t.id)} aria-current={on ? "page" : undefined} className={`flex h-full w-full flex-col items-center justify-end gap-1.5 pb-3 text-[13px] font-semibold lg:h-[78px] lg:justify-center lg:pb-0 ${on ? "" : "text-[var(--ink)]/65"}`}>
                  {on && !scan && <span aria-hidden className="absolute left-1/2 top-0 h-[4px] w-9 -translate-x-1/2 rounded-b-full bg-[var(--sun)] lg:left-0 lg:top-1/2 lg:h-9 lg:w-[4px] lg:-translate-y-1/2 lg:translate-x-0 lg:rounded-r-full" />}
                  {scan ? (
                    <span className="dash-press absolute -top-4 grid h-[56px] w-[56px] place-items-center rounded-full bg-[var(--sun)] shadow-[0_0_0_6px_var(--bar)] lg:static lg:h-12 lg:w-12">
                      <Icon name="scan" className="h-7 w-7" />
                    </span>
                  ) : (
                    <span className="relative">
                      <Icon name={t.id} />
                      {t.id === "more" && unread > 0 && <span className="absolute -right-1.5 -top-1 h-2.5 w-2.5 rounded-full bg-[var(--sun)]" />}
                    </span>
                  )}
                  {t.label}
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      {tab === "map" ? (
        <MapTab key="map" focus={focus} walk={act === "go"} />
      ) : (
        <div className={`dash-page relative min-h-dvh ${tab === "pass" ? "lg:bg-[#9c1a30]" : ""}`}>
          <div className={`dash-top [&>*]:mx-auto ${tab === "pass" ? "[&>*]:max-w-[1040px]" : "[&>*]:max-w-[744px]"}`}>
            <header className="flex items-center gap-3 px-5 pb-4 pt-[calc(14px+var(--strip)+env(safe-area-inset-top))] sm:px-8 lg:pt-[calc(24px+var(--strip))]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/brand/cr-logo-128.png" alt="" className="h-10 w-10 rounded-full bg-[#fff8ef] p-1" />
              <p className="min-w-0 flex-1 truncate text-[17px] font-bold">Hey {data.you.name.split(" ")[0]}</p>
              <button type="button" onClick={() => go("alerts")} aria-label={unread ? `Alerts, ${unread} new` : "Alerts"} className="dash-press relative grid h-11 w-11 place-items-center rounded-full bg-[var(--coal)]">
                <Icon name="bell" />
                {unread > 0 && <span className="absolute -right-1 -top-1 grid h-[22px] min-w-[22px] place-items-center rounded-full bg-[var(--sun)] px-1 text-[13px] font-bold">{unread}</span>}
              </button>
            </header>
            <div className="flow-root px-5 sm:px-8 [&>*]:mb-5">
            {offline && <p className="rounded-xl bg-[var(--ink)] px-4 py-3 text-[15px] text-[var(--cream)]">You&apos;re offline. Your live pass still works; the rest is from your last visit.</p>}
            {urgent && tab !== "alerts" && (
              <button type="button" onClick={() => go("alerts")} className="dash-press flex w-full items-center gap-3 rounded-xl bg-[var(--sun)] px-4 py-3.5 text-left">
                <Icon name="bell" className="h-6 w-6 shrink-0" />
                <span className="min-w-0 flex-1 truncate text-[16px] font-bold">{urgent.title}</span>
                <Icon name="next" className="h-5 w-5 shrink-0" />
              </button>
            )}
            </div>
          </div>
          {/* lanes of the track, curving out of the corner */}
          <svg aria-hidden viewBox="0 0 400 260" preserveAspectRatio="xMaxYMin slice" className="dash-lanes pointer-events-none absolute right-0 top-0 h-[230px] w-full max-w-[560px]" fill="none" stroke="#f6f0e8" strokeOpacity={0.16} strokeWidth={2}>
            {[0, 34, 68, 102].map((r) => (
              <path key={r} d={`M${190 + r} -10C${205 + r} ${100 - r * 0.5} ${300 + r * 0.4} ${160 - r} 420 ${166 - r * 1.1}`} />
            ))}
          </svg>
          <div className="relative mx-auto max-w-[1040px] px-5 pb-[calc(112px+env(safe-area-inset-bottom))] sm:px-8 lg:pb-16">
            <main key={tab} className="dash-in">
              {Page ? <Page /> : tab === "schedule" ? <ScheduleTab /> : tab === "scan" ? <ScanTab /> : tab === "more" ? <MoreMenu /> : <PassTab />}
            </main>
          </div>
        </div>
      )}
    </div>
  );
}

function Waiting({ state, retry }: { state: ReturnType<typeof useDashboard>["state"]; retry: () => void }) {
  const box = "grid min-h-dvh place-items-center px-6 text-center";
  if (state.kind === "not-finalist") {
    return (
      <main className={box}>
        <div className="max-w-[420px]">
          <WebbySprite pose="wave" className="mx-auto h-[190px] w-auto" />
          <h1 className="mt-4 font-display text-[28px] !normal-case !leading-tight">Hi {state.name?.split(" ")[0] ?? "there"}!</h1>
          <p className="mt-3 text-[16px] text-[var(--ink)]/75">{state.crew ? "You're on the crew, so your place is the crew desk." : "This dashboard is for teams selected for the on-campus finale. If that's you, sign in with the team username we sent you."}</p>
          <div className="mt-6 grid gap-3">
            {state.crew ? (
              <Link href="/crew" className="dash-press grid min-h-[52px] place-items-center rounded-xl bg-[var(--crimson)] font-bold">
                Open the crew desk
              </Link>
            ) : (
              <Btn onClick={leave}>Sign in as a finalist</Btn>
            )}
            <Link href="/" className="grid min-h-[44px] place-items-center font-bold underline underline-offset-4">
              Back to the website
            </Link>
          </div>
        </div>
      </main>
    );
  }
  if (state.kind === "error") {
    return (
      <main className={box}>
        <div className="max-w-[380px]">
          <h1 className="font-display text-[26px] !normal-case !leading-tight">The dashboard didn&apos;t load</h1>
          <p className="mt-3 text-[16px] text-[var(--ink)]/75">{state.message}</p>
          <Btn className="mt-6 w-full" onClick={retry}>
            Try again
          </Btn>
        </div>
      </main>
    );
  }
  return (
    <main className={box} aria-busy>
      <div>
        <WebbySprite pose="run" className="mx-auto h-[150px] w-auto" />
        <p className="mt-3 text-[16px] font-bold">Bringing your pass…</p>
      </div>
    </main>
  );
}
