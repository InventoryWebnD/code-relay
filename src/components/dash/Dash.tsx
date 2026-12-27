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
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-[calc(104px+env(safe-area-inset-bottom))] z-50 mx-auto grid max-w-[440px] gap-2 lg:bottom-8">
        {toasts.map((t) => (
          <p key={t.id} className={`webby-say rounded-2xl border-2 border-[var(--ink)] px-4 py-3 text-[15px] font-bold shadow-[0_4px_0_0_var(--ink)] ${t.tone === "bad" ? "bg-[var(--crimson)] text-[var(--cream)]" : "bg-[var(--sun)]"}`}>
            {t.text}
          </p>
        ))}
      </div>
    </DashContext.Provider>
  );
}

function Shell({ view }: { view: string }) {
  const { data, offline, preview, go } = useDash();
  const [tab, focus] = view.split("/");
  const current = MORE[tab] ? "more" : tab;
  const unread = unreadCount(data);
  const Page = MORE[tab];
  const urgent = data.notices.find((x) => x.urgent && x.at > data.pass.noticesReadAt);

  return (
    <div className="min-h-dvh lg:pl-[104px]">
      {/* phones: a bar under the thumb. Laptops: a rail on the left. */}
      <nav aria-label="Dashboard" className="fixed inset-x-0 bottom-0 z-40 border-t-2 border-[var(--ink)] bg-[var(--paper)] pb-[env(safe-area-inset-bottom)] lg:inset-y-0 lg:left-0 lg:right-auto lg:w-[104px] lg:border-r-2 lg:border-t-0 lg:pb-0">
        <ul className="mx-auto grid h-[76px] max-w-[560px] grid-cols-5 lg:h-full lg:grid-cols-1 lg:content-center lg:gap-3">
          {TABS.map((t) => {
            const on = current === t.id;
            const scan = t.id === "scan";
            return (
              <li key={t.id} className="relative">
                <button type="button" onClick={() => go(t.id)} aria-current={on ? "page" : undefined} className="flex h-full w-full flex-col items-center justify-end gap-1 pb-2.5 text-[13px] font-bold lg:h-[78px] lg:justify-center lg:pb-0">
                  {scan ? (
                    <span className={`dash-press absolute -top-5 grid h-[60px] w-[60px] place-items-center rounded-[20px] border-2 border-[var(--ink)] shadow-[0_4px_0_0_var(--ink)] lg:static lg:h-12 lg:w-12 lg:rounded-2xl lg:shadow-none ${on ? "bg-[var(--crimson)] text-[var(--cream)]" : "bg-[var(--sun)]"}`}>
                      <Icon name="scan" className="h-7 w-7" />
                    </span>
                  ) : (
                    <span className={`relative grid h-9 w-14 place-items-center rounded-full transition-colors ${on ? "bg-[var(--crimson)] text-[var(--cream)]" : ""}`}>
                      <Icon name={t.id} />
                      {t.id === "more" && unread > 0 && <span className="absolute right-2 top-0.5 h-3 w-3 rounded-full border-2 border-[var(--paper)] bg-[var(--sun)]" />}
                    </span>
                  )}
                  <span className={on ? "text-[var(--crimson)]" : ""}>{t.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="mx-auto max-w-[1080px] px-4 pb-[calc(116px+env(safe-area-inset-bottom))] pt-[calc(14px+env(safe-area-inset-top))] sm:px-6 lg:pb-12 lg:pt-8">
        <header className="mb-4 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/cr-logo-128.png" alt="" className="h-10 w-10 rounded-full bg-[var(--paper)] p-1 ring-2 ring-[var(--ink)]" />
          <p className="min-w-0 flex-1 truncate text-[17px] font-bold">Hey {data.you.name.split(" ")[0]}</p>
          <button type="button" onClick={() => go("alerts")} aria-label={unread ? `Alerts, ${unread} new` : "Alerts"} className="dash-press relative grid h-11 w-11 place-items-center rounded-full border-2 border-[var(--ink)] bg-[var(--paper)]">
            <Icon name="bell" />
            {unread > 0 && <span className="absolute -right-1.5 -top-1.5 grid h-6 min-w-6 place-items-center rounded-full border-2 border-[var(--ink)] bg-[var(--crimson)] px-1 text-[12px] font-bold text-[var(--cream)]">{unread}</span>}
          </button>
        </header>

        {preview && (
          <p className="mb-4 rounded-2xl border-2 border-dashed border-[var(--ink)] bg-[var(--sun)]/30 px-4 py-3 text-[14px]">
            <strong>Preview.</strong> Made-up student, team and timings. Nothing here is saved.
          </p>
        )}
        {offline && <p className="mb-4 rounded-2xl border-2 border-[var(--ink)] bg-[var(--ink)] px-4 py-3 text-[14px] text-[var(--cream)]">You&apos;re offline. Your live pass still works; everything else is from your last visit.</p>}
        {urgent && tab !== "alerts" && (
          <button type="button" onClick={() => go("alerts")} className="dash-press mb-4 flex w-full items-center gap-3 rounded-2xl border-2 border-[var(--ink)] bg-[var(--sun)] px-4 py-3 text-left">
            <Icon name="bell" className="h-6 w-6 shrink-0" />
            <span className="min-w-0 flex-1 truncate text-[15px] font-bold">{urgent.title}</span>
            <Icon name="next" className="h-5 w-5 shrink-0" />
          </button>
        )}

        <main key={tab} className="dash-in">
          {Page ? <Page /> : tab === "schedule" ? <ScheduleTab /> : tab === "scan" ? <ScanTab /> : tab === "map" ? <MapTab focus={focus} /> : tab === "more" ? <MoreMenu /> : <PassTab />}
        </main>
      </div>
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
              <Link href="/crew" className="dash-press grid min-h-[52px] place-items-center rounded-2xl border-2 border-[var(--ink)] bg-[var(--crimson)] font-bold text-[var(--cream)]">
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
