"use client";

import { useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import InstallApp from "@/components/shared/InstallApp";
import { Icon } from "./icons";
import { api, ApiError } from "./store";
import { Btn, Field, inputClass, Rows } from "./ui";
import { GATE_KEY } from "./ScanTab";

interface Member {
  id: string;
  name: string;
  captain: boolean;
  proof: "phone" | "email";
}

/** Team card → pick your name → last 4 digits of your phone. Crew use email. */
export default function Login() {
  const [mode, setMode] = useState<"team" | "crew">("team");
  const [team, setTeam] = useState<{ team: string; code: string; members: Member[] } | null>(null);
  const [who, setWho] = useState<Member | null>(null);
  const [form, setForm] = useState({ username: "", password: "", proof: "", email: "", crewPassword: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const run = (fn: () => Promise<void>) => async (e?: React.FormEvent) => {
    e?.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  };
  // a full page load, so no other person's saved state survives a sign-in
  const enter = (to: string) => window.location.assign(to);

  const findTeam = run(async () => {
    setTeam(await api("/api/auth/team", "POST", { username: form.username, password: form.password }));
    setBusy(false);
  });
  const enterTeam = run(async () => {
    const res = await signIn("team", { username: form.username, password: form.password, memberId: who!.id, proof: form.proof, redirect: false });
    if (res?.error) throw new ApiError(who!.proof === "phone" ? "Those digits don't match the phone number you registered with." : "That isn't the email you registered with.", 401);
    enter(sessionStorage.getItem(GATE_KEY) ? "/dashboard#scan" : "/dashboard");
  });
  const enterCrew = run(async () => {
    const res = await signIn("credentials", { email: form.email.trim().toLowerCase(), password: form.crewPassword, redirect: false });
    if (res?.error) throw new ApiError("That email and password don't match.", 401);
    const me = await api<{ crew?: boolean; finalist: boolean }>("/api/me");
    enter(me.crew ? "/crew" : me.finalist ? "/dashboard" : "/profile");
  });

  const says = mode === "crew" ? "Use the email your organiser added." : who ? "One last check, so nobody else opens your pass." : team ? `${team.team}. Pick your name.` : "Sign in with your team card.";

  return (
    <main className="field-red relative min-h-dvh lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(420px,1fr)]">
      <div className="relative h-[46svh] min-h-[330px] overflow-hidden lg:h-dvh">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/world-webby.webp" alt="Webby running down the relay track with a glowing baton" className="h-full w-full object-cover object-[50%_42%]" fetchPriority="high" />
        <Link href="/" className="absolute left-5 top-[calc(14px+env(safe-area-inset-top))] flex min-h-[44px] items-center gap-3 text-[17px] font-bold [text-shadow:0_1px_8px_rgba(16,2,6,.7)] lg:left-8 lg:top-8">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/cr-logo-128.png" alt="" className="h-10 w-10 rounded-full bg-[#fff8ef] p-1" />
          Code Relay 5.0
        </Link>
      </div>

      <div className="field-red relative -mt-9 rounded-t-[34px] px-5 pb-10 pt-9 lg:mt-0 lg:rounded-none lg:![background:none] lg:self-center lg:py-10 [&>div]:mx-auto [&>div]:w-full [&>div]:max-w-[420px]">
        <div>
          <h1 className="font-display text-[clamp(36px,11vw,54px)] uppercase !leading-[0.95]">{mode === "crew" ? <>Crew <span className="text-[var(--sun)]">sign in</span></> : who ? <>Hey <span className="text-[var(--sun)]">{who.name.split(" ")[0]}</span></> : team ? <>Who&apos;s <span className="text-[var(--sun)]">this?</span></> : <>Grab the <span className="text-[var(--sun)]">baton.</span></>}</h1>
          <p key={says} className="mt-2.5 text-[17px] text-[var(--ink)]/80" aria-live="polite">{says}</p>
          {error && (
            <p role="alert" className="mt-4 rounded-xl bg-[var(--coal)] px-4 py-3 text-[16px] font-semibold">
              {error}
            </p>
          )}

          {mode === "crew" ? (
            <form onSubmit={enterCrew} className="mt-5 grid gap-4">
              <Field label="Email">
                <input type="email" required autoComplete="username" value={form.email} onChange={set("email")} className={inputClass} />
              </Field>
              <Field label="Password">
                <input type="password" required autoComplete="current-password" value={form.crewPassword} onChange={set("crewPassword")} className={inputClass} />
              </Field>
              <Btn tone="sun" type="submit" busy={busy}>Sign in</Btn>
            </form>
          ) : who ? (
            <form onSubmit={enterTeam} className="mt-5 grid gap-4">
              {who.proof === "phone" ? (
                <Field label="Last 4 digits of your phone number">
                  <input key="phone" autoFocus required inputMode="numeric" pattern="[0-9]{4}" maxLength={4} autoComplete="off" value={form.proof} onChange={set("proof")} placeholder="0000" className={`${inputClass} text-center !text-[28px] font-bold tracking-[0.4em]`} />
                </Field>
              ) : (
                <Field label="The email you registered with">
                  <input key="email" autoFocus required type="email" autoComplete="email" value={form.proof} onChange={set("proof")} className={inputClass} />
                </Field>
              )}
              <Btn tone="sun" type="submit" busy={busy}>Open my dashboard</Btn>
              <button type="button" onClick={() => { setWho(null); setError(null); setForm((f) => ({ ...f, proof: "" })); }} className="min-h-[44px] text-[15px] font-bold underline underline-offset-4">
                That&apos;s not me
              </button>
            </form>
          ) : team ? (
            <div className="mt-5 grid">
              <Rows>
                {team.members.map((m) => (
                  <li key={m.id}>
                    <button type="button" onClick={() => { setWho(m); setError(null); }} className="flex min-h-[72px] w-full items-center gap-4 text-left">
                      <span className="min-w-0 flex-1 text-[20px] font-bold leading-tight">
                        {m.name}
                        {m.captain && <span className="block text-[15px] font-medium text-[var(--ink)]/65">Captain</span>}
                      </span>
                      <Icon name="next" className="h-5 w-5 shrink-0" />
                    </button>
                  </li>
                ))}
              </Rows>
              <button type="button" onClick={() => setTeam(null)} className="mt-3 min-h-[44px] text-[16px] font-bold underline underline-offset-4">
                Different team
              </button>
            </div>
          ) : (
            <form onSubmit={findTeam} className="mt-5 grid gap-4">
              <Field label="Team username">
                <input required value={form.username} onChange={set("username")} placeholder="CR5-042" autoCapitalize="characters" autoCorrect="off" spellCheck={false} autoComplete="username" className={`${inputClass} font-bold uppercase`} />
              </Field>
              <Field label="Team password">
                <input required value={form.password} onChange={set("password")} placeholder="relay-XXXX-XXXX" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="current-password" className={`${inputClass} font-bold`} />
              </Field>
              <Btn tone="sun" type="submit" busy={busy}>Continue</Btn>
              <p className="text-[15px] text-[var(--ink)]/70">The whole team shares this login. We send it to every shortlisted team before the finale.</p>
            </form>
          )}
        </div>

      <div className="mt-6 grid justify-items-start border-t border-[var(--line)] pt-3 text-[16px]">
        <button type="button" onClick={() => { setMode(mode === "crew" ? "team" : "crew"); setError(null); }} className="min-h-[44px] font-bold underline underline-offset-4">
          {mode === "crew" ? "I'm a finalist" : "Crew, or signing in with email?"}
        </button>
        <InstallApp className="min-h-[44px] font-bold underline underline-offset-4">Install the app</InstallApp>
        <Link href="/dashboard/preview" className="grid min-h-[44px] place-items-center text-[var(--ink)]/80 underline underline-offset-4">
          Just looking? See a sample dashboard
        </Link>
      </div>
      </div>
    </main>
  );
}
