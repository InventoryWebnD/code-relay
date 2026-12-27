"use client";

import { useRef, useState } from "react";
import { GATES } from "@/data/finale";
import { placeById } from "@/data/campus";
import LiveQR from "./LiveQR";
import { Icon } from "./icons";
import { api, ApiError, ago, fmtDay, fmtTime, useDash, useNow } from "./store";
import { Btn, Card, Sheet } from "./ui";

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
  const { patch, toast, preview } = useDash();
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
            if (!preview) await api("/api/me/photo", "PUT", { photo });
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

function StateChip({ on }: { on: "in" | "out" | "new" }) {
  const map = { in: ["On campus", "bg-[#1e7d52] text-white"], out: ["Off campus", "bg-[var(--cream)]/15 text-[var(--cream)]"], new: ["Not checked in", "bg-[var(--sun)] text-[var(--ink)]"] } as const;
  return (
    <span className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-bold ${map[on][1]}`}>
      <span className="h-2 w-2 rounded-full bg-current" />
      {map[on][0]}
    </span>
  );
}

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
    <Card className="overflow-hidden bg-[var(--ink)] text-[var(--cream)]">
      <div className="px-5 py-4">
        <p className="text-[14px] font-semibold text-[var(--cream)]/70">{next[0]}</p>
        <p className="mt-1.5 font-display text-[clamp(28px,9vw,40px)] !leading-none tabular-nums" role="timer">
          {d > 0 && <>{d}<small className="mr-2 text-[0.45em] text-[var(--sun)]">d</small></>}
          {two(h)}<small className="mr-2 text-[0.45em] text-[var(--sun)]">h</small>
          {two(m)}<small className="mr-2 text-[0.45em] text-[var(--sun)]">m</small>
          {d === 0 && <>{two(sec)}<small className="text-[0.45em] text-[var(--sun)]">s</small></>}
        </p>
      </div>
      {racing && (
        <div className="relative h-3 bg-[var(--crimson)]" aria-label={`${Math.round(done * 100)}% of the hackathon done`}>
          <div className="absolute inset-y-0 left-0 bg-[var(--sun)]" style={{ width: `${done * 100}%` }} />
        </div>
      )}
    </Card>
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

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,430px)_minmax(0,1fr)] lg:items-start lg:gap-6">
      {/* the ticket */}
      <section className="ticket relative overflow-hidden rounded-[26px] border-2 border-[var(--ink)] bg-[var(--crimson)] text-[var(--cream)] shadow-[0_6px_0_0_var(--ink)]">
        <div className="px-5 pb-5 pt-5">
          <LiveQR />
        </div>
        <div className="ticket-cut relative border-t-2 border-dashed border-[var(--cream)]/40" />
        <div className="flex items-center gap-4 px-5 py-5">
          <Face className="h-[76px] w-[76px] shrink-0 rounded-2xl border-2 border-[var(--ink)] text-[22px]" />
          <div className="min-w-0 flex-1">
            <p className="font-display text-[21px] !normal-case !leading-[1.1] [overflow-wrap:anywhere]">{you.name}</p>
            <p className="mt-1 text-[14px] text-[var(--cream)]/80 [overflow-wrap:anywhere]">{team.name}</p>
            <p className="mt-1 font-mono text-[14px] font-bold text-[var(--sun)]">{pass.code}</p>
          </div>
        </div>
        <div className="flex items-center justify-between gap-3 border-t-2 border-[var(--ink)] bg-[var(--wine)] px-5 py-3">
          <StateChip on={state} />
          <span className="text-right text-[13px] text-[var(--cream)]/75">{pass.inVenue ? "In the hacking hall" : scans[0] ? `Last scan ${ago(scans[0].at, t)}` : "No scans yet"}</span>
        </div>
      </section>

      <div className="grid gap-4">
        <div className="grid grid-cols-2 gap-3">
          <Btn tone="paper" onClick={() => setCard(true)}>
            <Icon name="pass" className="h-5 w-5" /> ID card
          </Btn>
          <Btn tone="sun" onClick={() => go("scan")}>
            <Icon name="scan" className="h-5 w-5" /> Scan gate
          </Btn>
        </div>

        {!pass.photo && !pass.checkedIn && (
          <Card className="flex items-center gap-4 bg-[var(--blush)] p-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border-2 border-[var(--ink)] bg-[var(--paper)]">
              <Icon name="camera" />
            </span>
            <p className="flex-1 text-[15px] leading-snug">
              <strong>Add your photo.</strong> Check-in is quicker when the crew can match your face.
            </p>
            <PhotoButton className="dash-press min-h-[44px] shrink-0 rounded-xl border-2 border-[var(--ink)] bg-[var(--ink)] px-4 text-[14px] font-bold text-[var(--cream)]">Add</PhotoButton>
          </Card>
        )}

        <RaceClock />

        <button type="button" onClick={() => go(upNext ? "schedule" : "map")} className="dash-press text-left">
          <Card as="div" className="flex items-center gap-4 p-4">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl border-2 border-[var(--ink)] bg-[var(--teal)]">
              <Icon name={upNext ? "schedule" : "map"} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] text-[var(--ink)]/65">{upNext ? (upNext.startsAt <= t ? "Happening now" : `Up next · ${fmtDay(upNext.startsAt)}, ${fmtTime(upNext.startsAt)}`) : "Hackathon hall"}</span>
              <span className="block truncate text-[17px] font-bold">{upNext ? upNext.title : venue ? [venue.short, data.info.venueRoom].filter(Boolean).join(" · ") : "We'll announce it here"}</span>
            </span>
            <Icon name="next" className="h-5 w-5 shrink-0" />
          </Card>
        </button>

        <Card className="p-5">
          <h2 className="text-[17px] font-bold">Gate log</h2>
          {scans.length === 0 ? (
            <p className="mt-2 text-[15px] text-[var(--ink)]/70">{pass.checkedIn ? "Nothing yet." : "Show this pass at the registration desk when you arrive. Your entries and exits are listed here after that."}</p>
          ) : (
            <ul className="mt-2">
              {log.map((s) => (
                <li key={s.id} className="flex items-center gap-3 border-t-2 border-[var(--ink)]/10 py-3 first:border-t-0">
                  <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${s.direction === "IN" ? "bg-[#1e7d52] text-white" : "bg-[var(--ink)]/10"}`}>
                    <Icon name={s.direction === "IN" ? "in" : "out"} className="h-5 w-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-bold">{s.direction === "IN" ? "Entered" : "Left"} · {gateName(s.gate)}</span>
                    <span className="block text-[13px] text-[var(--ink)]/65">{s.method === "POSTER" ? "You scanned the poster" : "Scanned by the crew"}</span>
                  </span>
                  <span className="text-right text-[13px] tabular-nums text-[var(--ink)]/70">
                    {fmtTime(s.at)}
                    <br />
                    {fmtDay(s.at)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {scans.length > 4 && (
            <button type="button" onClick={() => setAll((v) => !v)} className="mt-1 min-h-[44px] text-[14px] font-bold underline underline-offset-4">
              {all ? "Show less" : `Show all ${scans.length}`}
            </button>
          )}
        </Card>
      </div>

      <Sheet open={card} onClose={() => setCard(false)} title="Finalist ID card">
        <div className="overflow-hidden rounded-[22px] border-2 border-[var(--ink)] bg-[var(--navy)] text-[var(--cream)]">
          <div className="flex items-center justify-between gap-3 bg-[var(--crimson)] px-5 py-3">
            <span className="font-display text-[15px]">Code Relay 5.0</span>
            <span className="text-[13px] font-bold">IIT Bhubaneswar</span>
          </div>
          <div className="flex gap-4 p-5">
            <Face className="h-[132px] w-[108px] shrink-0 rounded-xl border-2 border-[var(--cream)] text-[30px]" />
            <div className="min-w-0">
              <p className="font-display text-[22px] !normal-case !leading-[1.1] [overflow-wrap:anywhere]">{you.name}</p>
              <p className="mt-2 text-[14px] text-[var(--cream)]/80">{you.college ?? "College not set"}</p>
              <p className="mt-2 font-mono text-[15px] font-bold text-[var(--sun)]">{pass.code}</p>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 border-t-2 border-[var(--cream)]/15 p-5 text-[15px]">
            {([["Team", team.name], ["Track", team.track ?? "Not set"], ["Hostel", pass.hostel ?? "Not allotted yet"], ["Room", pass.room ?? "—"]] as const).map(([k, v]) => (
              <div key={k} className="min-w-0">
                <dt className="text-[13px] text-[var(--cream)]/60">{k}</dt>
                <dd className="font-bold [overflow-wrap:anywhere]">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
        <p className="mt-4 text-[14px] text-[var(--ink)]/70">Entry needs your live QR and your college ID. This card alone isn&apos;t enough.</p>
        {!pass.checkedIn && <PhotoButton className="dash-press mt-4 min-h-[50px] w-full rounded-2xl border-2 border-[var(--ink)] bg-[var(--paper)] font-bold">{pass.photo ? "Change photo" : "Add your photo"}</PhotoButton>}
      </Sheet>
    </div>
  );
}
