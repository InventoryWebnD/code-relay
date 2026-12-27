"use client";

import { useState } from "react";
import SectionHead from "@/components/world/SectionHead";
import { Reveal } from "@/components/world/motion";
import { FAQS } from "@/data/eventData";

export default function FaqBlock({ id = "faq" }: { id?: string }) {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section id={id} data-world="floor" data-world-fade="0.45" className="relative py-14 sm:py-32">
      <div className="mx-auto grid max-w-[1400px] gap-8 sm:gap-14 px-5 sm:px-10 lg:grid-cols-[1fr_1.6fr] lg:px-16">
        <div className="lg:sticky lg:top-32 lg:self-start">
          <SectionHead label="FAQ" title={"Got\nquestions?"} sub="Everything you need before you grab the baton." />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/webnd-mascot-stand.webp" alt="Webby, the WebnD mascot" className="mt-6 sm:mt-10 hidden w-44 -rotate-6 lg:block wiggle-hover" />
          <p className="label mt-3 hidden text-[var(--ink)]/55 lg:block">Webby has answers</p>
        </div>

        <Reveal group className="border-b-2 border-[var(--ink)]/15" stagger={0.06}>
          {FAQS.map((f, i) => {
            const isOpen = open === i;
            return (
              <div key={f.q} className="border-t-2 border-[var(--ink)]/15">
                <button
                  onClick={() => setOpen(isOpen ? null : i)}
                  className="group flex w-full items-center justify-between gap-4 py-4 text-left sm:gap-6 sm:py-6"
                  aria-expanded={isOpen}
                >
                  <span className="flex items-start gap-3 sm:gap-5">
                    <span className={`label pt-1.5 transition-colors ${isOpen ? "text-[var(--crimson)]" : "text-[var(--ink)]/40"}`}>
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span className="font-display text-base !leading-[1.08] !normal-case tracking-tight transition-transform duration-500 group-hover:translate-x-2 sm:text-2xl">
                      {f.q}
                    </span>
                  </span>
                  <span
                    className={`relative grid h-9 w-9 shrink-0 sm:h-11 sm:w-11 place-items-center rounded-full transition-all duration-500 ease-[cubic-bezier(.34,1.56,.64,1)] ${
                      isOpen ? "rotate-[135deg] bg-[var(--crimson)] text-[var(--cream)]" : "bg-[var(--ink)]/5 group-hover:bg-[var(--sun)]"
                    }`}
                  >
                    <span className="absolute h-[2.5px] w-4 rounded bg-current" />
                    <span className="absolute h-4 w-[2.5px] rounded bg-current" />
                  </span>
                </button>
                <div className="grid transition-[grid-template-rows] duration-500 ease-[cubic-bezier(.22,1,.36,1)]" style={{ gridTemplateRows: isOpen ? "1fr" : "0fr" }}>
                  <div className="overflow-hidden">
                    <p className="max-w-2xl pb-5 pl-8 max-sm:text-[15px] sm:pb-7 sm:pl-11 leading-relaxed text-[var(--ink)]/75">{f.a}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </Reveal>
      </div>
    </section>
  );
}
