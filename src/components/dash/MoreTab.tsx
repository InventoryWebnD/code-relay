"use client";

import { useEffect, useState } from "react";
import { signOut } from "next-auth/react";
import { EVENT, PARTNERS_CR5, TITLE_SPONSOR } from "@/data/cr5";
import { CAMPUS_URL, directionsUrl, placeByName } from "@/data/campus";
import { DOUBT_CATEGORIES, FINALE_FAQS, PACKING } from "@/data/finale";
import { WebbySprite } from "@/components/world/Webby";
import type { DoubtView, Entry } from "@/lib/relay/types";
import { Icon } from "./icons";
import { api, ApiError, ago, CACHE_KEY, fmtDay, fmtTime, useDash, useNow } from "./store";
import { Btn, Card, copyText, CopyRow, Empty, Field, inputClass, Title } from "./ui";

export function unreadCount(d: ReturnType<typeof useDash>["data"]) {
  const since = d.pass.noticesReadAt;
  return d.notices.filter((n) => n.at > since).length + d.doubts.filter((x) => x.mine && (x.repliedAt ?? 0) > since).length;
}

const Back = () => {
  const { go } = useDash();
  return (
    <button type="button" onClick={() => go("more")} className="mb-2 -ml-2 flex min-h-[44px] items-center gap-1 px-2 text-[15px] font-bold">
      <Icon name="back" className="h-5 w-5" /> More
    </button>
  );
};

/* ---------------------------------------------------------------- menu */
export function MoreMenu() {
  const { data, go } = useDash();
  const unread = unreadCount(data);
  const open = data.doubts.filter((d) => d.mine && !d.repliedAt).length;
  const big = [
    { id: "alerts", icon: "bell", title: "Alerts", sub: unread ? `${unread} new` : "All read", tone: "bg-[var(--crimson)] text-[var(--cream)]" },
    { id: "ask", icon: "ask", title: "Ask", sub: open ? `${open} waiting for an answer` : "Doubts and mentor help", tone: "bg-[var(--sun)]" },
    { id: "team", icon: "rocket", title: "Team & project", sub: data.entry?.submittedAt ? "Submitted" : data.entry ? "Draft saved" : "Not started", tone: "bg-[var(--teal)]" },
    { id: "stay", icon: "bed", title: "Hostel & Wi-Fi", sub: data.pass.hostel ? [data.pass.hostel, data.pass.room].filter(Boolean).join(", ") : "Not allotted yet", tone: "bg-[var(--blush)]" },
  ];
  const rows = [
    { id: "contacts", icon: "phone", title: "Contacts", sub: "Call the crew or emergency services" },
    { id: "faqs", icon: "help", title: "FAQs", sub: "Quick answers" },
    { id: "ready", icon: "bag", title: "Before you come", sub: "Reaching campus and what to pack" },
    { id: "partners", icon: "star", title: "Partners", sub: "Star TrueForge, explore Soulverse" },
    { id: "settings", icon: "settings", title: "Settings", sub: "Notifications, home screen, sign out" },
  ];
  return (
    <div className="mx-auto max-w-[760px]">
      <Title>More</Title>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {big.map((b) => (
          <button key={b.id} type="button" onClick={() => go(b.id)} className={`dash-press flex min-h-[136px] flex-col justify-between rounded-[22px] border-2 border-[var(--ink)] p-4 text-left ${b.tone}`}>
            <Icon name={b.icon} className="h-7 w-7" />
            <span>
              <span className="block text-[17px] font-bold leading-tight">{b.title}</span>
              <span className="mt-0.5 block text-[14px] leading-snug opacity-80">{b.sub}</span>
            </span>
          </button>
        ))}
      </div>
      <Card className="mt-4 divide-y-2 divide-[var(--ink)]/10 px-4">
        {rows.map((r) => (
          <button key={r.id} type="button" onClick={() => go(r.id)} className="flex min-h-[68px] w-full items-center gap-4 py-3 text-left">
            <Icon name={r.icon} className="h-6 w-6 shrink-0 text-[var(--crimson)]" />
            <span className="min-w-0 flex-1">
              <span className="block text-[16px] font-bold">{r.title}</span>
              <span className="block text-[14px] text-[var(--ink)]/65">{r.sub}</span>
            </span>
            <Icon name="next" className="h-5 w-5 shrink-0" />
          </button>
        ))}
      </Card>
      {data.crew && (
        <a href="/crew" className="mt-4 flex min-h-[50px] items-center justify-center rounded-2xl border-2 border-[var(--ink)] bg-[var(--ink)] font-bold text-[var(--cream)]">
          Open the crew desk
        </a>
      )}
    </div>
  );
}

/* -------------------------------------------------------------- alerts */
export function Alerts() {
  const { data, preview, patch, now, go } = useDash();
  const [since] = useState(data.pass.noticesReadAt);
  useEffect(() => {
    const read = async () => {
      if (!unreadCount(data)) return;
      if (!preview) await api("/api/me/read", "POST").catch(() => {});
      patch((d) => ({ ...d, pass: { ...d.pass, noticesReadAt: now() } }));
    };
    const id = window.setTimeout(read, 900);
    return () => window.clearTimeout(id);
  }, [data, preview, patch, now]);

  const t = now();
  const items = [
    ...data.notices.map((n) => ({ id: n.id, at: n.at, title: n.title, body: n.body, urgent: n.urgent, link: n.link, tag: n.forTeam ? "Just for your team" : null, ask: false })),
    ...data.doubts.filter((d) => d.mine && d.repliedAt).map((d) => ({ id: d.id, at: d.repliedAt!, title: "Your doubt has an answer", body: d.reply ?? "", urgent: false, link: null, tag: `“${d.body.slice(0, 60)}${d.body.length > 60 ? "…" : ""}”`, ask: true })),
  ].sort((a, b) => b.at - a.at);

  return (
    <div className="mx-auto max-w-[680px]">
      <Back />
      <Title sub="Every update from the crew lands here.">Alerts</Title>
      <PushCard />
      {items.length === 0 ? (
        <Empty title="No alerts yet">When the crew posts something, you&apos;ll see it here.</Empty>
      ) : (
        <ul className="grid grid-cols-1 gap-3">
          {items.map((n) => (
            <li key={n.id} className={`rounded-[22px] border-2 border-[var(--ink)] p-4 ${n.urgent ? "bg-[var(--crimson)] text-[var(--cream)]" : "bg-[var(--paper)]"}`}>
              <p className="flex items-center gap-2 text-[13px] opacity-75">
                {n.at > since && <span className={`h-2.5 w-2.5 rounded-full ${n.urgent ? "bg-[var(--sun)]" : "bg-[var(--crimson)]"}`} aria-label="New" />}
                {n.urgent && <strong>Urgent</strong>}
                <span className="shrink-0">{ago(n.at, t)}</span>
                {n.tag && <span className="min-w-0 truncate">· {n.tag}</span>}
              </p>
              <h2 className="mt-1 text-[18px] font-bold leading-snug">{n.title}</h2>
              <p className="mt-1 whitespace-pre-line text-[15px] leading-relaxed opacity-90 [overflow-wrap:anywhere]">{n.body}</p>
              {n.link && (
                <a href={n.link} target="_blank" rel="noreferrer" className="mt-2 inline-flex min-h-[44px] items-center font-bold underline underline-offset-4">
                  Open link ↗
                </a>
              )}
              {n.ask && (
                <button type="button" onClick={() => go("ask")} className="mt-1 min-h-[44px] font-bold underline underline-offset-4">
                  See the full answer
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- push */
const VAPID = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const keyBytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
type PushState = "checking" | "on" | "off" | "blocked" | "install" | "none";

function usePush() {
  const { preview, toast } = useDash();
  const [state, setState] = useState<PushState>("checking");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const check = async () => {
      if (preview || !VAPID) return setState("none");
      if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
        // iPhones only offer push to sites added to the home screen
        return setState(/iPhone|iPad/.test(navigator.userAgent) ? "install" : "none");
      }
      if (Notification.permission === "denied") return setState("blocked");
      const reg = await navigator.serviceWorker.getRegistration("/");
      setState((await reg?.pushManager.getSubscription()) ? "on" : "off");
    };
    void check();
  }, [preview]);

  const toggle = async () => {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
      await navigator.serviceWorker.ready;
      const old = await reg.pushManager.getSubscription();
      if (state === "on" && old) {
        await api("/api/me/push", "DELETE", { endpoint: old.endpoint });
        await old.unsubscribe();
        setState("off");
      } else {
        if ((await Notification.requestPermission()) !== "granted") setState(Notification.permission === "denied" ? "blocked" : "off");
        else {
          const sub = old ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(VAPID!) }));
          await api("/api/me/push", "POST", sub.toJSON());
          setState("on");
          toast("Notifications are on for this phone", "good");
        }
      }
    } catch (e) {
      toast(e instanceof ApiError ? e.message : "Couldn't change notifications on this phone.", "bad");
    }
    setBusy(false);
  };
  return { state, busy, toggle };
}

function PushCard() {
  const { state, busy, toggle } = usePush();
  if (state !== "off" && state !== "install") return null;
  return (
    <Card className="mb-4 flex items-center gap-4 bg-[var(--sun)] p-4">
      <Icon name="bell" className="h-7 w-7 shrink-0" />
      <p className="flex-1 text-[15px] leading-snug">{state === "off" ? "Get these on your lock screen, even when the dashboard is closed." : "On iPhone, add this page to your home screen first. Then you can turn on notifications."}</p>
      {state === "off" && (
        <button type="button" disabled={busy} onClick={toggle} className="dash-press min-h-[44px] shrink-0 rounded-xl border-2 border-[var(--ink)] bg-[var(--ink)] px-4 font-bold text-[var(--cream)]">
          {busy ? "…" : "Turn on"}
        </button>
      )}
    </Card>
  );
}

/* ----------------------------------------------------------------- ask */
export function Ask() {
  const { data, preview, patch, refresh, toast, now } = useDash();
  const [category, setCategory] = useState<string>("mentor");
  const [body, setBody] = useState("");
  const [where, setWhere] = useState("");
  const [busy, setBusy] = useState(false);
  const t = now();
  const mine = data.doubts.filter((d) => d.mine);
  const others = data.doubts.filter((d) => !d.mine);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      if (preview) patch((d) => ({ ...d, doubts: [{ id: String(now()), category, body, where: where || null, reply: null, at: now(), repliedAt: null, mine: true, by: "You" }, ...d.doubts] }));
      else {
        await api("/api/me/doubts", "POST", { category, body, where });
        await refresh();
      }
      setBody("");
      toast("Sent to the crew. You'll get an alert when they answer.", "good");
    } catch (err) {
      toast((err as ApiError).message, "bad");
    }
    setBusy(false);
  };

  return (
    <div className="mx-auto max-w-[680px]">
      <Back />
      <Title sub="It goes straight to the crew desk.">Ask anything</Title>
      <Card className="p-4 sm:p-5">
        <form onSubmit={send} className="grid gap-4">
          <div role="radiogroup" aria-label="What is it about?" className="flex flex-wrap gap-2">
            {DOUBT_CATEGORIES.map((c) => (
              <button key={c.id} type="button" role="radio" aria-checked={category === c.id} onClick={() => setCategory(c.id)} className={`dash-press min-h-[42px] rounded-full border-2 border-[var(--ink)] px-4 text-[14px] font-bold ${category === c.id ? "bg-[var(--ink)] text-[var(--cream)]" : ""}`}>
                {c.label}
              </button>
            ))}
          </div>
          <Field label="Your doubt">
            <textarea required minLength={5} maxLength={1000} rows={4} value={body} onChange={(e) => setBody(e.target.value)} placeholder={DOUBT_CATEGORIES.find((c) => c.id === category)?.hint} className={inputClass} />
          </Field>
          {category === "mentor" && (
            <Field label="Where are you sitting?" hint="optional">
              <input maxLength={80} value={where} onChange={(e) => setWhere(e.target.value)} placeholder="Row 3, near the window" className={inputClass} />
            </Field>
          )}
          <Btn type="submit" busy={busy} disabled={body.trim().length < 5}>
            Send to the crew
          </Btn>
        </form>
      </Card>
      {mine.length > 0 && <DoubtList title="Your team's doubts" items={mine} t={t} />}
      {others.length > 0 && <DoubtList title="Asked by other teams" items={others} t={t} />}
    </div>
  );
}

function DoubtList({ title, items, t }: { title: string; items: DoubtView[]; t: number }) {
  return (
    <section className="mt-7">
      <h2 className="mb-3 text-[18px] font-bold">{title}</h2>
      <ul className="grid gap-3">
        {items.map((d) => (
          <Card as="li" key={d.id} className="p-4">
            <p className="text-[13px] text-[var(--ink)]/65">
              {DOUBT_CATEGORIES.find((c) => c.id === d.category)?.label} · {d.by} · {ago(d.at, t)}
            </p>
            <p className="mt-1 whitespace-pre-line text-[16px] font-bold leading-snug [overflow-wrap:anywhere]">{d.body}</p>
            {d.reply ? (
              <p className="mt-3 whitespace-pre-line rounded-2xl bg-[var(--teal)]/25 px-4 py-3 text-[15px] leading-relaxed [overflow-wrap:anywhere]">{d.reply}</p>
            ) : (
              <p className="mt-2 flex items-center gap-2 text-[14px] font-semibold text-[var(--crimson)]">
                <span className="h-2 w-2 rounded-full bg-current pulse-dot" /> Waiting for the crew
              </p>
            )}
          </Card>
        ))}
      </ul>
    </section>
  );
}

/* ---------------------------------------------------------------- team */
const LINKS = [
  { key: "repoUrl", label: "GitHub repo", hint: "needed to submit", ph: "github.com/your-team/project" },
  { key: "liveUrl", label: "Live demo", hint: "optional", ph: "your-project.vercel.app" },
  { key: "videoUrl", label: "Demo video", hint: "optional", ph: "youtu.be/…" },
  { key: "deckUrl", label: "Slides", hint: "optional", ph: "Link to your deck" },
] as const;

export function TeamPage() {
  const { data, preview, patch, refresh, toast } = useDash();
  const now = useNow(30_000);
  const blank = { title: "", summary: "", repoUrl: "", liveUrl: "", videoUrl: "", deckUrl: "" };
  const from = (e: Entry | null) => (e ? { title: e.title, summary: e.summary, repoUrl: e.repoUrl ?? "", liveUrl: e.liveUrl ?? "", videoUrl: e.videoUrl ?? "", deckUrl: e.deckUrl ?? "" } : blank);
  const [form, setForm] = useState(() => from(data.entry));
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState<"save" | "submit" | null>(null);
  const [version, setVersion] = useState(data.entry?.updatedAt);
  // a teammate saved while this page was open, and nothing here is unsaved: show theirs
  if (data.entry?.updatedAt !== version) {
    setVersion(data.entry?.updatedAt);
    if (!dirty) setForm(from(data.entry));
  }
  const due = data.info.submissionDeadline ? Date.parse(data.info.submissionDeadline) : null;
  const closed = due !== null && now > due;
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setDirty(true);
  };

  const save = async (submit: boolean) => {
    setBusy(submit ? "submit" : "save");
    try {
      if (preview) patch((d) => ({ ...d, entry: { ...form, submittedAt: submit ? now : (d.entry?.submittedAt ?? null), updatedAt: now, updatedBy: "You" } }));
      else {
        await api("/api/me/entry", "PUT", { ...form, submit });
        await refresh();
      }
      setDirty(false);
      toast(submit ? "Submitted! You can still edit until submissions close." : "Saved for the whole team", "good");
    } catch (e) {
      toast((e as ApiError).message, "bad");
    }
    setBusy(null);
  };

  return (
    <div className="mx-auto max-w-[680px]">
      <Back />
      <Title sub={[data.team.code, data.team.track].filter(Boolean).join(" · ")}>{data.team.name}</Title>
      <Card className="divide-y-2 divide-[var(--ink)]/10 px-4">
        {data.team.members.map((m) => (
          <div key={m.id} className="flex min-h-[68px] items-center gap-3 py-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border-2 border-[var(--ink)] bg-[var(--sun)] font-display text-[14px]">{m.name[0]}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[16px] font-bold">
                {m.name}
                {m.id === data.you.id && " (you)"}
              </span>
              <span className="block truncate text-[14px] text-[var(--ink)]/65">
                {m.captain ? "Captain · " : ""}
                {!m.checkedIn ? "Not checked in" : m.onCampus ? "On campus" : "Off campus"}
              </span>
            </span>
            {m.phone && m.id !== data.you.id && (
              <a href={`tel:${m.phone.replace(/[^\d+]/g, "")}`} aria-label={`Call ${m.name}`} className="dash-press grid h-11 w-11 shrink-0 place-items-center rounded-xl border-2 border-[var(--ink)]">
                <Icon name="phone" className="h-5 w-5" />
              </a>
            )}
          </div>
        ))}
      </Card>

      <h2 className="mb-1 mt-8 font-display text-[22px] !normal-case">Your project</h2>
      <p className="mb-4 text-[15px] text-[var(--ink)]/70">
        {closed ? "Submissions have closed." : due ? `Submissions close ${fmtDay(due)}, ${fmtTime(due)}.` : "Save as you go. The closing time will show up here."}
        {data.entry && ` Last saved${data.entry.updatedBy ? ` by ${data.entry.updatedBy}` : ""}, ${ago(data.entry.updatedAt, now)}.`}
      </p>
      {data.entry?.submittedAt && (
        <p className="mb-4 flex items-center gap-2 rounded-2xl border-2 border-[var(--ink)] bg-[#1e7d52] px-4 py-3 text-[15px] font-bold text-white">
          <Icon name="check" className="h-5 w-5" /> Submitted {fmtDay(data.entry.submittedAt)}, {fmtTime(data.entry.submittedAt)}
        </p>
      )}
      <Card className="p-4 sm:p-5">
        <fieldset disabled={closed} className="grid gap-4 disabled:opacity-60">
          <Field label="Project name">
            <input value={form.title} onChange={set("title")} maxLength={100} className={inputClass} />
          </Field>
          <Field label="What does it do?">
            <textarea value={form.summary} onChange={set("summary")} rows={4} maxLength={1500} placeholder="The problem, who it's for, and how you solved it" className={inputClass} />
          </Field>
          {LINKS.map((l) => (
            <Field key={l.key} label={l.label} hint={l.hint}>
              <input value={form[l.key]} onChange={set(l.key)} placeholder={l.ph} inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} maxLength={400} className={inputClass} />
            </Field>
          ))}
          <div className="grid gap-3 sm:grid-cols-2">
            <Btn type="button" tone="paper" busy={busy === "save"} disabled={busy !== null || form.title.trim().length < 2} onClick={() => save(false)}>
              Save
            </Btn>
            <Btn type="button" busy={busy === "submit"} disabled={busy !== null || form.title.trim().length < 2} onClick={() => save(true)}>
              {data.entry?.submittedAt ? "Submit again" : "Submit project"}
            </Btn>
          </div>
        </fieldset>
      </Card>
    </div>
  );
}

/* ---------------------------------------------------------------- stay */
export function Stay() {
  const { data, go } = useDash();
  const { pass, info } = data;
  const place = placeByName(pass.hostel);
  return (
    <div className="mx-auto max-w-[680px]">
      <Back />
      <Title>Hostel &amp; Wi-Fi</Title>
      <Card className="p-5">
        <p className="text-[14px] text-[var(--ink)]/65">Your hostel</p>
        <p className="mt-1 font-display text-[24px] !normal-case !leading-tight">{pass.hostel ?? "Not allotted yet"}</p>
        <p className="mt-1 text-[16px]">{pass.room ? <>Room <strong>{pass.room}</strong></> : "You'll get an alert when rooms are allotted."}</p>
        {place && (
          <div className="mt-4 grid grid-cols-2 gap-3">
            <Btn tone="paper" onClick={() => go(`map/${place.id}`)}>
              On the map
            </Btn>
            <a href={directionsUrl(place)} target="_blank" rel="noreferrer" className="dash-press grid min-h-[50px] place-items-center rounded-2xl border-2 border-[var(--ink)] bg-[var(--sun)] font-bold">
              Directions
            </a>
          </div>
        )}
        {info.stayNote && <p className="mt-4 whitespace-pre-line border-t-2 border-[var(--ink)]/10 pt-4 text-[15px] leading-relaxed">{info.stayNote}</p>}
      </Card>
      <Card className="mt-4 px-5 py-2">
        <CopyRow label="Wi-Fi network" value={info.wifiName ?? null} />
        <CopyRow label="Wi-Fi username" value={pass.wifiUser} />
        <CopyRow label="Wi-Fi password" value={pass.wifiPassword} secret />
      </Card>
      <p className="mt-3 text-[14px] text-[var(--ink)]/70">The Wi-Fi login is yours alone. Anything done with it is linked to your name.</p>
      <Btn tone="paper" className="mt-5 w-full" onClick={() => go("ask")}>
        Something wrong with your room? Ask the crew
      </Btn>
    </div>
  );
}

/* ------------------------------------------------------------ contacts */
export function Contacts() {
  const { data } = useDash();
  const urgent = [
    { name: "Sanjeevan Health Centre", role: "On campus", phone: "0674-7139200" },
    { name: "Ambulance", role: "Medical emergency, all of Odisha", phone: "108" },
    { name: "Emergency helpline", role: "Police, fire, ambulance", phone: "112" },
  ];
  const Row = ({ c, hot }: { c: { name: string; role: string; phone: string }; hot?: boolean }) => (
    <li className="flex min-h-[72px] items-center gap-3 py-3">
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-bold leading-tight">{c.name}</span>
        <span className="block text-[14px] opacity-75">{c.role}</span>
      </span>
      <a href={`tel:${c.phone.replace(/[^\d+]/g, "")}`} className={`dash-press flex min-h-[46px] items-center gap-2 rounded-xl border-2 border-[var(--ink)] px-4 text-[15px] font-bold tabular-nums ${hot ? "bg-[var(--cream)] text-[var(--ink)]" : "bg-[var(--sun)]"}`}>
        <Icon name="phone" className="h-4 w-4" /> {hot ? c.phone : "Call"}
      </a>
    </li>
  );
  return (
    <div className="mx-auto max-w-[680px]">
      <Back />
      <Title sub="One tap to call.">Contacts</Title>
      <Card className="bg-[var(--crimson)] px-5 text-[var(--cream)]">
        <ul className="divide-y-2 divide-[var(--cream)]/15">
          {urgent.map((c) => (
            <Row key={c.phone} c={c} hot />
          ))}
        </ul>
      </Card>
      <Card className="mt-4 px-5">
        <ul className="divide-y-2 divide-[var(--ink)]/10">
          {data.info.contacts.map((c) => (
            <Row key={c.name + c.phone} c={c} />
          ))}
        </ul>
      </Card>
      <a href={EVENT.contact.discordUrl} target="_blank" rel="noreferrer" className="dash-press mt-4 flex min-h-[50px] items-center justify-center rounded-2xl border-2 border-[var(--ink)] bg-[var(--paper)] font-bold">
        Join the participants&apos; Discord ↗
      </a>
    </div>
  );
}

/* ---------------------------------------------------------------- faqs */
export function Faqs() {
  const { data, go } = useDash();
  return (
    <div className="mx-auto max-w-[680px]">
      <Back />
      <Title>FAQs</Title>
      <div className="grid gap-3">
        {[...data.info.faqs, ...FINALE_FAQS].map((f) => (
          <details key={f.q} className="group rounded-[22px] border-2 border-[var(--ink)] bg-[var(--paper)] px-5">
            <summary className="flex min-h-[60px] cursor-pointer list-none items-center gap-3 py-3 text-[16px] font-bold leading-snug [&::-webkit-details-marker]:hidden">
              <span className="flex-1">{f.q}</span>
              <Icon name="plus" className="h-5 w-5 shrink-0 transition-transform group-open:rotate-45" />
            </summary>
            <p className="whitespace-pre-line pb-5 text-[15px] leading-relaxed text-[var(--ink)]/80">{f.a}</p>
          </details>
        ))}
      </div>
      <Btn className="mt-5 w-full" onClick={() => go("ask")}>
        Ask your own question
      </Btn>
    </div>
  );
}

/* --------------------------------------------------------- before you come */
const PACK_KEY = "cr5-packed";
const route = (from: string) => `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(from)}&destination=${encodeURIComponent("IIT Bhubaneswar, Argul, Jatni, Odisha")}`;

export function Ready() {
  const [packed, setPacked] = useState<string[]>([]);
  useEffect(() => {
    const load = () => {
      try {
        setPacked(JSON.parse(localStorage.getItem(PACK_KEY) ?? "[]"));
      } catch {
        /* start fresh */
      }
    };
    load();
  }, []);
  const toggle = (i: string) =>
    setPacked((p) => {
      const n = p.includes(i) ? p.filter((x) => x !== i) : [...p, i];
      localStorage.setItem(PACK_KEY, JSON.stringify(n));
      return n;
    });
  const ways = [
    ["By air", "Biju Patnaik International Airport, Bhubaneswar"],
    ["By train", "Khurda Road Junction railway station"],
    ["By train, bigger station", "Bhubaneswar railway station"],
  ];
  return (
    <div className="mx-auto max-w-[680px]">
      <Back />
      <Title sub="The campus is at Argul, Jatni, outside Bhubaneswar city.">Before you come</Title>
      <Card className="divide-y-2 divide-[var(--ink)]/10 px-5">
        {ways.map(([how, from]) => (
          <a key={from} href={route(from)} target="_blank" rel="noreferrer" className="flex min-h-[72px] items-center gap-3 py-3">
            <span className="min-w-0 flex-1">
              <span className="block text-[14px] text-[var(--ink)]/65">{how}</span>
              <span className="block text-[16px] font-bold leading-snug">{from}</span>
            </span>
            <span className="text-[14px] font-bold underline underline-offset-4">Route ↗</span>
          </a>
        ))}
      </Card>
      <p className="mt-2 text-[14px] text-[var(--ink)]/70">
        Tell your cab “IIT Bhubaneswar, Argul campus”.{" "}
        <a href={CAMPUS_URL} target="_blank" rel="noreferrer" className="font-bold underline underline-offset-4">
          Open in Maps
        </a>
      </p>
      <h2 className="mb-3 mt-8 flex items-baseline justify-between text-[18px] font-bold">
        Pack this <span className="text-[14px] font-semibold tabular-nums text-[var(--ink)]/65">{packed.filter((p) => PACKING.includes(p)).length} of {PACKING.length}</span>
      </h2>
      <Card className="divide-y-2 divide-[var(--ink)]/10 px-5">
        {PACKING.map((i) => (
          <label key={i} className="flex min-h-[56px] cursor-pointer items-center gap-4">
            <input type="checkbox" checked={packed.includes(i)} onChange={() => toggle(i)} className="h-6 w-6 accent-[var(--crimson)]" />
            <span className={`text-[16px] font-semibold ${packed.includes(i) ? "text-[var(--ink)]/45 line-through" : ""}`}>{i}</span>
          </label>
        ))}
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------ partners */
export function Partners() {
  const { toast } = useDash();
  const h = TITLE_SPONSOR.harness;
  const soul = PARTNERS_CR5.find((p) => p.name === "Soulverse");
  const csm = PARTNERS_CR5.find((p) => p.name !== "Soulverse");
  const link = "dash-press mt-4 flex min-h-[50px] items-center justify-center rounded-2xl border-2 border-[var(--ink)] font-bold";
  return (
    <div className="mx-auto max-w-[680px]">
      <Back />
      <Title sub="They make this relay possible. Say hi back.">Partners</Title>
      <div className="relative mt-[132px] rounded-[22px] border-2 border-[var(--ink)] p-5 text-[var(--cream)]" style={{ background: h.bg }}>
        <WebbySprite pose="star" className="pointer-events-none absolute right-4 top-0 h-[150px] w-auto -translate-y-[79%] [filter:drop-shadow(0_0_1.2px_rgba(246,240,232,.8))]" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={h.logo} alt={h.name} className="h-8 w-auto" />
        <p className="mt-4 text-[15px] leading-relaxed text-[var(--cream)]/85">TrueFoundry&apos;s open-source agent harness. Try it for your build, and leave a star if you like it.</p>
        <button type="button" onClick={async () => toast((await copyText(h.quickstart)) ? "Command copied" : "Couldn't copy", "good")} className="mt-3 w-full overflow-x-auto whitespace-nowrap rounded-xl bg-white/10 px-4 py-3 text-left font-mono text-[13px] text-[var(--sun)]">
          {h.quickstart}
        </button>
        <a href={h.repo} target="_blank" rel="noreferrer" className={`${link} bg-[var(--sun)] text-[var(--ink)]`}>
          Star it on GitHub ↗
        </a>
      </div>
      {[soul, csm].map(
        (p) =>
          p && (
            <Card key={p.name} className="mt-4 overflow-hidden">
              <div className="grid h-[92px] place-items-center border-b-2 border-[var(--ink)]" style={{ background: p.bg ?? "#fff" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={p.logo} alt={p.name} style={{ height: p.h }} className="w-auto max-w-[70%] object-contain" />
              </div>
              <div className="p-5">
                <p className="text-[15px] leading-relaxed">{p.note}</p>
                {p.app && !p.app.url && <p className="mt-2 text-[15px] font-semibold text-[var(--crimson)]">Their app is launching soon. The download link will be right here.</p>}
                <a href={p.app?.url || p.website} target="_blank" rel="noreferrer" className={`${link} bg-[var(--crimson)] text-[var(--cream)]`}>
                  {p.app?.url ? "Download the app" : `Explore ${p.name}`} ↗
                </a>
              </div>
            </Card>
          ),
      )}
    </div>
  );
}

/* ------------------------------------------------------------ settings */
type InstallEvent = Event & { prompt: () => Promise<void> };
export async function leave() {
  try {
    const reg = await navigator.serviceWorker?.getRegistration("/");
    const sub = await reg?.pushManager?.getSubscription();
    if (sub) {
      await api("/api/me/push", "DELETE", { endpoint: sub.endpoint }).catch(() => {});
      await sub.unsubscribe();
    }
    for (const k of (await window.caches?.keys()) ?? []) if (k.startsWith("cr5-")) await caches.delete(k);
  } catch {
    /* nothing to clean */
  }
  localStorage.removeItem(CACHE_KEY);
  await signOut({ redirectTo: "/login" });
}

export function Settings() {
  const { data, preview } = useDash();
  const { state, busy, toggle } = usePush();
  const [install, setInstall] = useState<InstallEvent | null>(null);
  useEffect(() => {
    const on = (e: Event) => {
      e.preventDefault();
      setInstall(e as InstallEvent);
    };
    window.addEventListener("beforeinstallprompt", on);
    return () => window.removeEventListener("beforeinstallprompt", on);
  }, []);
  const push = { checking: "Checking…", on: "On for this phone", off: "Off", blocked: "Blocked. Allow notifications for this site in your browser settings.", install: "Add this page to your home screen first, then turn them on here.", none: "Not available here. Alerts still show inside the dashboard." }[state];
  return (
    <div className="mx-auto max-w-[680px]">
      <Back />
      <Title>Settings</Title>
      <Card className="divide-y-2 divide-[var(--ink)]/10 px-5">
        <div className="flex min-h-[76px] items-center gap-4 py-3">
          <span className="flex-1">
            <span className="block text-[16px] font-bold">Notifications</span>
            <span className="block text-[14px] text-[var(--ink)]/70">{push}</span>
          </span>
          {(state === "on" || state === "off") && (
            <button type="button" role="switch" aria-checked={state === "on"} aria-label="Notifications" disabled={busy} onClick={toggle} className={`relative h-8 w-14 shrink-0 rounded-full border-2 border-[var(--ink)] transition-colors ${state === "on" ? "bg-[#1e7d52]" : "bg-[var(--cream)]"}`}>
              <span className={`absolute top-1/2 h-5 w-5 -translate-y-1/2 rounded-full border-2 border-[var(--ink)] bg-white transition-[left] ${state === "on" ? "left-[28px]" : "left-[4px]"}`} />
            </button>
          )}
        </div>
        <div className="flex min-h-[76px] items-center gap-4 py-3">
          <span className="flex-1">
            <span className="block text-[16px] font-bold">Add to home screen</span>
            <span className="block text-[14px] text-[var(--ink)]/70">{install ? "Opens like an app, straight to your pass." : "In your browser menu, choose “Add to Home screen”."}</span>
          </span>
          {install && (
            <button type="button" onClick={() => void install.prompt()} className="dash-press min-h-[44px] rounded-xl border-2 border-[var(--ink)] bg-[var(--sun)] px-4 font-bold">
              Add
            </button>
          )}
        </div>
        <div className="py-4">
          <p className="text-[16px] font-bold">Signed in as {data.you.name}</p>
          <p className="text-[14px] text-[var(--ink)]/70 [overflow-wrap:anywhere]">{data.you.email}. Wrong details? Ask the crew and they&apos;ll fix them.</p>
        </div>
      </Card>
      <Btn tone="paper" className="mt-4 w-full" disabled={preview} onClick={leave}>
        Sign out
      </Btn>
    </div>
  );
}
