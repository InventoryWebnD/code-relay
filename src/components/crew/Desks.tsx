"use client";

import { useEffect, useState } from "react";
import { DOUBT_CATEGORIES, TRACK_OPTIONS, type FinaleInfo } from "@/data/finale";
import { placeById, PLACES } from "@/data/campus";
import { SLOT_KINDS } from "@/components/dash/ScheduleTab";
import { QrPath } from "@/components/dash/LiveQR";
import { api, ApiError, ago, fmtDay, fmtTime } from "@/components/dash/store";
import { Btn, Card, copyText, Empty, Field, inputClass, Sheet } from "@/components/dash/ui";
import type { Slot } from "@/lib/relay/types";
import { useCrew, useLoad } from "./context";

const link = "min-h-[44px] text-[15px] font-bold underline underline-offset-4";
const H = ({ children, sub }: { children: React.ReactNode; sub?: string }) => (
  <div className="mb-4">
    <h1 className="font-display text-[24px] !normal-case !leading-tight">{children}</h1>
    {sub && <p className="mt-1 text-[15px] text-[var(--ink)]/70">{sub}</p>}
  </div>
);
const Loading = () => <p className="py-10 text-center text-[16px] font-bold">Loading…</p>;

/** Runs a save, shows the server's own message when it fails. */
function useSave() {
  const { say } = useCrew();
  const [busy, setBusy] = useState(false);
  const save = async (fn: () => Promise<void>, done?: string) => {
    setBusy(true);
    try {
      await fn();
      if (done) say(done);
      setBusy(false);
      return true;
    } catch (e) {
      say(e instanceof ApiError ? e.message : "That didn't work. Please try again.", true);
      setBusy(false);
      return false;
    }
  };
  return { busy, save };
}

/** current time for "5 min ago", without reading the clock during render */
function useClock() {
  const [t, setT] = useState(0);
  useEffect(() => {
    const tick = () => setT(Date.now());
    const first = window.setTimeout(tick, 0);
    const id = window.setInterval(tick, 30_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, []);
  return t;
}

/* datetime-local fields always mean Indian time, whatever the laptop is set to */
const toField = (v?: string | number | null) => (v ? new Date(new Date(v).getTime() + 5.5 * 3600_000).toISOString().slice(0, 16) : "");
const fromField = (v: string) => (v ? new Date(`${v}:00+05:30`).toISOString() : null);

/* -------------------------------------------------------------- doubts */
interface DoubtRow {
  id: string; category: string; body: string; where: string | null; reply: string | null; isPublic: boolean; at: number; repliedAt: number | null; by: string | null; phone: string | null; team: string | null; repliedBy: string | null;
}
export function DoubtDesk() {
  const { data, reload } = useLoad<{ doubts: DoubtRow[] }>("/api/crew/doubts");
  const now = useClock();
  useEffect(() => {
    const id = window.setInterval(() => !document.hidden && void reload(), 20_000);
    return () => window.clearInterval(id);
  }, [reload]);
  if (!data) return <Loading />;
  const open = data.doubts.filter((d) => !d.repliedAt);
  const done = data.doubts.filter((d) => d.repliedAt);
  return (
    <div className="mx-auto max-w-[760px]">
      <H sub="Oldest first. The student gets an alert when you reply.">Doubts</H>
      {open.length === 0 && <Empty title="All answered">New doubts show up here on their own.</Empty>}
      <ul className="grid grid-cols-1 gap-3">{open.map((d) => <DoubtItem key={d.id} d={d} now={now} reload={reload} />)}</ul>
      {done.length > 0 && (
        <>
          <h2 className="mb-3 mt-8 text-[18px] font-bold">Answered</h2>
          <ul className="grid grid-cols-1 gap-3">{done.map((d) => <DoubtItem key={d.id} d={d} now={now} reload={reload} />)}</ul>
        </>
      )}
    </div>
  );
}
function DoubtItem({ d, now, reload }: { d: DoubtRow; now: number; reload: () => Promise<void> }) {
  const { refresh } = useCrew();
  const { busy, save } = useSave();
  const [reply, setReply] = useState(d.reply ?? "");
  const [isPublic, setPublic] = useState(d.isPublic);
  const [edit, setEdit] = useState(false);
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await save(() => api("/api/crew/doubts", "POST", { id: d.id, reply, isPublic }), "Reply sent")) {
      setEdit(false);
      await Promise.all([reload(), refresh()]);
    }
  };
  return (
    <Card as="li" className="p-4">
      <p className="text-[14px] text-[var(--ink)]/70">
        <strong className={d.category === "mentor" ? "text-[var(--crimson)]" : ""}>{DOUBT_CATEGORIES.find((c) => c.id === d.category)?.label}</strong> · {d.by} · {d.team}
        {now > 0 && ` · ${ago(d.at, now)}`}
      </p>
      <p className="mt-1 whitespace-pre-line text-[17px] font-bold leading-snug [overflow-wrap:anywhere]">{d.body}</p>
      {(d.where || d.phone) && (
        <p className="mt-1.5 text-[15px]">
          {d.where && <>Sitting at <strong>{d.where}</strong>. </>}
          {d.phone && <a href={`tel:${d.phone.replace(/[^\d+]/g, "")}`} className="font-bold underline underline-offset-4">Call {d.phone}</a>}
        </p>
      )}
      {d.reply && !edit ? (
        <>
          <p className="mt-3 whitespace-pre-line rounded-2xl bg-[var(--teal)]/25 px-4 py-3 text-[15px] [overflow-wrap:anywhere]">{d.reply}</p>
          <button type="button" onClick={() => setEdit(true)} className={link}>Edit reply{d.repliedBy && ` by ${d.repliedBy}`}</button>
        </>
      ) : (
        <form onSubmit={send} className="mt-3 grid gap-3">
          <textarea required aria-label="Your reply" rows={2} maxLength={2000} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Write a reply" className={inputClass} />
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex min-h-[44px] items-center gap-3 text-[15px]">
              <input type="checkbox" checked={isPublic} onChange={(e) => setPublic(e.target.checked)} className="h-5 w-5 accent-[var(--sun)]" /> Show to every team, without names
            </label>
            <Btn type="submit" busy={busy}>Send reply</Btn>
          </div>
        </form>
      )}
    </Card>
  );
}

/* ------------------------------------------------------------- notices */
interface NoticeRow {
  id: string; title: string; body: string; urgent: boolean; audience: string; by: string | null; at: number;
}
export function NoticeDesk() {
  const { data, reload } = useLoad<{ notices: NoticeRow[] }>("/api/crew/notices");
  const { busy, save } = useSave();
  const now = useClock();
  const blank = { title: "", body: "", urgent: false, audience: "ALL", team: "", link: "" };
  const [f, setF] = useState(blank);
  const post = async (e: React.FormEvent) => {
    e.preventDefault();
    const { team, ...rest } = f;
    if (await save(() => api("/api/crew/notices", "POST", { ...rest, audience: f.audience === "TEAM" ? team : f.audience }), "Posted to their dashboards")) {
      setF(blank);
      await reload();
    }
  };
  return (
    <div className="grid gap-6 lg:grid-cols-2 lg:items-start">
      <div>
        <H sub="Shows in their Alerts, and on their lock screen if they turned notifications on.">Post a notice</H>
        <Card className="p-5">
          <form onSubmit={post} className="grid gap-4">
            <Field label="Title"><input required maxLength={90} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="Lunch is being served" className={inputClass} /></Field>
            <Field label="Message"><textarea required rows={4} maxLength={2000} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} className={inputClass} /></Field>
            <Field label="Who gets it">
              <select value={f.audience} onChange={(e) => setF({ ...f, audience: e.target.value })} className={inputClass}>
                <option value="ALL">Every team</option>
                {TRACK_OPTIONS.map((t) => <option key={t}>{t}</option>)}
                <option value="TEAM">One team</option>
              </select>
            </Field>
            {f.audience === "TEAM" && <Field label="Team username"><input required value={f.team} onChange={(e) => setF({ ...f, team: e.target.value })} placeholder="CR5-042" className={inputClass} /></Field>}
            <Field label="Link" hint="optional"><input type="url" value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} placeholder="https://" className={inputClass} /></Field>
            <label className="flex min-h-[44px] items-center gap-3 text-[15px] font-bold">
              <input type="checkbox" checked={f.urgent} onChange={(e) => setF({ ...f, urgent: e.target.checked })} className="h-5 w-5 accent-[var(--sun)]" /> Urgent: pin it on their screen until they read it
            </label>
            <Btn type="submit" busy={busy}>Post notice</Btn>
          </form>
        </Card>
      </div>
      <div>
        <H>Posted</H>
        {!data ? <Loading /> : data.notices.length === 0 ? <Empty title="Nothing posted yet">Your first notice will show up here.</Empty> : (
          <ul className="grid grid-cols-1 gap-3">
            {data.notices.map((n) => (
              <Card as="li" key={n.id} className="p-4">
                <p className="text-[14px] text-[var(--ink)]/70">{n.urgent && <strong className="text-[var(--crimson)]">Urgent · </strong>}{n.audience === "ALL" ? "Every team" : n.audience}{now > 0 && ` · ${ago(n.at, now)}`}{n.by && ` · ${n.by}`}</p>
                <p className="mt-0.5 text-[17px] font-bold">{n.title}</p>
                <p className="whitespace-pre-line text-[15px] [overflow-wrap:anywhere]">{n.body}</p>
                <button type="button" disabled={busy} onClick={async () => { if (window.confirm(`Remove “${n.title}” from everyone's dashboard?`) && (await save(() => api("/api/crew/notices", "DELETE", { id: n.id }), "Notice removed"))) await reload(); }} className={link}>Remove</button>
              </Card>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ schedule */
export function ScheduleDesk() {
  const { data, reload } = useLoad<{ items: Slot[] }>("/api/crew/schedule");
  const { busy, save } = useSave();
  const blank = { id: undefined as string | undefined, title: "", body: "", kind: "GENERAL", place: "", audience: "ALL", startsAt: "", endsAt: "" };
  const [f, setF] = useState<typeof blank | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!f) return;
    const typed = PLACES.find((p) => p.short === f.place || p.name === f.place);
    if (await save(() => api("/api/crew/schedule", "PUT", { ...f, place: typed?.id ?? f.place, startsAt: fromField(f.startsAt), endsAt: fromField(f.endsAt) }), "Itinerary updated")) {
      setF(null);
      await reload();
    }
  };
  if (!data) return <Loading />;
  return (
    <div className="mx-auto max-w-[760px]">
      <div className="flex items-start justify-between gap-3">
        <H sub="Changes reach every dashboard within 30 seconds.">Itinerary</H>
        <Btn onClick={() => setF(blank)} className="shrink-0">Add session</Btn>
      </div>
      {data.items.length === 0 ? <Empty title="No sessions yet">Add the opening ceremony first; students see it straight away.</Empty> : (
        <Card className="divide-y divide-[var(--line)] px-4">
          {data.items.map((s) => (
            <div key={s.id} className="flex items-center gap-4 py-3">
              <span className="w-[92px] shrink-0 text-[14px] font-bold tabular-nums">{fmtTime(s.startsAt)}<span className="block font-medium text-[var(--ink)]/65">{fmtDay(s.startsAt)}</span></span>
              <span className="min-w-0 flex-1 border-l-[5px] pl-3" style={{ borderColor: SLOT_KINDS[s.kind]?.color }}>
                <span className="block text-[16px] font-bold leading-snug">{s.title}</span>
                <span className="block text-[14px] text-[var(--ink)]/65">{[placeById(s.place)?.short ?? s.place, s.audience !== "ALL" && s.audience].filter(Boolean).join(" · ")}</span>
              </span>
              <button type="button" className={link} onClick={() => setF({ id: s.id, title: s.title, body: s.body ?? "", kind: s.kind, place: placeById(s.place)?.short ?? s.place ?? "", audience: s.audience, startsAt: toField(s.startsAt), endsAt: toField(s.endsAt) })}>Edit</button>
            </div>
          ))}
        </Card>
      )}
      <Sheet open={f !== null} onClose={() => setF(null)} title={f?.id ? "Edit session" : "New session"}>
        {f && (
          <form onSubmit={submit} className="grid gap-4">
            <Field label="Title"><input required maxLength={100} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} className={inputClass} /></Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Starts" hint="IST"><input required type="datetime-local" value={f.startsAt} onChange={(e) => setF({ ...f, startsAt: e.target.value })} className={inputClass} /></Field>
              <Field label="Ends" hint="optional"><input type="datetime-local" value={f.endsAt} onChange={(e) => setF({ ...f, endsAt: e.target.value })} className={inputClass} /></Field>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Type"><select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value })} className={inputClass}>{Object.entries(SLOT_KINDS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></Field>
              <Field label="For"><select value={f.audience} onChange={(e) => setF({ ...f, audience: e.target.value })} className={inputClass}><option value="ALL">Every team</option>{TRACK_OPTIONS.map((t) => <option key={t}>{t}</option>)}</select></Field>
            </div>
            <Field label="Place" hint="pick one to link it to the map">
              <input list="cr5-places" maxLength={80} value={f.place} onChange={(e) => setF({ ...f, place: e.target.value })} className={inputClass} />
              <datalist id="cr5-places">{PLACES.map((p) => <option key={p.id} value={p.short} />)}</datalist>
            </Field>
            <Field label="Details" hint="optional"><textarea rows={3} maxLength={600} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} className={inputClass} /></Field>
            <Btn type="submit" busy={busy}>Save session</Btn>
            {f.id && <button type="button" className={`${link} text-[var(--crimson)]`} onClick={async () => { if (window.confirm(`Delete “${f.title}”?`) && (await save(() => api("/api/crew/schedule", "DELETE", { id: f.id }), "Session deleted"))) { setF(null); await reload(); } }}>Delete session</button>}
          </form>
        )}
      </Sheet>
    </div>
  );
}

/* --------------------------------------------------------------- teams */
interface TeamRow {
  id: string; code: string; name: string; track: string | null; password: string; members: { name: string; email: string; in: boolean }[];
}
interface Preview {
  teams: number; people: number; problems: string[]; columns: Record<string, string>; sample: { line: number; team: string; name: string; email: string }[]; saved: boolean;
}
const COLUMN_NAMES: Record<string, string> = { teamId: "Team ID", team: "Team", name: "Name", email: "Email", phone: "Phone", college: "College", role: "Captain", track: "Track", hostel: "Hostel", room: "Room", wifiUser: "Wi-Fi user", wifiPassword: "Wi-Fi password" };

/** A finalist login for the organising team, so they can try the whole dashboard themselves. */
function TestTeam() {
  const { say } = useCrew();
  const { data, reload } = useLoad<{ team: { code: string; password: string; members: { name: string; digits: string }[] } | null }>("/api/crew/test-team");
  const { busy, save } = useSave();
  const run = async (method: "POST" | "DELETE", done: string) => {
    if (await save(async () => void (await api("/api/crew/test-team", method)), done)) await reload();
  };
  const t = data?.team;
  return (
    <div>
      <H sub="A finalist login for your own team, to check that everything works. It isn't counted or printed.">Test team</H>
      <Card className="p-5">
        {!data ? <Loading /> : !t ? <Btn tone="sun" className="w-full" busy={busy} onClick={() => run("POST", "Test team ready")}>Make a test team</Btn> : (
          <>
            <p className="font-mono text-[15px] font-bold leading-relaxed">{t.code}<br />{t.password}</p>
            <ul className="mt-2 text-[15px] text-[var(--ink)]/75">
              {t.members.map((m) => <li key={m.name}>{m.name}, last 4 digits {m.digits}</li>)}
            </ul>
            <p className="mt-3 text-[14px] text-[var(--ink)]/70">Sign in with it on another phone or in a private window, so you stay signed in here.</p>
            <Btn tone="sun" className="mt-4 w-full" onClick={async () => say((await copyText(`Code Relay 5.0 test login\n${location.origin}/login\nUsername: ${t.code}\nPassword: ${t.password}\n${t.members.map((m) => `${m.name}: ${m.digits}`).join("\n")}`)) ? "Test login copied" : "Couldn't copy")}>Copy login</Btn>
            <div className="mt-2 flex gap-6">
              <button type="button" disabled={busy} className={link} onClick={() => run("POST", "Test team is fresh again")}>Start fresh</button>
              <button type="button" disabled={busy} className={link} onClick={() => run("DELETE", "Test team removed")}>Remove</button>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}

export function PeopleDesk() {
  const { refresh, say } = useCrew();
  const { data, reload } = useLoad<{ teams: TeamRow[] }>("/api/crew/credentials");
  const { busy, save } = useSave();
  const [csv, setCsv] = useState("");
  const [pre, setPre] = useState<Preview | null>(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [crew, setCrew] = useState({ name: "", email: "" });
  const [made, setMade] = useState<{ email: string; password: string } | null>(null);

  const check = (text: string) => save(async () => setPre(await api<Preview>("/api/crew/import", "POST", { csv: text, save: false })));
  const list = data?.teams.filter((t) => `${t.code} ${t.name} ${t.members.map((m) => m.name).join(" ")}`.toLowerCase().includes(q.toLowerCase())) ?? [];

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start">
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <H sub="One username and password per team.">Team logins</H>
          <Btn className="mb-4" onClick={() => setOpen(true)}>Import finalists</Btn>
        </div>
        {!data ? <Loading /> : data.teams.length === 0 ? <Empty title="No teams yet">Import the finalist list from Unstop. Usernames, passwords and passes are made for you.</Empty> : (
          <>
            <div className="mb-3 grid grid-cols-2 gap-3">
              <a href="/api/crew/credentials?format=csv" className="dash-press grid min-h-[56px] place-items-center rounded-full bg-[var(--sun)] px-4 text-center font-display text-[14px] uppercase">Download list</a>
              <Btn tone="paper" onClick={() => window.print()}>Print team cards</Btn>
            </div>
            <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search teams" aria-label="Search teams" className={`${inputClass} mb-3`} />
            <Card className="divide-y divide-[var(--line)] px-4">
              {list.map((t) => (
                <div key={t.id} className="py-3.5">
                  <div className="flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-[16px] font-bold leading-snug [overflow-wrap:anywhere]">{t.name}</p>
                      <p className="text-[14px] text-[var(--ink)]/70">{t.members.map((m) => m.name + (m.in ? " ✓" : "")).join(", ")}</p>
                      <p className="mt-1.5 font-mono text-[14px] font-bold">{t.code} <span className="font-medium text-[var(--ink)]/50">/</span> {t.password}</p>
                    </div>
                    <button type="button" className={link} onClick={async () => say((await copyText(`Code Relay 5.0 dashboard\n${location.origin}/login\nUsername: ${t.code}\nPassword: ${t.password}`)) ? `${t.code} login copied` : "Couldn't copy", false)}>Copy</button>
                  </div>
                  <button type="button" disabled={busy} className="min-h-[36px] text-[14px] underline underline-offset-4" onClick={async () => { if (window.confirm(`Give ${t.name} a new password? The old one stops working.`) && (await save(() => api("/api/crew/credentials", "POST", { id: t.id }), `New password for ${t.code}`))) await reload(); }}>New password</button>
                </div>
              ))}
              {list.length === 0 && <p className="py-6 text-center text-[15px]">No team matches “{q}”.</p>}
            </Card>
          </>
        )}
      </div>

      <div className="grid gap-6">
        <TestTeam />
        <div>
        <H sub="They can scan passes and answer doubts, nothing else.">Add a volunteer</H>
        <Card className="p-5">
          {made ? (
            <div>
              <p className="text-[15px]">Send this to them now. The password isn&apos;t shown again.</p>
              <p className="mt-3 rounded-2xl bg-[var(--ink)] px-4 py-3 text-[15px] font-bold leading-relaxed text-[var(--cream)] [overflow-wrap:anywhere]">{made.email}<br />{made.password}</p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <Btn tone="sun" onClick={async () => say((await copyText(`Code Relay crew desk\n${location.origin}/login (choose crew sign in)\n${made.email}\n${made.password}`)) ? "Copied" : "Couldn't copy")}>Copy</Btn>
                <Btn tone="paper" onClick={() => setMade(null)}>Done</Btn>
              </div>
            </div>
          ) : (
            <form className="grid gap-4" onSubmit={async (e) => { e.preventDefault(); if (await save(async () => setMade(await api("/api/crew/people", "POST", crew)))) setCrew({ name: "", email: "" }); }}>
              <Field label="Name"><input required value={crew.name} onChange={(e) => setCrew({ ...crew, name: e.target.value })} className={inputClass} /></Field>
              <Field label="Email"><input required type="email" value={crew.email} onChange={(e) => setCrew({ ...crew, email: e.target.value })} className={inputClass} /></Field>
              <Btn type="submit" busy={busy}>Create login</Btn>
              <p className="text-[14px] text-[var(--ink)]/70">Adding the same email again gives them a new password.</p>
            </form>
          )}
        </Card>
        </div>
      </div>

      <Sheet wide open={open} onClose={() => { setOpen(false); setPre(null); }} title="Import finalists">
        <div className="grid gap-4">
          <p className="text-[15px]">Use the Unstop export, or any sheet saved as CSV with <strong>Team name, Name, Email</strong> and, if you have them, Phone, College, Track, Hostel, Room, Wi-Fi username and Wi-Fi password. Import again any time to fill in what&apos;s missing.</p>
          <Field label="CSV file">
            <input type="file" accept=".csv,text/csv" className={inputClass} onChange={async (e) => { const file = e.target.files?.[0]; if (!file) return; const text = await file.text(); setCsv(text); await check(text); }} />
          </Field>
          <details><summary className="min-h-[36px] cursor-pointer text-[15px] font-bold">Or paste the rows</summary>
            <textarea aria-label="CSV rows" rows={5} value={csv} onChange={(e) => { setCsv(e.target.value); setPre(null); }} className={`${inputClass} mt-2 font-mono !text-[14px]`} />
            <Btn tone="paper" className="mt-2" busy={busy} disabled={!csv.trim()} onClick={() => check(csv)}>Check rows</Btn>
          </details>
          {pre && (
            <div className="rounded-xl bg-[var(--paper)] p-4">
              <p className="text-[18px] font-bold">{pre.teams} teams, {pre.people} people</p>
              <p className="mt-1 text-[14px] text-[var(--ink)]/75">Columns found: {Object.keys(pre.columns).map((c) => COLUMN_NAMES[c]).join(", ") || "none"}</p>
              {pre.sample.length > 0 && <ul className="mt-3 text-[14px]">{pre.sample.slice(0, 4).map((r) => <li key={r.line} className="truncate border-t border-[var(--line)] py-1.5"><strong>{r.team}</strong> · {r.name} · {r.email}</li>)}</ul>}
              {pre.problems.length > 0 && (
                <div className="mt-3 rounded-xl bg-[var(--blush)] p-3 text-[14px]">
                  <p className="font-bold">{pre.problems.length} to look at</p>
                  <ul className="mt-1 max-h-[160px] list-disc overflow-y-auto pl-5">{pre.problems.map((p) => <li key={p}>{p}</li>)}</ul>
                </div>
              )}
              <Btn className="mt-4 w-full" busy={busy} disabled={!pre.people} onClick={async () => { let r: Preview | undefined; if (await save(async () => { r = await api<Preview>("/api/crew/import", "POST", { csv, save: true }); })) { say(`Saved ${r!.teams} teams and ${r!.people} people`); setOpen(false); setPre(null); await Promise.all([reload(), refresh()]); } }}>
                Save {pre.people} people
              </Btn>
            </div>
          )}
        </div>
      </Sheet>

      {data && (
        <div className="print-sheet hidden">
          <div className="grid grid-cols-2 gap-[6mm]">
            {list.map((t) => (
              <div key={t.id} className="break-inside-avoid rounded-[5mm] border-2 border-[var(--ink)] p-[6mm]">
                <p className="font-display text-[13pt] !normal-case !leading-tight">{t.name}</p>
                <p className="mt-[2mm] text-[9pt]">{t.members.map((m) => m.name).join(", ")}</p>
                <p className="mt-[4mm] font-mono text-[12pt] font-bold">{t.code}<br />{t.password}</p>
                <p className="mt-[3mm] text-[9pt]">Sign in at {typeof location === "undefined" ? "" : location.host}/login, pick your name, then type the last 4 digits of your phone.</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------------- set-up */
export function InfoDesk() {
  const { data, reload } = useLoad<{ info: FinaleInfo; posters: { id: string; name: string; hint: string; path: string }[] }>("/api/crew/info");
  if (!data) return <Loading />;
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] lg:items-start">
      <InfoForm key={JSON.stringify(data.info)} info={data.info} reload={reload} />
      <div>
        <H sub="Print one for each gate. Students scan it to log themselves in and out.">Gate posters</H>
        <div className="grid grid-cols-2 gap-3">
          {data.posters.map((p) => (
            <Card key={p.id} className="p-3 text-center">
              <div className="aspect-square"><QrPath text={location.origin + p.path} /></div>
              <p className="mt-2 text-[15px] font-bold">{p.name}</p>
            </Card>
          ))}
        </div>
        <Btn tone="sun" className="mt-3 w-full" onClick={() => window.print()}>Print posters</Btn>
        <p className="mt-3 text-[14px] text-[var(--ink)]/70">A photo of a poster works from anywhere, so poster scans are marked “by poster” in the log. Where it matters, keep a volunteer scanning live passes.</p>
        <div className="print-sheet hidden">
          {data.posters.map((p) => (
            <div key={p.id} className="flex h-[270mm] break-after-page flex-col items-center justify-center text-center">
              <p className="text-[18pt] font-bold">Code Relay 5.0</p>
              <p className="mt-[4mm] font-display text-[38pt]">{p.name}</p>
              <div className="my-[10mm] h-[120mm] w-[120mm]"><QrPath text={location.origin + p.path} /></div>
              <p className="text-[20pt] font-bold">Going in or out? Scan here.</p>
              <p className="mt-[3mm] text-[13pt]">Use Scan in your dashboard, or your phone camera.</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function InfoForm({ info, reload }: { info: FinaleInfo; reload: () => Promise<void> }) {
  const { busy, save } = useSave();
  const [f, setF] = useState({
    reportingAt: toField(info.reportingAt), hackStartsAt: toField(info.hackStartsAt), hackEndsAt: toField(info.hackEndsAt), submissionDeadline: toField(info.submissionDeadline),
    venuePlace: info.venuePlace ?? "", venueRoom: info.venueRoom ?? "", wifiName: info.wifiName ?? "", stayNote: info.stayNote ?? "", contacts: info.contacts, faqs: info.faqs,
  });
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const body = { ...f, reportingAt: fromField(f.reportingAt), hackStartsAt: fromField(f.hackStartsAt), hackEndsAt: fromField(f.hackEndsAt), submissionDeadline: fromField(f.submissionDeadline), venuePlace: f.venuePlace || null, venueRoom: f.venueRoom || null, wifiName: f.wifiName || null, stayNote: f.stayNote || null };
    if (await save(() => api("/api/crew/info", "PUT", body), "Saved. Every dashboard updates in 30 seconds.")) await reload();
  };
  const times = [["reportingAt", "Reporting opens"], ["hackStartsAt", "Hacking starts"], ["submissionDeadline", "Submissions close"], ["hackEndsAt", "Hacking ends"]] as const;
  const row = <K extends "contacts" | "faqs">(k: K, i: number, v: Partial<FinaleInfo[K][number]>) => setF({ ...f, [k]: f[k].map((x, j) => (j === i ? { ...x, ...v } : x)) });
  const drop = (k: "contacts" | "faqs", i: number) => setF({ ...f, [k]: f[k].filter((_, j) => j !== i) });
  return (
    <form onSubmit={submit}>
      <H sub="Whatever you leave blank shows as “not announced yet”.">Finale set-up</H>
      <Card className="grid gap-4 p-5 sm:grid-cols-2">
        {times.map(([k, l]) => <Field key={k} label={l} hint="IST"><input type="datetime-local" value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} className={inputClass} /></Field>)}
        <Field label="Hackathon hall"><select value={f.venuePlace} onChange={(e) => setF({ ...f, venuePlace: e.target.value })} className={inputClass}><option value="">Not announced</option>{PLACES.filter((p) => p.at).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
        <Field label="Room" hint="optional"><input value={f.venueRoom} maxLength={80} onChange={(e) => setF({ ...f, venueRoom: e.target.value })} className={inputClass} /></Field>
        <Field label="Wi-Fi network name"><input value={f.wifiName} maxLength={80} onChange={(e) => setF({ ...f, wifiName: e.target.value })} className={inputClass} /></Field>
        <div className="sm:col-span-2"><Field label="Hostel note" hint="bedding, keys, mess timings"><textarea rows={3} maxLength={600} value={f.stayNote} onChange={(e) => setF({ ...f, stayNote: e.target.value })} className={inputClass} /></Field></div>
      </Card>

      <h2 className="mb-3 mt-7 text-[18px] font-bold">Contacts</h2>
      <Card className="grid gap-4 p-5">
        {f.contacts.map((c, i) => (
          <div key={i} className="grid gap-2 border-t border-[var(--line)] pt-4 first:border-t-0 first:pt-0 sm:grid-cols-[1fr_1fr_1fr_auto]">
            <input required aria-label="Name" placeholder="Name" value={c.name} onChange={(e) => row("contacts", i, { name: e.target.value })} className={inputClass} />
            <input aria-label="Role" placeholder="Hostel, medical, travel…" value={c.role} onChange={(e) => row("contacts", i, { role: e.target.value })} className={inputClass} />
            <input required aria-label="Phone" placeholder="Phone" inputMode="tel" value={c.phone} onChange={(e) => row("contacts", i, { phone: e.target.value })} className={inputClass} />
            <button type="button" onClick={() => drop("contacts", i)} className={link}>Remove</button>
          </div>
        ))}
        <Btn type="button" tone="paper" onClick={() => setF({ ...f, contacts: [...f.contacts, { name: "", role: "", phone: "" }] })}>Add a contact</Btn>
      </Card>

      <h2 className="mb-1 mt-7 text-[18px] font-bold">Extra FAQs</h2>
      <p className="mb-3 text-[15px] text-[var(--ink)]/70">These show above the standard ones.</p>
      <Card className="grid gap-4 p-5">
        {f.faqs.map((x, i) => (
          <div key={i} className="grid gap-2 border-t border-[var(--line)] pt-4 first:border-t-0 first:pt-0">
            <input required aria-label="Question" placeholder="Question" value={x.q} onChange={(e) => row("faqs", i, { q: e.target.value })} className={inputClass} />
            <textarea required aria-label="Answer" placeholder="Answer" rows={2} value={x.a} onChange={(e) => row("faqs", i, { a: e.target.value })} className={inputClass} />
            <button type="button" onClick={() => drop("faqs", i)} className={`${link} justify-self-start`}>Remove</button>
          </div>
        ))}
        <Btn type="button" tone="paper" onClick={() => setF({ ...f, faqs: [...f.faqs, { q: "", a: "" }] })}>Add a question</Btn>
      </Card>
      <Btn type="submit" busy={busy} className="sticky bottom-4 mt-5 w-full">Save set-up</Btn>
    </form>
  );
}
