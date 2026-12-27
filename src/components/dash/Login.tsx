"use client";

import { useState } from "react";
import Link from "next/link";
import { signIn } from "next-auth/react";
import { WebbySprite } from "@/components/world/Webby";
import { Icon } from "./icons";
import { api, ApiError } from "./store";
import { Btn, Field, inputClass } from "./ui";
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

  const says = mode === "crew" ? "Crew this way. Thanks for running with us!" : who ? `Hey ${who.name.split(" ")[0]}! One last check.` : team ? `${team.team}! Which one are you?` : "Got your team card? Let's get you in.";

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[460px] flex-col justify-center px-5 pb-10 pt-6">
      <Link href="/" className="mb-auto flex min-h-[44px] items-center gap-2.5 self-start text-[15px] font-bold">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/cr-logo-128.png" alt="" className="h-9 w-9 rounded-full bg-[var(--paper)] p-1 ring-2 ring-[var(--ink)]" />
        Code Relay 5.0
      </Link>

      <div className="relative mt-6 pt-[150px]">
        <div className="pointer-events-none absolute inset-x-0 top-0 z-10 flex h-[150px] items-end justify-end gap-2 pr-4">
          <p key={says} className="webby-say mb-[56px] max-w-[230px] rounded-[18px] border-2 border-[var(--ink)] bg-[var(--paper)] px-4 py-2.5 text-[15px] font-semibold leading-snug" aria-live="polite">
            {says}
          </p>
          <WebbySprite pose="wave" className="h-[172px] w-auto max-w-none translate-y-[21%]" />
        </div>

        <div className="rounded-[26px] border-2 border-[var(--ink)] bg-[var(--paper)] p-5 pt-7 shadow-[0_6px_0_0_var(--ink)] sm:p-7">
          <h1 className="max-w-[70%] font-display text-[26px] !normal-case !leading-[1.05]">{mode === "crew" ? "Crew sign in" : who ? who.name : team ? "Who's this?" : "Sign in"}</h1>
          {error && (
            <p role="alert" className="mt-4 rounded-2xl bg-[var(--crimson)] px-4 py-3 text-[15px] font-semibold text-[var(--cream)]">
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
              <Btn type="submit" busy={busy}>Sign in</Btn>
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
              <Btn type="submit" busy={busy}>Open my dashboard</Btn>
              <button type="button" onClick={() => { setWho(null); setError(null); setForm((f) => ({ ...f, proof: "" })); }} className="min-h-[44px] text-[15px] font-bold underline underline-offset-4">
                That&apos;s not me
              </button>
            </form>
          ) : team ? (
            <div className="mt-5 grid gap-3">
              {team.members.map((m) => (
                <button key={m.id} type="button" onClick={() => { setWho(m); setError(null); }} className="dash-press flex min-h-[60px] items-center gap-3 rounded-2xl border-2 border-[var(--ink)] bg-[var(--cream)] px-4 text-left">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border-2 border-[var(--ink)] bg-[var(--sun)] font-display text-[14px]">{m.name[0]}</span>
                  <span className="min-w-0 flex-1 text-[17px] font-bold leading-tight">
                    {m.name}
                    {m.captain && <span className="block text-[13px] font-medium text-[var(--ink)]/65">Captain</span>}
                  </span>
                  <Icon name="next" className="h-5 w-5 shrink-0" />
                </button>
              ))}
              <button type="button" onClick={() => setTeam(null)} className="min-h-[44px] text-[15px] font-bold underline underline-offset-4">
                Different team
              </button>
            </div>
          ) : (
            <form onSubmit={findTeam} className="mt-5 grid gap-4">
              <Field label="Team username">
                <input required value={form.username} onChange={set("username")} placeholder="CR5-042" autoCapitalize="characters" autoCorrect="off" spellCheck={false} autoComplete="username" className={`${inputClass} font-mono font-bold uppercase`} />
              </Field>
              <Field label="Team password">
                <input required value={form.password} onChange={set("password")} placeholder="relay-XXXX-XXXX" autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="current-password" className={`${inputClass} font-mono font-bold`} />
              </Field>
              <Btn type="submit" busy={busy}>Continue</Btn>
              <p className="text-[14px] text-[var(--ink)]/70">The whole team shares this login. We send it to every shortlisted team before the finale.</p>
            </form>
          )}
        </div>
      </div>

      <div className="mb-auto mt-6 grid gap-1 text-center text-[15px]">
        <button type="button" onClick={() => { setMode(mode === "crew" ? "team" : "crew"); setError(null); }} className="min-h-[44px] font-bold underline underline-offset-4">
          {mode === "crew" ? "I'm a finalist" : "Crew, or signing in with email?"}
        </button>
        <Link href="/dashboard/preview" className="grid min-h-[44px] place-items-center text-[var(--ink)]/75 underline underline-offset-4">
          Just looking? See a sample dashboard
        </Link>
      </div>
    </main>
  );
}
