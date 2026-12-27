"use client";

import { useEffect, useMemo, useState } from "react";
import { placeById, placeByName } from "@/data/campus";
import type { Slot } from "@/lib/relay/types";
import { Icon } from "./icons";
import { dayKey, fmtDay, fmtTime, useDash, useNow } from "./store";
import { Chip, ChipRow, Empty, Title } from "./ui";

export const SLOT_KINDS: Record<string, { label: string; color: string }> = {
  GENERAL: { label: "General", color: "#5AA7A7" },
  HACK: { label: "Hacking", color: "#991B3D" },
  TALK: { label: "Talk", color: "#1F3478" },
  FOOD: { label: "Food", color: "#F5B000" },
  JUDGING: { label: "Judging", color: "#620821" },
  FUN: { label: "Fun", color: "#F2B8C6" },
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
    <div className="mx-auto max-w-[760px]">
      <Title sub="All times are Indian Standard Time.">Itinerary</Title>
      {data.schedule.length === 0 ? (
        <Empty title="The itinerary isn't out yet">The crew posts every session here first. You&apos;ll get an alert when it&apos;s up.</Empty>
      ) : (
        <>
          <div role="group" aria-label="Which sessions" className="mb-3 grid grid-cols-2 rounded-2xl border-2 border-[var(--ink)] bg-[var(--paper)] p-1">
            {[false, true].map((m) => (
              <button key={String(m)} type="button" aria-pressed={mine === m} onClick={() => setMine(m)} className={`min-h-[44px] rounded-xl text-[15px] font-bold ${mine === m ? "bg-[var(--ink)] text-[var(--cream)]" : ""}`}>
                {m ? "My sessions" : "All sessions"}
              </button>
            ))}
          </div>
          <ChipRow label="Day">
            {days.map(([k, t]) => (
              <Chip key={k} on={k === active} onClick={() => setDay(k)}>
                {k === today ? "Today" : fmtDay(t)}
              </Chip>
            ))}
          </ChipRow>

          <ol className="mt-4">
            {list.map((s) => {
              const end = s.endsAt ?? s.startsAt + 3600_000;
              const live = now >= s.startsAt && now < end;
              const kind = SLOT_KINDS[s.kind] ?? SLOT_KINDS.GENERAL;
              const place = placeById(s.place) ?? placeByName(s.place);
              return (
                <li key={s.id} className={`grid grid-cols-[68px_minmax(0,1fr)] ${now >= end ? "opacity-55" : ""}`}>
                  <div className="pt-4 text-[14px] font-bold tabular-nums">
                    {fmtTime(s.startsAt)}
                    {s.endsAt && <span className="block font-medium text-[var(--ink)]/60">{fmtTime(s.endsAt)}</span>}
                  </div>
                  <div className="relative border-l-[5px] pb-3 pl-4" style={{ borderColor: kind.color }}>
                    <div className={`rounded-[18px] border-2 border-[var(--ink)] p-4 ${live ? "bg-[var(--sun)]" : "bg-[var(--paper)]"}`}>
                      <div className="flex items-start gap-3">
                        <div className="min-w-0 flex-1">
                          <p className="text-[13px] font-semibold text-[var(--ink)]/70">
                            {live ? "Happening now" : kind.label}
                            {s.audience !== "ALL" && ` · ${s.audience}`}
                          </p>
                          <h2 className="mt-0.5 text-[18px] font-bold leading-snug">{s.title}</h2>
                        </div>
                        <button type="button" onClick={() => star(s.id)} aria-pressed={stars.includes(s.id)} aria-label={stars.includes(s.id) ? `Remove ${s.title} from my sessions` : `Add ${s.title} to my sessions`} className="dash-press -mr-1 -mt-1 grid h-11 w-11 shrink-0 place-items-center">
                          <svg viewBox="0 0 24 24" className="h-6 w-6" fill={stars.includes(s.id) ? "var(--crimson)" : "none"} stroke="currentColor" strokeWidth={2} strokeLinejoin="round" aria-hidden>
                            <path d="m12 4 2.4 5 5.6.7-4.1 3.8 1.1 5.5-5-2.8L7 19l1.1-5.5L4 9.7 9.6 9 12 4Z" />
                          </svg>
                        </button>
                      </div>
                      {s.body && <p className="mt-1.5 text-[15px] leading-relaxed text-[var(--ink)]/80">{s.body}</p>}
                      {s.place &&
                        (place ? (
                          <button type="button" onClick={() => go(`map/${place.id}`)} className="mt-2 flex min-h-[44px] items-center gap-1.5 text-[15px] font-bold underline underline-offset-4">
                            <Icon name="map" className="h-5 w-5" /> {s.place === place.id ? place.short : s.place}
                          </button>
                        ) : (
                          <p className="mt-2 flex items-center gap-1.5 text-[15px] font-bold">
                            <Icon name="map" className="h-5 w-5" /> {s.place}
                          </p>
                        ))}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
          {list.length === 0 && <Empty title="Nothing here yet">{mine ? "Tap the star on any session to keep it here." : "No sessions on this day."}</Empty>}
        </>
      )}
    </div>
  );
}
