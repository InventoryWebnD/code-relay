"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { GATES, type GateId } from "@/data/finale";
import type { PersonView } from "@/lib/relay/types";
import Scanner from "@/components/dash/Scanner";
import { Icon } from "@/components/dash/icons";
import { api, ApiError, fmtTime } from "@/components/dash/store";
import { Btn, Card, Field, inputClass } from "@/components/dash/ui";
import { useCrew } from "./context";

type Result = { person: PersonView; needsCheckIn: boolean; scan: { id: string; gate: string; direction: "IN" | "OUT"; at: number; repeated: boolean } | null };
type Mode = "AUTO" | "IN" | "OUT";

/** a short tone, so the volunteer can keep their eyes on the queue */
function beep(good: boolean) {
  try {
    const ac = new AudioContext();
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.frequency.value = good ? 880 : 200;
    g.gain.value = 0.12;
    o.connect(g).connect(ac.destination);
    o.start();
    o.stop(ac.currentTime + (good ? 0.12 : 0.35));
    o.onended = () => void ac.close();
  } catch {
    /* sound is a bonus */
  }
  navigator.vibrate?.(good ? 60 : [80, 60, 80]);
}

export default function GateDesk() {
  const { say, refresh } = useCrew();
  const [gate, setGate] = useState<GateId>("campus");
  const [mode, setMode] = useState<Mode>("AUTO");
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [q, setQ] = useState("");
  const [people, setPeople] = useState<PersonView[]>([]);
  const last = useRef({ text: "", at: 0 });
  const working = useRef(false);

  useEffect(() => {
    const load = () => {
      const g = localStorage.getItem("cr5-crew-gate");
      if (GATES.some((x) => x.id === g)) setGate(g as GateId);
    };
    load();
  }, []);

  const send = useCallback(
    async (body: { token?: string; passCode?: string; action: Mode | "CHECKIN" | "LOOKUP" }) => {
      if (working.current) return;
      working.current = true;
      setBusy(true);
      setError(null);
      try {
        const r = await api<Result>("/api/crew/scan", "POST", { gate, ...body });
        setResult(r);
        beep(true);
        void refresh();
      } catch (e) {
        setResult(null);
        setError((e as ApiError).message);
        beep(false);
      }
      working.current = false;
      setBusy(false);
    },
    [gate, refresh],
  );

  const onText = useCallback(
    (text: string) => {
      const now = performance.now();
      // the camera reads the same code many times a second
      if (text === last.current.text && now - last.current.at < 6000) return;
      last.current = { text, at: now };
      void send({ token: text, action: mode });
    },
    [send, mode],
  );

  useEffect(() => {
    const id = window.setTimeout(async () => {
      if (q.trim().length < 2) return setPeople([]);
      try {
        setPeople((await api<{ people: PersonView[] }>(`/api/crew/people?q=${encodeURIComponent(q.trim())}`)).people);
      } catch (e) {
        say((e as ApiError).message, true);
      }
    }, 250);
    return () => window.clearTimeout(id);
  }, [q, say]);

  const undo = async () => {
    if (!result?.scan) return;
    try {
      await api("/api/crew/scan", "DELETE", { id: result.scan.id });
      say("Scan undone");
      setResult(null);
      void refresh();
    } catch (e) {
      say((e as ApiError).message, true);
    }
  };

  const next = () => {
    setResult(null);
    setError(null);
  };

  return (
    <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
      <div>
        <div role="group" aria-label="Which gate" className="mb-3 grid grid-cols-2 gap-2">
          {GATES.map((g) => (
            <button key={g.id} type="button" aria-pressed={gate === g.id} onClick={() => { setGate(g.id); localStorage.setItem("cr5-crew-gate", g.id); }} className={`dash-press min-h-[50px] rounded-2xl border-2 border-[var(--ink)] px-2 text-[15px] font-bold ${gate === g.id ? "bg-[var(--ink)] text-[var(--cream)]" : "bg-[var(--paper)]"}`}>
              {g.name}
            </button>
          ))}
        </div>
        <div role="group" aria-label="Direction" className="mb-3 grid grid-cols-3 rounded-2xl border-2 border-[var(--ink)] bg-[var(--paper)] p-1">
          {([["AUTO", "Auto"], ["IN", "Entry only"], ["OUT", "Exit only"]] as const).map(([m, l]) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => setMode(m)} className={`min-h-[44px] rounded-xl text-[15px] font-bold ${mode === m ? "bg-[var(--sun)]" : ""}`}>
              {l}
            </button>
          ))}
        </div>

        {result ? (
          <PersonCard r={result} busy={busy} onAction={(action) => send({ passCode: result.person.passCode, action })} onUndo={undo} onNext={next} />
        ) : (
          <>
            <Scanner onText={onText} paused={busy} />
            {error && (
              <p role="alert" className="mt-3 rounded-2xl border-2 border-[var(--ink)] bg-[var(--crimson)] px-4 py-3 text-[17px] font-bold text-[var(--cream)]">
                {error}
              </p>
            )}
          </>
        )}
      </div>

      <Card className="p-5">
        <h2 className="text-[17px] font-bold">Phone dead? Find them</h2>
        <p className="mt-1 text-[14px] text-[var(--ink)]/70">Check their college ID before you let them through.</p>
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name, team, phone or CR5-042" aria-label="Find a finalist" className={`${inputClass} mt-3`} />
        <ul className="mt-2 divide-y-2 divide-[var(--ink)]/10">
          {people.map((p) => (
            <li key={p.passCode}>
              <button type="button" onClick={() => { void send({ passCode: p.passCode, action: "LOOKUP" }); window.scrollTo({ top: 0, behavior: "smooth" }); }} className="flex min-h-[60px] w-full items-center gap-3 py-2 text-left">
                <Photo p={p} className="h-11 w-11 rounded-xl text-[13px]" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[16px] font-bold">{p.name}</span>
                  <span className="block truncate text-[14px] text-[var(--ink)]/65">{p.passCode} · {p.team}</span>
                </span>
                <Icon name="next" className="h-5 w-5 shrink-0" />
              </button>
            </li>
          ))}
        </ul>
        {q.trim().length > 1 && people.length === 0 && <p className="mt-3 text-[15px] text-[var(--ink)]/70">Nobody matches “{q}”.</p>}
      </Card>
    </div>
  );
}

function Photo({ p, className }: { p: PersonView; className: string }) {
  return (
    <span className={`grid shrink-0 place-items-center overflow-hidden border-2 border-[var(--ink)] bg-[var(--sun)] font-display text-[var(--ink)] ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {p.photo ? <img src={p.photo} alt={p.name} className="h-full w-full object-cover" /> : p.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("")}
    </span>
  );
}

function PersonCard({ r, busy, onAction, onUndo, onNext }: { r: Result; busy: boolean; onAction: (a: Mode | "CHECKIN") => void; onUndo: () => void; onNext: () => void }) {
  const { admin } = useCrew();
  const { person: p, scan } = r;
  const head = scan ? (scan.direction === "IN" ? "bg-[#1e7d52] text-white" : "bg-[var(--navy)] text-[var(--cream)]") : r.needsCheckIn ? "bg-[var(--sun)]" : "bg-[var(--teal)]";
  const title = scan ? (scan.direction === "IN" ? "Let them in" : "Going out") : r.needsCheckIn ? "First visit: check them in" : "Found";
  return (
    <div className="overflow-hidden rounded-[24px] border-2 border-[var(--ink)] bg-[var(--paper)] shadow-[0_6px_0_0_var(--ink)]" aria-live="polite">
      <div className={`flex items-center gap-3 px-5 py-4 ${head}`}>
        <Icon name={scan ? (scan.direction === "IN" ? "in" : "out") : r.needsCheckIn ? "pass" : "check"} className="h-7 w-7" />
        <p className="flex-1 font-display text-[21px] !normal-case !leading-tight">{title}</p>
        {scan && <span className="text-[14px] font-bold">{scan.repeated ? "Already scanned" : fmtTime(scan.at)}</span>}
      </div>
      <div className="flex gap-4 p-5">
        <Photo p={p} className="h-[132px] w-[108px] rounded-2xl text-[28px]" />
        <div className="min-w-0 flex-1">
          <p className="text-[22px] font-bold leading-tight [overflow-wrap:anywhere]">{p.name}</p>
          <p className="mt-1 text-[15px]">{p.college ?? "College not in our list"}</p>
          <p className="mt-2 text-[15px] font-bold [overflow-wrap:anywhere]">{p.team}</p>
          <p className="font-mono text-[14px]">{p.passCode}</p>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-3 border-t-2 border-[var(--ink)]/10 px-5 py-4 text-[15px]">
        <div><dt className="text-[13px] text-[var(--ink)]/65">Hostel</dt><dd className="font-bold">{[p.hostel, p.room].filter(Boolean).join(", ") || "Not allotted"}</dd></div>
        <div><dt className="text-[13px] text-[var(--ink)]/65">Right now</dt><dd className="font-bold">{!p.checkedIn ? "Not checked in" : p.inVenue ? "In the hall" : p.onCampus ? "On campus" : "Off campus"}</dd></div>
      </dl>
      <div className="grid gap-3 border-t-2 border-[var(--ink)]/10 p-5">
        {r.needsCheckIn ? (
          <>
            <p className="text-[15px]">Does the face match the college ID{p.photo ? " and this photo" : ""}? Then check them in.</p>
            <Btn busy={busy} onClick={() => onAction("CHECKIN")}>ID matches. Check in</Btn>
          </>
        ) : (
          !scan && (
            <div className="grid grid-cols-2 gap-3">
              <Btn tone="teal" disabled={busy} onClick={() => onAction("IN")}>Log entry</Btn>
              <Btn tone="paper" disabled={busy} onClick={() => onAction("OUT")}>Log exit</Btn>
            </div>
          )
        )}
        {admin && !scan && !r.needsCheckIn && <StayForm p={p} />}
        <Btn tone={scan ? "sun" : "paper"} onClick={onNext}>{scan ? "Next person" : "Cancel"}</Btn>
        {scan && !scan.repeated && (
          <button type="button" onClick={onUndo} className="min-h-[44px] text-[15px] font-bold underline underline-offset-4">
            Wrong? Undo this scan
          </button>
        )}
      </div>
    </div>
  );
}

/** Organisers: change one finalist's room or Wi-Fi without a new import. Blank fields stay as they are. */
function StayForm({ p }: { p: PersonView }) {
  const { say } = useCrew();
  const [f, setF] = useState({ hostel: p.hostel ?? "", room: p.room ?? "", wifiUser: "", wifiPassword: "" });
  const save = async (extra?: { resetPhoto: true }) => {
    const filled = Object.fromEntries(Object.entries(f).filter(([, v]) => v.trim()));
    try {
      await api("/api/crew/people", "PATCH", { passCode: p.passCode, ...(extra ?? filled) });
      say(extra ? "Photo cleared. They can add a new one." : "Saved to their dashboard");
    } catch (e) {
      say((e as ApiError).message, true);
    }
  };
  return (
    <details className="rounded-2xl border-2 border-[var(--ink)]/20 px-4 py-2">
      <summary className="flex min-h-[40px] cursor-pointer items-center text-[15px] font-bold">Change stay or photo</summary>
      <form className="grid gap-3 pb-3 pt-2" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        {([["hostel", "Hostel"], ["room", "Room"], ["wifiUser", "New Wi-Fi username"], ["wifiPassword", "New Wi-Fi password"]] as const).map(([k, l]) => (
          <Field key={k} label={l}><input value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} className={inputClass} /></Field>
        ))}
        <Btn type="submit" tone="sun">Save stay</Btn>
        {p.photo && <button type="button" onClick={() => void save({ resetPhoto: true })} className="min-h-[44px] text-[15px] font-bold underline underline-offset-4">Clear their photo</button>}
      </form>
    </details>
  );
}
