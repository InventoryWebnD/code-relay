"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ReadMore } from "@/components/world/Fold";
import { Reveal } from "@/components/world/motion";
import { WEBBY_ROOM, WebbyPerch, WebbySprite } from "@/components/world/Webby";
import { TITLE_SPONSOR, type Partner } from "@/data/cr5";

export function Pills({ items, dark = false }: { items: string[]; dark?: boolean }) {
  return (
    <span className="mt-5 hidden flex-wrap gap-2 sm:flex">
      {items.map((f) => (
        <span
          key={f}
          className={`label rounded-full border-2 px-3 py-1 text-[10px] ${dark ? "border-[var(--cream)]/20 text-[var(--cream)]/75" : "border-[var(--ink)]/20 text-[var(--ink)]/75"}`}
        >
          {f}
        </span>
      ))}
    </span>
  );
}

const StarIcon = ({ className = "" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
    <path d="m12 1.8 3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.9l-6.4 3.5L7 14.3l-5.3-5 7.2-.9z" />
  </svg>
);

/** The public star count, straight from GitHub; simply absent if GitHub doesn't answer. */
function useStars(repo: string) {
  const [stars, setStars] = useState<number | null>(null);
  useEffect(() => {
    const key = `cr5-stars:${repo}`;
    let live = true;
    (async () => {
      try {
        let n = Number(sessionStorage.getItem(key));
        if (!n) {
          const res = await fetch(`https://api.github.com/repos/${repo}`, { headers: { accept: "application/vnd.github+json" } });
          if (!res.ok) return;
          n = Number((await res.json()).stargazers_count);
          if (n) sessionStorage.setItem(key, String(n));
        }
        if (live && n) setStars(n);
      } catch {
        /* offline or rate-limited: the button works without a number */
      }
    })();
    return () => {
      live = false;
    };
  }, [repo]);
  return stars;
}

/** TrueForge as a repo card: Webby sits on it holding a star. */
export function StarCard() {
  const h = TITLE_SPONSOR.harness;
  const stars = useStars(h.repoName);
  const [burst, setBurst] = useState(0);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(h.quickstart);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked: the command is still selectable */
    }
  };

  return (
    <Reveal className="min-w-0">
      <div className={`relative ${WEBBY_ROOM}`}>
        <WebbyPerch
          pose="star"
          lines={["Psst… got a GitHub account? This repo needs your star.", "Open source, MIT licensed. Look inside, then leave a star!", "One tap. One star. Big smile from me."]}
          say={burst ? "Tap Star on the repo page too. You're the best!" : undefined}
        />
        <div className="stk p-5 text-[var(--cream)] sm:p-8" style={{ background: h.bg }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={h.logo} alt={h.name} className="h-9 w-auto max-w-[62%] sm:h-10" />
          <p className="mt-4 break-all font-mono text-[13px] text-[var(--cream)]/65">{h.repoName}</p>
          <p className="mt-2 text-[15px] leading-relaxed text-[var(--cream)]/80">The open-source agent harness behind our AI &amp; Automation track.</p>

          <button
            type="button"
            onClick={copy}
            aria-label={`Copy command: ${h.quickstart}`}
            className="mt-5 flex w-full items-center gap-3 rounded-2xl border-2 border-[var(--cream)]/15 bg-black/40 px-4 py-3 text-left transition-colors hover:border-[var(--cream)]/40"
          >
            <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap font-mono text-[12px] text-[var(--sun)] [scrollbar-width:none] sm:text-[13px]">$ {h.quickstart}</code>
            <span className="label shrink-0 text-[10px] text-[var(--cream)]/70" aria-live="polite">{copied ? "Copied" : "Copy"}</span>
          </button>

          <div className="relative mt-4">
            <a href={h.repo} target="_blank" rel="noreferrer" data-cursor="Star it" onClick={() => setBurst((b) => b + 1)} className="btn-chunky w-full bg-[var(--sun)] text-[var(--ink)]">
              <StarIcon className="h-5 w-5" />
              Star the repo
              {stars !== null && <span className="rounded-full bg-[var(--ink)]/12 px-2 py-0.5 font-mono text-[11px] tabular-nums">{stars.toLocaleString("en-IN")}</span>}
            </a>
            {burst > 0 && (
              <span key={burst} aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 text-[var(--sun)]">
                {Array.from({ length: 10 }, (_, i) => (
                  <StarIcon key={i} className={`star-burst absolute -left-2.5 -top-2.5 h-5 w-5 sb-${i}`} />
                ))}
              </span>
            )}
          </div>
          <a href={h.website} target="_blank" rel="noreferrer" className="btn-ghost mt-1 self-start text-[var(--cream)]" data-cursor="Read">
            How {h.name} works
          </a>
        </div>
      </div>
    </Reveal>
  );
}

/** Any other CR 5.0 partner, with Webby on the edge asking for a visit (or a download). */
export function PartnerCard({ p }: { p: Partner }) {
  const live = Boolean(p.app?.url);
  const body = (
    <div className="flex h-full flex-col overflow-hidden rounded-[24px] border-2 border-[var(--ink)] bg-[var(--paper)] shadow-[0_6px_0_0_var(--ink)]">
      <div className="grid min-h-[92px] place-items-center border-b-2 border-[var(--ink)] px-6 py-5 sm:min-h-[132px] sm:py-8" style={{ background: p.bg ?? "#ffffff" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={p.logo} alt={p.name} className="w-auto max-w-[70%] object-contain" style={{ height: p.h ?? 48 }} />
      </div>
      <div className="flex flex-1 flex-col p-5 sm:p-8">
        <span className="label text-[var(--crimson)]">{p.role}</span>
        <h3 className="mt-2 font-display text-[clamp(24px,2.6vw,36px)] !normal-case leading-none tracking-tight">{p.name}</h3>
        {p.note && <p className="mt-3 text-[15px] font-semibold">{p.note}</p>}
        {p.about && <ReadMore name={p.name} className="mt-2"><p className="text-[15px] leading-relaxed text-[var(--ink)]/75">{p.about}</p></ReadMore>}
        {p.focus && <Pills items={p.focus} />}

        {p.app && !live && (
          <p className="mt-4 flex items-center gap-3 rounded-2xl border-2 border-dashed sm:mt-6 border-[var(--ink)]/30 px-4 py-3 text-[14px] font-semibold">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--crimson)] pulse-dot" />
            {p.app.name}: launching soon. The download button appears right here.
          </p>
        )}
        <div className="mt-auto flex flex-col gap-x-5 pt-4 sm:pt-6 sm:flex-row sm:flex-wrap sm:items-center">
          <a href={live ? p.app!.url : p.website} target="_blank" rel="noreferrer" className="btn-chunky w-full bg-[var(--crimson)] text-[var(--cream)] sm:w-auto" data-cursor={live ? "Get it" : "Visit"}>
            {live ? `Download the ${p.app!.name}` : `Explore ${p.name}`} ↗
          </a>
          {live && (
            <a href={p.website} target="_blank" rel="noreferrer" className="btn-ghost self-start sm:self-auto">
              Explore {p.name}
            </a>
          )}
          {p.track && (
            <Link href={p.track.href} className="btn-ghost self-start sm:self-auto">
              {p.track.label}
            </Link>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <Reveal className="h-full min-w-0">
      <div className={`relative flex h-full flex-col ${WEBBY_ROOM}`}>
        {p.webby && <WebbyPerch pose={p.webby.pose} lines={live ? [`The ${p.app!.name} is live. Download it!`, ...p.webby.lines.filter((l) => !/soon/i.test(l))] : p.webby.lines} />}
        <div className="flex-1">{body}</div>
      </div>
    </Reveal>
  );
}

/** Webby running along the top of the past-partner marquee. */
export function WebbyLap() {
  return (
    <div aria-hidden className="pointer-events-none mt-8 h-[92px] overflow-hidden">
      <div className="webby-lap w-max">
        <WebbySprite pose="run" className="h-[92px] w-auto max-w-none" />
      </div>
    </div>
  );
}
