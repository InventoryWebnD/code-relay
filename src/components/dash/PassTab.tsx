"use client";

import { useEffect, useRef, useState } from "react";
import { GATES } from "@/data/finale";
import { placeById } from "@/data/campus";
import { WebbySprite } from "@/components/world/Webby";
import InstallApp from "@/components/shared/InstallApp";
import { useInstall } from "@/lib/install";
import LiveQR from "./LiveQR";
import { Icon } from "./icons";
import { api, ApiError, ago, fmtDay, fmtTime, useDash, useNow } from "./store";
import { Btn, Rows, Sheet } from "./ui";

const gateName = (id: string) => GATES.find((g) => g.id === id)?.name ?? "Gate";

export function Face({ className = "" }: { className?: string }) {
  const { data } = useDash();
  const initials = data.you.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("");
  return (
    <span className={`grid place-items-center overflow-hidden bg-[var(--sun)] text-[var(--ink)] ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {data.pass.photo ? <img src={data.pass.photo} alt={data.you.name} className="h-full w-full object-cover" /> : <span className="font-display">{initials}</span>}
    </span>
  );
}

/** square, 320px, JPEG: about 20 KB */
async function shrink(file: File) {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const side = Math.min(bmp.width, bmp.height);
  const c = document.createElement("canvas");
  c.width = c.height = 320;
  c.getContext("2d")!.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2.6, side, side, 0, 0, 320, 320);
  return c.toDataURL("image/jpeg", 0.78);
}

export function PhotoButton({ children, className }: { children: React.ReactNode; className?: string }) {
  const { patch, toast } = useDash();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture="user"
        hidden
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (!file) return;
          setBusy(true);
          try {
            const photo = await shrink(file);
            await api("/api/me/photo", "PUT", { photo });
            patch((d) => ({ ...d, pass: { ...d.pass, photo } }));
            toast("Looking good! Your photo is on the pass.", "good");
          } catch (err) {
            toast(err instanceof ApiError ? err.message : "Couldn't read that photo. Try another one.", "bad");
          }
          setBusy(false);
        }}
      />
      <button type="button" disabled={busy} onClick={() => input.current?.click()} className={className}>
        {busy ? "Saving…" : children}
      </button>
    </>
  );
}

/** safety pin through a corner of the bib */
const Pin = ({ className }: { className: string }) => (
  <svg viewBox="0 0 34 14" className={`absolute h-[14px] w-[34px] ${className}`} fill="none" aria-hidden>
    <circle cx="6" cy="8" r="2.6" fill="#1d060c" opacity=".55" />
    <circle cx="28" cy="8" r="2.6" fill="#1d060c" opacity=".55" />
    <path d="M6 7.5C12 2.5 22 2.5 28 7.5M28 7.5c3 1 4-3.5 1-4.5-7-3-17-3-23 1.2" stroke="#6d6a70" strokeWidth="1.7" strokeLinecap="round" />
    <path d="M7 6.6c5-3.8 14-4.2 20-.6" stroke="#fff" strokeWidth=".7" strokeLinecap="round" />
  </svg>
);

const two = (n: number) => String(Math.max(0, n)).padStart(2, "0");

/** The one clock that matters right now. */
export function RaceClock() {
  const { data } = useDash();
  const now = useNow(1000);
  const { reportingAt, hackStartsAt, hackEndsAt, submissionDeadline } = data.info;
  const at = (v?: string | null) => (v ? Date.parse(v) : NaN);
  const start = at(hackStartsAt);
  const end = at(hackEndsAt);
  const due = at(submissionDeadline);
  const goals: [string, number][] = [["Reporting opens in", at(reportingAt)], ["Hacking starts in", start], [data.entry?.submittedAt ? "You can edit until" : "Submissions close in", due], ["The final bell in", end]];
  const next = goals.filter(([, t]) => t > now).sort((a, b) => a[1] - b[1])[0];
  if (!next) return null;
  const s = Math.floor((next[1] - now) / 1000);
  const [d, h, m, sec] = [Math.floor(s / 86400), Math.floor((s % 86400) / 3600), Math.floor((s % 3600) / 60), s % 60];
  const racing = now >= start && now < end;
  const done = racing ? (now - start) / (end - start) : 0;
  return (
    <section className="-mx-5 sm:mx-0">
      <div className="flex items-end justify-between gap-4 px-5 pb-3 sm:px-0">
        <p className="text-[16px] text-[var(--ink)]/75">{next[0]}</p>
        <p className="font-display text-[clamp(22px,6.4vw,38px)] !leading-none tabular-nums" role="timer">
          {d > 0 && `${d}d `}
          {two(h)}:{two(m)}
          {d === 0 && `:${two(sec)}`}
        </p>
      </div>
      {/* the whole hackathon as one straight of track, Webby where you are now */}
      <div className="lanes relative h-[64px] overflow-hidden lg:h-[84px] sm:rounded-xl" aria-label={racing ? `${Math.round(done * 100)}% of the hackathon done` : undefined}>
        <span aria-hidden className="absolute inset-y-0 right-0 w-[26px] bg-[conic-gradient(#fff8ef_25%,#1d060c_0_50%,#fff8ef_0_75%,#1d060c_0)] bg-[length:14px_14px]" />
        <span aria-hidden className="absolute bottom-1 h-[56px] lg:h-[74px] -translate-x-1/2" style={{ left: `${racing ? 9 + done * 78 : 9}%` }}>
          <WebbySprite pose="run" className="h-full w-auto max-w-none" />
        </span>
      </div>
    </section>
  );
}

const NUDGE_KEY = "cr5-install-later";
const nudgeOff = () => localStorage.getItem(NUDGE_KEY) !== null;

/** once, until they install it or say no */
function InstallNudge() {
  const { state } = useInstall();
  const [gone, setGone] = useState(true);
  useEffect(() => {
    const id = window.setTimeout(() => setGone(nudgeOff()), 0);
    return () => window.clearTimeout(id);
  }, []);
  if (gone || !state || state === "installed") return null;
  return (
    <div className="flex items-center gap-3">
      <p className="flex-1 text-[16px] leading-snug">
        <strong className="block">Keep your pass on this phone</strong>
        Install the app and it opens even without signal.
      </p>
      <InstallApp className="dash-press min-h-[48px] shrink-0 rounded-xl bg-[var(--sun)] px-5 text-[16px] font-bold">Install</InstallApp>
      <button type="button" aria-label="Not now" onClick={() => { localStorage.setItem(NUDGE_KEY, "1"); setGone(true); }} className="-mr-3 grid h-11 w-11 shrink-0 place-items-center">
        <Icon name="close" className="h-5 w-5" />
      </button>
    </div>
  );
}

export default function PassTab() {
  const { data, go, now } = useDash();
  const { pass, team, you, scans } = data;
  const [card, setCard] = useState(false);
  const [all, setAll] = useState(false);
  const state = !pass.checkedIn ? "new" : pass.onCampus ? "in" : "out";
  const t = now();
  const upNext = data.schedule.find((s) => (s.endsAt ?? s.startsAt + 3600_000) > t);
  const venue = placeById(data.info.venuePlace);
  const log = all ? scans : scans.slice(0, 4);

  const [, number, member] = pass.code.match(/^CR5-(\d+)-(\d+)$/) ?? [null, pass.code, ""];

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[400px_minmax(0,1fr)] lg:items-start lg:gap-14">
      {/* the bib, pinned to the crimson */}
      <div className="dash-head lg:!m-0 lg:!rounded-none lg:!p-0 lg:pt-4">
      <section className="bib mx-auto w-full max-w-[400px]" aria-label="Your live pass">
        <Pin className="left-2.5 top-1.5 -rotate-6" />
        <Pin className="right-2.5 top-1.5 rotate-6" />
        <div className="px-5 pb-3 pt-5 lg:px-6 lg:pt-6">
          <div className="flex items-stretch gap-4">
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-bold text-[#9c1a30]">Code Relay 5.0</p>
              <p className="mt-1.5 flex items-start font-display text-[clamp(42px,13vw,58px)] lg:text-[76px] !leading-[0.86] tracking-[-0.05em]">
                {number}
                {member && <span className="ml-2 mt-1 text-[0.3em] tracking-normal text-[#9c1a30]">/{member}</span>}
              </p>
            </div>
            <Face className="h-[68px] w-[58px] shrink-0 self-end rounded-md text-[20px] lg:h-[86px] lg:w-[74px] lg:text-[24px]" />
          </div>
          <p className="mt-2 truncate text-[18px] font-bold lg:mt-3 lg:text-[20px] leading-tight">{you.name}</p>
          <p className="truncate text-[14px] text-[#1d060c]/70">{team.name}</p>
          <div className="mx-auto mt-3 max-w-[clamp(208px,32svh,286px)]">
            <LiveQR />
          </div>
        </div>
        {/* tear-off strip */}
        <div className="bib-tear h-[6px]" />
        <div className="flex items-center justify-between gap-3 px-5 py-2.5 text-[14px] lg:px-6 lg:py-3.5 lg:text-[15px]">
          <span className="flex items-center gap-2 font-bold">
            <span className="h-3 w-3 rounded-full" style={{ background: state === "in" ? "#1e8a57" : state === "out" ? "#8c7b78" : "#f5b000" }} />
            {state === "in" ? "On campus" : state === "out" ? "Off campus" : "Not checked in"}
          </span>
          <span className="text-right text-[#1d060c]/70">{pass.inVenue ? "In the hacking hall" : scans[0] ? `Last scan ${ago(scans[0].at, t)}` : "No scans yet"}</span>
        </div>
      </section>
        <div className="mx-auto mt-4 grid max-w-[400px] grid-cols-2 gap-3 [&>button]:whitespace-nowrap [&>button]:px-2">
          <Btn tone="paper" onClick={() => setCard(true)}>
            <Icon name="pass" className="h-5 w-5" /> ID card
          </Btn>
          <Btn tone="sun" onClick={() => go("scan")}>
            <Icon name="scan" className="h-5 w-5" /> Scan gate
          </Btn>
        </div>
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-7">
        {!pass.photo && !pass.checkedIn && (
          <div className="flex items-center gap-4">
            <p className="flex-1 text-[16px] leading-snug">
              <strong className="block">Add your photo</strong>
              Check-in is quicker when the crew can match your face.
            </p>
            <PhotoButton className="dash-press min-h-[48px] shrink-0 rounded-xl bg-[var(--ink)] px-5 text-[16px] font-bold text-[var(--cream)]">Add</PhotoButton>
          </div>
        )}

        <InstallNudge />
        <RaceClock />

        <button type="button" onClick={() => go(upNext ? "schedule" : "map")} className="dash-press -mx-5 flex items-center gap-4 border-y border-[var(--line)] px-5 py-4 text-left sm:mx-0 sm:px-0">
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] text-[var(--sun)]">{upNext ? (upNext.startsAt <= t ? "Happening now" : `Up next, ${fmtDay(upNext.startsAt)} ${fmtTime(upNext.startsAt)}`) : "Hackathon hall"}</span>
            <span className="mt-0.5 block text-[18px] font-bold leading-snug lg:text-[21px]">{upNext ? upNext.title : venue ? [venue.short, data.info.venueRoom].filter(Boolean).join(", ") : "We'll announce it here"}</span>
          </span>
          <Icon name="next" className="h-6 w-6 shrink-0" />
        </button>

        <section>
          <h2 className="mb-3 text-[20px] font-bold">Gate log</h2>
          {scans.length === 0 ? (
            <p className="text-[16px] text-[var(--ink)]/70">{pass.checkedIn ? "Nothing yet." : "Show this pass at the registration desk when you arrive. Your entries and exits are listed here after that."}</p>
          ) : (
            <Rows>
              {log.map((s) => (
                <li key={s.id} className="flex items-center gap-4 py-3.5">
                  <Icon name={s.direction === "IN" ? "in" : "out"} className={`h-6 w-6 shrink-0 ${s.direction === "IN" ? "text-[#74dba8]" : "text-[var(--ink)]/55"}`} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[16px] font-bold">{s.direction === "IN" ? "Entered" : "Left"} {gateName(s.gate).toLowerCase()}</span>
                    <span className="block text-[14px] text-[var(--ink)]/65">{s.method === "POSTER" ? "You scanned the poster" : "Scanned by the crew"}</span>
                  </span>
                  <span className="text-right text-[14px] tabular-nums text-[var(--ink)]/75">
                    {fmtTime(s.at)}
                    <br />
                    {fmtDay(s.at)}
                  </span>
                </li>
              ))}
            </Rows>
          )}
          {scans.length > 4 && (
            <button type="button" onClick={() => setAll((v) => !v)} className="mt-1 min-h-[44px] text-[15px] font-bold underline underline-offset-4">
              {all ? "Show less" : `Show all ${scans.length}`}
            </button>
          )}
        </section>
      </div>

      <Sheet open={card} onClose={() => setCard(false)} title="Finalist ID card">
        <div className="overflow-hidden rounded-xl bg-[var(--navy)] text-[var(--ink)]">
          <div className="flex items-center justify-between gap-3 bg-[var(--crimson)] px-5 py-3.5">
            <span className="font-display text-[16px] !normal-case">Code Relay 5.0</span>
            <span className="text-[13px] font-bold">IIT Bhubaneswar</span>
          </div>
          <div className="flex gap-4 p-5">
            <Face className="h-[132px] w-[108px] shrink-0 rounded-lg text-[30px]" />
            <div className="min-w-0">
              <p className="font-display text-[22px] !normal-case !leading-[1.1] [overflow-wrap:anywhere]">{you.name}</p>
              <p className="mt-2 text-[14px] text-[var(--ink)]/80">{you.college ?? "College not set"}</p>
              <p className="mt-2 font-mono text-[15px] font-bold text-[var(--sun)]">{pass.code}</p>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[var(--ink)]/20 p-5 text-[15px]">
            {([["Team", team.name], ["Track", team.track ?? "Not set"], ["Hostel", pass.hostel ?? "Not allotted yet"], ["Room", pass.room ?? "—"]] as const).map(([k, v]) => (
              <div key={k} className="min-w-0">
                <dt className="text-[13px] text-[var(--ink)]/70">{k}</dt>
                <dd className="font-bold [overflow-wrap:anywhere]">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <p className="mt-4 text-[14px] text-[var(--ink)]/70">Entry needs your live QR and your college ID. This card alone isn&apos;t enough.</p>
        {!pass.checkedIn && <PhotoButton className="dash-press mt-4 min-h-[52px] w-full rounded-xl bg-[var(--sun)] font-bold">{pass.photo ? "Change photo" : "Add your photo"}</PhotoButton>}
      </Sheet>
    </div>
  );
}
