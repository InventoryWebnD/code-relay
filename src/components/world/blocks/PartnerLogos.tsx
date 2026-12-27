"use client";

import { Marquee, Reveal } from "@/components/world/motion";
import { ReadMore } from "@/components/world/Fold";
import SectionHead from "@/components/world/SectionHead";
import { PartnerCard, Pills, StarCard, WebbyLap } from "@/components/world/blocks/PartnerCards";
import { EVENT, PARTNERS_CR5, PAST_PARTNERS, TITLE_SPONSOR } from "@/data/cr5";

/**
 * Partners in order of billing: the Web2 title partner (TrueFoundry) beside its
 * TrueForge repo card, the other CR 5.0 partners under it, then every past
 * partner as a card and a small marquee. Webby sits on each CR 5.0 card and
 * asks for the one thing that partner would love: a star, a visit, a download.
 */
export default function PartnerLogos({ id = "partners" }: { id?: string }) {
  const ts = TITLE_SPONSOR;

  return (
    <section id={id} className="relative py-12 sm:py-24">
      <div className="mx-auto max-w-[1500px] px-5 sm:px-10 lg:px-16">
        <SectionHead label={`Code Relay ${EVENT.edition} partners`} title={"Backed by\nbrands we love"} />

        {/* title partner, and Webby on its repo */}
        <div className="mt-7 sm:mt-12 grid grid-cols-1 items-end gap-6 lg:grid-cols-[1.35fr_1fr]">
          <Reveal className="min-w-0">
            <div className="stk overflow-hidden p-6 text-[var(--cream)] sm:p-10" style={{ background: ts.bg }}>
              <span className="label inline-block rounded-full bg-[var(--sun)] px-3 py-1 text-[var(--ink)]">{ts.role}</span>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ts.logo} alt={ts.name} className="mt-7 h-9 w-auto sm:h-11" />
              <h3 className="mt-6 font-display text-[clamp(23px,3.6vw,54px)] leading-[0.95]">
                {EVENT.name} {EVENT.edition},<br />
                powered by <span className="text-[var(--sun)]">{ts.name}</span>
              </h3>
              <ReadMore name={ts.name} className="mt-4 sm:mt-5">
              <p className="max-w-xl text-[15px] leading-relaxed text-[var(--cream)]/75 sm:text-base">{ts.about}</p>
              <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-[var(--cream)]/75 sm:text-base">
                Our title partner for Web2. <strong className="font-semibold text-[var(--cream)]">{ts.harness.name}</strong>, their open-source agent
                harness, is at the heart of the AI &amp; Automation track: build on it, or bring any framework you like.
              </p>
              </ReadMore>
              <Pills items={ts.focus} dark />
              <a href={ts.website} target="_blank" rel="noreferrer" className="btn-chunky mt-7 w-full bg-[var(--sun)] text-[var(--ink)] sm:w-auto" data-cursor="Visit">
                Visit {ts.name} ↗
              </a>
            </div>
          </Reveal>
          <StarCard />
        </div>

        {/* the other CR 5.0 partners */}
        <div className="mt-6 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-2">
          {PARTNERS_CR5.map((p) => (
            <PartnerCard key={p.name} p={p} />
          ))}
        </div>

        {/* past partners */}
        <span className="label mt-9 sm:mt-16 block text-[var(--ink)]/55">Past partners · they ran with us before</span>
        <Reveal group stagger={0.05} className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4 sm:gap-4 lg:grid-cols-7">
          {PAST_PARTNERS.map((p) => (
            <a
              key={p.name}
              href={p.website}
              target="_blank"
              rel="noreferrer"
              data-cursor="Visit"
              className="group flex flex-col overflow-hidden rounded-2xl max-sm:last:col-start-2 border-2 border-[var(--ink)] bg-[var(--paper)] sm:rounded-[20px] transition-[transform,box-shadow] duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] hover:-translate-y-1 hover:shadow-[0_6px_0_0_var(--ink)]"
            >
              <span className="grid aspect-[4/3] place-items-center px-3 sm:px-4 [&>img]:max-sm:max-h-10" style={{ background: p.bg ?? "#ffffff" }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={p.logo}
                  alt={p.name}
                  loading="lazy"
                  className="w-auto max-w-full object-contain transition-transform duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] group-hover:scale-[1.06]"
                  style={{ height: p.h ?? 48 }}
                />
              </span>
              <span className="flex flex-col gap-0.5 border-t-2 border-[var(--ink)] px-2 py-2 max-sm:[&>span]:tracking-[0.04em] sm:px-3 sm:py-2.5">
                <span className="label text-[9px] text-[var(--crimson)] sm:text-[10px]">{p.edition ?? "Past edition"}</span>
                <span className="label text-[9px] leading-tight text-[var(--ink)]/65 sm:text-[10px]">{p.role}</span>
              </span>
            </a>
          ))}
        </Reveal>
      </div>

      {/* small marquee of the same brands, with Webby on a lap along the top */}
      <div className="max-sm:hidden">
      <WebbyLap />
      <Marquee speed={30} className="border-y-2 border-[var(--ink)]/15 py-4">
        {PAST_PARTNERS.map((p) => (
          <span key={p.name} className="mx-6 flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center overflow-hidden rounded-full p-1.5 ring-2 ring-[var(--ink)]/10" style={{ background: p.bg ?? "#ffffff" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.logo} alt="" className="max-h-full max-w-full object-contain" loading="lazy" />
            </span>
            <span className="font-display text-lg !normal-case tracking-tight">{p.name}</span>
            <span className="label text-[10px] text-[var(--ink)]/45">{p.edition ?? "Past edition"}</span>
            <span className="ml-6 text-[var(--crimson)]" aria-hidden>
              ✦
            </span>
          </span>
        ))}
      </Marquee>
      </div>
    </section>
  );
}
