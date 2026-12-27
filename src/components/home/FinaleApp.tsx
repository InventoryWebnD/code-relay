import Link from "next/link";
import InstallApp from "@/components/shared/InstallApp";
import { Reveal } from "@/components/world/motion";
import SectionHead from "@/components/world/SectionHead";

const POINTS = [
  ["A live pass", "Show it at the gate. It changes every five seconds, so a screenshot won't work."],
  ["Every update", "Schedule, alerts and answers to your doubts, on your phone as they happen."],
  ["A map that walks you there", "Pick a place and follow the steps along campus roads, live from where you're standing."],
];
const PHONES = [
  ["schedule", "Sample itinerary screen", "left-0 top-[9%] w-[42%] -rotate-6"],
  ["map", "Sample campus map with a walking route from the hostel to the hackathon hall", "right-0 top-[9%] w-[42%] rotate-6"],
  ["pass", "Sample live pass screen with a QR code", "left-1/2 top-0 z-10 w-[50%] -translate-x-1/2"],
];

/** What a finalist gets once they reach campus: the dashboard, shown with sample data. */
export default function FinaleApp() {
  return (
    <section id="finale-pass" className="relative overflow-hidden py-20 sm:py-28">
      <div className="mx-auto grid max-w-[1300px] grid-cols-1 items-center gap-12 px-5 sm:px-10 lg:grid-cols-2 lg:gap-16">
        <div>
          <SectionHead label="For finalists" title={"Your finale,\nin your pocket"} sub="Make it to IIT Bhubaneswar and your whole 30 hours live in one dashboard." />
          <ul className="mt-8 grid gap-5">
            {POINTS.map(([t, d]) => (
              <li key={t} className="border-l-[5px] border-[var(--crimson)] pl-4">
                <p className="text-[18px] font-bold">{t}</p>
                <p className="mt-0.5 text-[16px] leading-relaxed text-[var(--ink)]/75">{d}</p>
              </li>
            ))}
          </ul>
          <div className="mt-9 grid gap-3 sm:flex sm:flex-wrap">
            <Link href="/dashboard/preview" className="btn-chunky bg-[var(--crimson)] text-[var(--cream)]" data-cursor="Look">
              See a sample dashboard →
            </Link>
            <Link href="/login" className="btn-chunky bg-[var(--sun)] text-[var(--ink)]" data-cursor="Go">
              Finalist sign in
            </Link>
            <InstallApp className="btn-chunky bg-[var(--paper)] text-[var(--ink)]" />
          </div>
        </div>
        <Reveal className="min-w-0">
          <div className="relative mx-auto aspect-[1/1.06] w-full max-w-[560px]">
            {PHONES.map(([id, alt, pos]) => (
              <div key={id} className={`absolute overflow-hidden rounded-[9%/4.5%] border-[5px] border-[var(--ink)] bg-[var(--cream)] shadow-[0_8px_0_0_var(--ink)] sm:border-[7px] ${pos}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/brand/dash-${id}.webp`} alt={alt} width={600} height={1231} loading="lazy" className="block h-auto w-full" />
              </div>
            ))}
          </div>
        </Reveal>
      </div>
    </section>
  );
}
