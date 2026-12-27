"use client";

import { useEffect, useMemo, useState } from "react";
import { placeById, placeByName } from "@/data/campus";
import type { Slot } from "@/lib/relay/types";
import { Icon } from "./icons";
import { dayKey, fmtDay, fmtTime, useDash, useNow } from "./store";
import { Empty, Tabs, Title } from "./ui";

export const SLOT_KINDS: Record<string, { label: string; color: string }> = {
  GENERAL: { label: "General", color: "#5CA6A7" },
  HACK: { label: "Hacking", color: "#E8432F" },
  TALK: { label: "Talk", color: "#8FA8F0" },
  FOOD: { label: "Food", color: "#F5B000" },
  JUDGING: { label: "Judging", color: "#FF8A3D" },
  FUN: { label: "Fun", color: "#F6F0E8" },
};
const STAR_KEY = "cr5-stars-schedule";

export default function ScheduleTab() {
  const { data, go } = useDash();
  const now = useNow(30_000);
  const [stars, setStars] = useState<string[]>([]);
  const [mine, setMine] = useState(false);
  const [day, setDay] = useState<string | null>(null);

  useEffect(() => {
    const load = () => {
      try {
        setStars(JSON.parse(localStorage.getItem(STAR_KEY) ?? "[]"));
      } catch {
        /* unreadable: start fresh */
      }
    };
    load();
  }, []);
  const star = (id: string) =>
    setStars((s) => {
      const next = s.includes(id) ? s.filter((x) => x !== id) : [...s, id];
      localStorage.setItem(STAR_KEY, JSON.stringify(next));
      return next;
    });

  const isMine = (s: Slot) => stars.includes(s.id) || s.audience === data.team.track;
  const days = useMemo(() => [...new Map(data.schedule.map((s) => [dayKey(s.startsAt), s.startsAt])).entries()], [data.schedule]);
  const today = dayKey(now);
  const active = day ?? days.find(([k]) => k >= today)?.[0] ?? days[days.length - 1]?.[0];
  const list = data.schedule.filter((s) => dayKey(s.startsAt) === active && (!mine || isMine(s)));

  return (
    <div className="mx-auto max-w-[680px]">
      <Title
        sub="All times are Indian Standard Time."
        extra={
          days.length > 0 && (
<div className="no-bar mt-6 flex gap-7 overflow-x-auto" role="group" aria-label="Day">
            {days.map(([k, t]) => {
              const on = k === active;
              const [week, date, month] = fmtDay(t).replace(",", "").split(" ");
              return (
                <button key={k} type="button" aria-pressed={on} onClick={() => setDay(k)} className={`shrink-0 pb-2 text-left ${on ? "" : "text-[var(--ink)]/60"}`}>
                  <span className="block font-display text-[44px] !leading-none tracking-[-0.04em]">{date}</span>
                  <span className={`mt-1.5 block text-[15px] font-semibold ${on ? "text-[var(--sun)]" : ""}`}>{k === today ? "Today" : `${week}, ${month}`}</span>
                </button>
              );
            })}
          </div>
          )
        }
      >
        Itinerary
      </Title>
      {data.schedule.length === 0 ? (
        <Empty title="The itinerary isn't out yet">The crew posts every session here first. You&apos;ll get an alert when it&apos;s up.</Empty>
      ) : (
        <>
          <Tabs label="Which sessions" value={mine ? "mine" : "all"} onChange={(v) => setMine(v === "mine")} items={[["all", "All sessions"], ["mine", "My sessions"]]} />

          <ol className="relative mt-2">
            {/* the lane line every session sits on */}
            <span aria-hidden className="absolute bottom-6 left-[85px] top-6 w-[3px] bg-[var(--ink)]/20" />
            {list.map((s) => {
              const end = s.endsAt ?? s.startsAt + 3600_000;
              const live = now >= s.startsAt && now < end;
              const kind = SLOT_KINDS[s.kind] ?? SLOT_KINDS.GENERAL;
              const place = placeById(s.place) ?? placeByName(s.place);
              return (
                <li key={s.id} className={`relative -mx-5 grid grid-cols-[66px_minmax(0,1fr)_44px] gap-x-9 px-5 py-5 sm:-mx-6 sm:px-6 ${live ? "bg-[var(--sun)] sm:rounded-xl" : now >= end ? "opacity-50" : ""}`}>
                  <span aria-hidden className={`absolute left-[98px] top-[27px] h-[15px] w-[15px] rounded-full ring-4 sm:left-[102px] ${live ? "ring-[var(--sun)]" : "ring-[var(--cream)]"}`} style={{ background: live ? "var(--coal)" : kind.color }} />
                  <div className="text-[16px] font-bold tabular-nums">
                    {fmtTime(s.startsAt).replace(/ .m$/, "")}
                    <span className="block text-[14px] font-medium opacity-70">{s.endsAt ? `to ${fmtTime(s.endsAt)}` : fmtTime(s.startsAt).slice(-2)}</span>
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-[19px] font-bold leading-snug">{s.title}</h2>
                    <p className="mt-0.5 text-[15px] opacity-75">
                      {live ? "Happening now" : kind.label}
                      {s.audience !== "ALL" && `, ${s.audience}`}
                    </p>
                    {s.body && <p className="mt-1.5 text-[16px] leading-relaxed opacity-90">{s.body}</p>}
                    {s.place &&
                      (place ? (
                        <button type="button" onClick={() => go(`map/${place.id}/go`)} className="mt-1 flex min-h-[44px] items-center gap-2 text-[16px] font-bold underline underline-offset-4">
                          <Icon name="walk" className="h-5 w-5" /> Walk to {s.place === place.id ? place.short : s.place}
                        </button>
                      ) : (
                        <p className="mt-1.5 text-[16px] font-bold">{s.place}</p>
                      ))}
                  </div>
                  <button type="button" onClick={() => star(s.id)} aria-pressed={stars.includes(s.id)} aria-label={stars.includes(s.id) ? `Remove ${s.title} from my sessions` : `Add ${s.title} to my sessions`} className="dash-press -mt-2 grid h-11 w-11 place-items-center justify-self-end">
                    <svg viewBox="0 0 24 24" className="h-6 w-6" fill={stars.includes(s.id) ? "currentColor" : "none"} stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round" aria-hidden>
                      <path d="m12 4 2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8L7 19l1.1-5.5L4 9.7 9.6 9 12 4Z" />
                    </svg>
                  </button>
                </li>
              );
            })}
          </ol>
          {list.length === 0 && <div className="mt-6"><Empty title="Nothing here yet">{mine ? "Tap the star on any session to keep it here." : "No sessions on this day."}</Empty></div>}
        </>
      )}
    </div>
  );
}
