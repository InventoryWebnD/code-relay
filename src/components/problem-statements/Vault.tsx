"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import type { ProblemStatement } from "@/data/problemStatements";
import PageHero from "@/components/world/PageHero";
import { prefersReduced } from "@/components/world/motion";
import { useLenis } from "@/components/world/SmoothScroll";
import { TRACKS, partnerCredit } from "@/data/cr5";
type Edition = "5.0" | "4.0" | "3.0";
type TrackF = "ALL" | "Web2" | "Web3";

const TRACK_COLOR = { Web2: "var(--crimson)", Web3: "var(--navy)" } as const;

export function VaultHero({ selectedEdition, onEditionChange }: { selectedEdition: Edition; onEditionChange: (e: Edition) => void }) {
  return (
    <PageHero
      label="Problem statement vault"
      title={"Crack\nthe vault"}
      sub="This year's tracks, plus the challenges that shaped previous editions of Code Relay. Read them before Round 01."
      world="cube"
      worldX={6.4}
    >
      <div className="mt-7 inline-flex gap-1 rounded-full sm:mt-10 bg-[var(--ink)] p-1.5">
        {(["5.0", "4.0", "3.0"] as Edition[]).map((e) => (
          <button
            key={e}
            onClick={() => onEditionChange(e)}
            className={`rounded-full px-6 py-2.5 font-display text-sm sm:py-3 transition-colors duration-300 sm:px-8 sm:text-base ${
              selectedEdition === e ? "bg-[var(--sun)] text-[var(--ink)]" : "text-[var(--cream)] hover:bg-white/10"
            }`}
          >
            <span className="max-sm:sr-only">Code Relay </span>
            {e}
          </button>
        ))}
      </div>
    </PageHero>
  );
}

export function VaultFilters({
  selectedTrack,
  onSelectTrack,
  searchQuery,
  onSearchChange,
  totalCount,
  web2Count,
  web3Count,
  filteredCount,
  selectedEdition,
  onReset,
}: {
  selectedTrack: TrackF;
  onSelectTrack: (t: TrackF) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  totalCount: number;
  web2Count: number;
  web3Count: number;
  filteredCount: number;
  selectedEdition: Edition;
  onReset: () => void;
}) {
  const tabs: { id: TrackF; label: string; n: number; bg: string }[] = [
    { id: "ALL", label: "All", n: totalCount, bg: "var(--ink)" },
    { id: "Web2", label: "Web2", n: web2Count, bg: "var(--crimson)" },
    { id: "Web3", label: "Web3", n: web3Count, bg: "var(--navy)" },
  ];
  return (
    <div className="glass relative z-30 border-y border-[var(--ink)]/10">
      <div className="mx-auto flex max-w-[1500px] flex-col gap-3 px-5 py-4 sm:px-10 lg:flex-row lg:items-center lg:justify-between lg:px-16">
        <div className="flex flex-wrap gap-2">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => onSelectTrack(t.id)}
              className={`flex items-center gap-2 rounded-full px-4 py-2 font-bold transition-all duration-300 ${
                selectedTrack === t.id ? "text-[var(--cream)]" : "bg-[var(--ink)]/5 hover:bg-[var(--ink)]/10"
              }`}
              style={selectedTrack === t.id ? { background: t.bg } : undefined}
            >
              {t.label}
              <span className="label text-[10px] opacity-70">{t.n}</span>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-4">
          <label className="relative flex-1 lg:w-[360px]">
            <span className="sr-only">Search problem statements</span>
            <input
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder={`Search CR ${selectedEdition} statements…`}
              className="w-full border-b-2 border-[var(--ink)] bg-transparent px-1 py-2 pr-8 font-medium outline-none placeholder:text-[var(--ink)]/40 focus:border-[var(--crimson)]"
            />
            {searchQuery && (
              <button onClick={() => onSearchChange("")} className="absolute right-1 top-1/2 -translate-y-1/2 font-bold" aria-label="Clear search">
                ✕
              </button>
            )}
          </label>
          <span className="label whitespace-nowrap">{filteredCount} shown</span>
          {(selectedTrack !== "ALL" || searchQuery) && (
            <button onClick={onReset} className="label underline underline-offset-4">
              Reset
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function VaultGrid({
  statements,
  onExplore,
  onResetFilters,
}: {
  statements: ProblemStatement[];
  onExplore: (s: ProblemStatement) => void;
  onResetFilters: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const key = statements.map((s) => s.id).join("|");

  useEffect(() => {
    const el = ref.current;
    if (!el || prefersReduced()) return;
    gsap.fromTo(el.children, { y: 40, opacity: 0 }, { y: 0, opacity: 1, duration: 0.7, ease: "expo.out", stagger: 0.04 });
  }, [key]);

  return (
    <section data-world="floor" data-world-fade="0.55" className="relative py-10 sm:py-24">
      <div className="mx-auto max-w-[1500px] px-5 sm:px-10 lg:px-16">
        {statements.length === 0 ? (
          <div className="mx-auto max-w-lg py-16 text-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/webnd-mascot-stand.webp" alt="Webby" className="mx-auto w-28 wiggle-hover" />
            <h3 className="mt-4 font-display text-3xl">Nothing here</h3>
            <p className="mt-2 text-[var(--ink)]/70">Webby looked everywhere but found nothing for that search. Try another keyword.</p>
            <button onClick={onResetFilters} className="btn-chunky mt-6 bg-[var(--sun)] text-[var(--ink)]">
              Reset filters
            </button>
          </div>
        ) : (
          <div ref={ref}>
            <TrackGroups statements={statements} onExplore={onExplore} />
          </div>
        )}
      </div>
    </section>
  );
}

/** The vault's statement rows (also used on the past-editions page). */
export function StatementRows({ statements, onExplore }: { statements: ProblemStatement[]; onExplore: (s: ProblemStatement) => void }) {
  return (
    <div className="border-b-2 border-[var(--ink)]/15">
      {statements.map((s) => (
        <button
          key={s.id}
          onClick={() => onExplore(s)}
          className="row-flood group grid w-full grid-cols-[34px_1fr_auto] items-center gap-3 px-1 py-3.5 sm:py-6 text-left sm:grid-cols-[90px_1.2fr_1.4fr_auto_40px] sm:gap-8 sm:px-4"
          style={{ ["--flood" as string]: TRACK_COLOR[s.track] }}
          data-cursor="Open"
        >
          <span className="font-display text-base text-[var(--ink)]/45 sm:text-[var(--ink)]/30 transition-colors group-hover:text-[var(--sun)] sm:text-4xl">
            {String(s.number).padStart(2, "0")}
          </span>
          <h3 className="font-display text-base !normal-case tracking-tight sm:text-2xl">{s.title}</h3>
          <p className="text-sm opacity-70 line-clamp-2 max-sm:hidden">{s.description}</p>
          <span className="label hidden whitespace-nowrap rounded-full border-2 border-current px-3 py-1 text-center sm:block">{s.track}</span>
          <span className="text-2xl transition-transform duration-500 group-hover:-rotate-45">→</span>
        </button>
      ))}
    </div>
  );
}

/**
 * Rows grouped by domain. CR 5.0 nests domain → track → sub-tracks / ideas;
 * earlier editions had one track per domain, so the domain is the group.
 */
export function TrackGroups({ statements, onExplore }: { statements: ProblemStatement[]; onExplore: (s: ProblemStatement) => void }) {
  return (
    <div className="flex flex-col gap-10 sm:gap-20">
      {(["Web2", "Web3"] as const).map((d) => {
        const rows = statements.filter((s) => s.track === d);
        if (!rows.length) return null;
        const trackNames = [...new Set(rows.map((r) => r.trackLabel).filter(Boolean))] as string[];
        return (
          <div key={d}>
            <div className="mb-6 flex flex-wrap items-center gap-2 sm:mb-8">
              <span className="label rounded-full px-3 py-1 text-[var(--cream)]" style={{ background: TRACK_COLOR[d] }}>
                {d} {trackNames.length ? "domain" : "track"}
              </span>
              <span className="label text-[var(--ink)]/55">
                {trackNames.length ? `${trackNames.length} tracks · ` : ""}
                {rows.length} {rows.length === 1 ? "statement" : "statements"}
              </span>
            </div>
            {trackNames.length ? (
              <div className="flex flex-col gap-9 sm:gap-14">
                {trackNames.map((name) => {
                  const meta = TRACKS.find((t) => t.name === name);
                  return (
                    <div key={name}>
                      <span className="label" style={{ color: meta?.color }}>
                        Track {String(meta?.order ?? 1).padStart(2, "0")}
                        {meta?.partner ? ` · ${partnerCredit(meta)}` : ""}
                      </span>
                      <h3 className="mt-1 font-display text-[clamp(23px,3.4vw,44px)] leading-none">{name}</h3>
                      {meta && <p className="mt-3 max-w-3xl text-[15px] leading-relaxed text-[var(--ink)]/70">{meta.problem ?? meta.tagline}</p>}
                      <div className="mt-5">
                        <StatementRows statements={rows.filter((r) => r.trackLabel === name)} onExplore={onExplore} />
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <StatementRows statements={rows} onExplore={onExplore} />
            )}
          </div>
        );
      })}
    </div>
  );
}

export function VaultModal({
  statement,
  onClose,
  copiedId,
  onCopyCitation,
}: {
  statement: ProblemStatement | null;
  onClose: () => void;
  copiedId: string | null;
  onCopyCitation: (s: ProblemStatement) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const lenis = useLenis();

  useEffect(() => {
    if (!statement) return;
    lenis?.stop();
    if (box.current && !prefersReduced()) {
      gsap.fromTo(box.current, { y: 80, scale: 0.92, opacity: 0 }, { y: 0, scale: 1, opacity: 1, duration: 0.6, ease: "expo.out" });
    }
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => {
      lenis?.start();
      window.removeEventListener("keydown", esc);
    };
  }, [statement, lenis, onClose]);

  if (!statement) return null;
  return (
    <div className="fixed inset-0 z-[180] grid place-items-center bg-[var(--ink)]/60 p-4 backdrop-blur-md" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="ps-title">
      <div ref={box} className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-[26px] bg-[var(--paper)] p-6 sm:rounded-[36px] sm:p-12" onClick={(e) => e.stopPropagation()} data-lenis-prevent>
        <div className="flex items-start justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="label rounded-full px-3 py-1 text-[var(--cream)]" style={{ background: TRACK_COLOR[statement.track] }}>
              {statement.track}{statement.trackLabel ? ` · ${statement.trackLabel}` : ""} · #{String(statement.number).padStart(2, "0")}
            </span>
            <span className="label text-[var(--ink)]/55">{statement.editionLabel}</span>
          </div>
          <button onClick={onClose} aria-label="Close" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--sun)] font-bold transition-transform hover:rotate-90">
            ✕
          </button>
        </div>
        <h2 id="ps-title" className="mt-6 font-display text-[clamp(21px,3.4vw,42px)] !normal-case tracking-tight">
          {statement.title}
        </h2>
        <p className="mt-5 whitespace-pre-line leading-relaxed text-[var(--ink)]/80">{statement.description}</p>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button onClick={() => onCopyCitation(statement)} className="btn-chunky bg-[var(--crimson)] text-[var(--cream)]">
            {copiedId === statement.id ? "Copied ✓" : "Copy citation"}
          </button>
          <button onClick={onClose} className="btn-ghost">
            Back to vault
          </button>
        </div>
      </div>
    </div>
  );
}
