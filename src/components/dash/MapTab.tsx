"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { PLACE_KINDS, placeByName, placesWith, type Place } from "@/data/campus";
import { findRoute, metresText, onCampus, toXY, type XY } from "@/lib/campus/route";
import CampusMap, { boxOf, spotOf, type Box } from "./CampusMap";
import { Icon } from "./icons";
import { useDash } from "./store";
import { Btn } from "./ui";

type Gps = "off" | "asking" | "on" | "away" | "blocked";
const TURN_ICON: Record<string, string> = { start: "straight", path: "walk", end: "map" };

export default function MapTab({ focus, walk }: { focus?: string; walk?: boolean }) {
  const { data, preview } = useDash();
  const { info, pass } = data;
  const places = useMemo(() => placesWith(info.pins), [info.pins]);
  const byId = useCallback((id?: string | null) => places.find((p) => p.id === id) ?? null, [places]);
  const hall = byId(info.venuePlace);
  const hostel = byId(placeByName(pass.hostel)?.id);

  const [picked, setPicked] = useState<string | null>(focus ?? null);
  const [to, setTo] = useState<string | null>(null);
  const [from, setFrom] = useState<string | null>(null);
  const [me, setMe] = useState<XY | null>(null);
  const [gps, setGps] = useState<Gps>("off");
  const [open, setOpen] = useState(false);
  const [look, setLook] = useState<XY | null>(null);
  const watch = useRef(0);

  /** starts following the phone; tells us if it's on campus */
  const follow = useCallback(
    () =>
      new Promise<boolean>((done) => {
        if (!navigator.geolocation) {
          setGps("blocked");
          return done(false);
        }
        setGps("asking");
        navigator.geolocation.clearWatch(watch.current);
        watch.current = navigator.geolocation.watchPosition(
          ({ coords }) => {
            const p = toXY([coords.latitude, coords.longitude]);
            const here = onCampus(p);
            setGps(here ? "on" : "away");
            // ignore the jitter of a phone standing still
            setMe((old) => (!here ? null : old && Math.hypot(old[0] - p[0], old[1] - p[1]) < 6 ? old : p));
            done(here);
          },
          (e) => {
            setGps(e.code === e.PERMISSION_DENIED ? "blocked" : "away");
            done(false);
          },
          { enableHighAccuracy: true, maximumAge: 4000, timeout: 12_000 },
        );
      }),
    [],
  );
  useEffect(() => () => navigator.geolocation?.clearWatch(watch.current), []);

  const directions = useCallback(
    async (id: string) => {
      setTo(id);
      setPicked(null);
      setLook(null);
      setOpen(false);
      // somewhere sensible at once, then the real position if the phone gives it
      const start = [hostel, hall, ...places].find((p) => p?.at && p.id !== id);
      setFrom(start?.id ?? null);
      if (await follow()) setFrom("me");
    },
    [follow, hall, hostel, places],
  );

  // links from the itinerary, the hostel page and so on
  useEffect(() => {
    const id = window.setTimeout(() => {
      if (!focus) return;
      const place = byId(focus);
      if (walk && place?.at) void directions(focus);
      else {
        setTo(null);
        setPicked(focus);
      }
    }, 0);
    return () => window.clearTimeout(id);
    // only when the link itself changes, not when the crew's data refreshes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus, walk]);

  const end = byId(to);
  const begin = from === "me" ? null : byId(from);
  const route = useMemo(() => {
    const a = from === "me" ? me : begin?.at && spotOf(begin);
    if (!a || !end?.at) return null;
    return findRoute(a, spotOf(end), { extra: info.paths, toName: end.short, fromName: begin?.short, skip: [end.id] });
  }, [from, me, begin, end, info.paths]);

  const chosen = byId(picked);
  /* a walk is framed when its ends change, not on every step of it */
  const [frame, setFrame] = useState<{ key: string; box: Box } | null>(null);
  const key = look ? `look${look}` : route ? `${from}>${to}` : chosen?.at ? chosen.id : "";
  if (key && frame?.key !== key) setFrame({ key, box: look ? boxOf([look], 130) : route ? boxOf([...route.pts, ...route.lead, ...route.tail], 40) : boxOf([spotOf(chosen!)], 260) });

  /* how much of the map the panels cover */
  const top = useRef<HTMLDivElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const [pad, setPad] = useState({ top: 90, bottom: 260, left: 0, right: 52 });
  useEffect(() => {
    const measure = () => {
      const wide = window.matchMedia("(min-width: 1024px)").matches;
      setPad(wide ? { top: 24, bottom: 24, left: 420, right: 70 } : { top: (top.current?.offsetHeight ?? 0) + 40, bottom: (sheet.current?.offsetHeight ?? 0) + 8, left: 0, right: 52 });
    };
    const ro = new ResizeObserver(measure);
    if (top.current) ro.observe(top.current);
    if (sheet.current) ro.observe(sheet.current);
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  const tag = (p: Place) => (p.id === hall?.id ? "Hackathon hall" : p.id === hostel?.id ? "Your hostel" : p.note);
  const dot = (p: Place) => PLACE_KINDS.find((k) => k.id === p.kind)!.color;
  const stop = () => {
    setTo(null);
    setLook(null);
    setPicked(to);
  };
  const options = places.filter((p) => p.at);
  const select = "min-w-0 flex-1 appearance-none truncate bg-transparent py-2.5 text-[16px] font-bold outline-none";
  const live = from === "me";
  const upcoming = route && route.steps[Math.min(1, route.steps.length - 1)];
  // the line from the door to the road doesn't matter once you're standing there
  const there = !!(live && me && end?.at && Math.hypot(me[0] - spotOf(end)[0], me[1] - spotOf(end)[1]) < 45);
  const next = upcoming?.turn === "end" ? upcoming.text : upcoming && `${upcoming.text[0].toLowerCase()}${upcoming.text.slice(1)}`;

  return (
    <div className="fixed inset-x-0 bottom-[calc(72px+env(safe-area-inset-bottom))] top-[var(--strip)] lg:bottom-0 lg:left-[96px]">
      <CampusMap
        show={end ? places.filter((p) => p.id === to || p.id === from) : places}
        selected={end ?? chosen}
        onSelect={(p) => !end && setPicked(p?.id ?? null)}
        me={me}
        route={end ? route : null}
        frame={frame?.box}
        pad={pad}
        paths={info.paths}
        buttons="right-4 lg:right-6"
      />

      {/* on top: my two places, or where from and where to */}
      <div ref={top} className="pointer-events-none absolute inset-x-0 top-0 p-4 pt-[calc(14px+env(safe-area-inset-top))] lg:right-auto lg:w-[420px] lg:p-6 lg:pb-0">
        {end ? (
          <div className="pointer-events-auto flex items-center gap-2 rounded-xl bg-[var(--sheet)] py-1.5 pl-4 pr-1.5">
            <div className="min-w-0 flex-1">
              <label className="flex items-center gap-3 border-b border-[var(--line)]">
                <span className="w-[40px] text-[15px] text-[var(--ink)]/70">From</span>
                <select value={from ?? ""} onChange={(e) => { setFrom(e.target.value); setLook(null); if (e.target.value === "me") void follow(); }} className={select}>
                  <option value="me">Where I am now</option>
                  {options.filter((p) => p.id !== to).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </label>
              <label className="flex items-center gap-3">
                <span className="w-[40px] text-[15px] text-[var(--ink)]/70">To</span>
                <select value={to ?? ""} onChange={(e) => { setTo(e.target.value); setLook(null); if (from === e.target.value) setFrom(to); }} className={select}>
                  {options.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </label>
            </div>
            <button type="button" aria-label="Swap from and to" disabled={live} onClick={() => { setFrom(to); setTo(from); setLook(null); }} className="dash-press grid h-11 w-11 place-items-center disabled:opacity-30">
              <Icon name="swap" />
            </button>
            <button type="button" aria-label="Close directions" onClick={stop} className="dash-press grid h-11 w-11 place-items-center">
              <Icon name="close" />
            </button>
          </div>
        ) : (
          <div className="pointer-events-auto grid grid-cols-2 gap-2.5">
            {([["Your hostel", hostel, pass.hostel ? pass.hostel : "Not allotted yet"], ["Hackathon hall", hall, "Not announced yet"]] as const).map(([label, p, none]) => (
              <button key={label} type="button" disabled={!p} onClick={() => p && setPicked(p.id)} className="dash-press rounded-xl bg-[var(--sheet)] px-4 py-2.5 text-left" style={p ? { boxShadow: `inset 0 -3px 0 ${dot(p)}` } : undefined}>
                <span className="block text-[14px] text-[var(--ink)]/70">{label}</span>
                <span className="block truncate text-[17px] font-bold">{p ? p.short : none}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* below: the list, one place, or the walk */}
      <div ref={sheet} className={`absolute inset-x-0 bottom-0 flex flex-col rounded-t-[20px] bg-[var(--sheet)] shadow-[0_-14px_40px_-10px_rgba(16,2,6,.7)] transition-[max-height] duration-300 lg:inset-x-auto lg:bottom-6 lg:left-6 lg:top-[138px] lg:max-h-none lg:w-[372px] lg:rounded-xl ${open ? "max-h-[72%]" : "max-h-[272px]"}`}>
        {!chosen && (
          <button type="button" aria-expanded={open} aria-label={open ? "Make the list smaller" : "Make the list bigger"} onClick={() => setOpen((v) => !v)} className="grid h-7 w-full shrink-0 place-items-center lg:hidden">
            <span className="h-1 w-11 rounded-full bg-[var(--ink)]/35" />
          </button>
        )}

        {end ? (
          <>
            <div className="shrink-0 px-5 pb-3 lg:pt-5" aria-live="polite">
              {route ? (
                <>
                  <p className="font-display text-[26px] !normal-case !leading-none">
                    {there ? "Here" : `${route.minutes} min`} <span className="ml-1 font-body text-[17px] font-semibold tracking-normal text-[var(--ink)]/75">{there ? "You made it" : `${metresText(route.metres)} on foot`}</span>
                  </p>
                  {live && upcoming && (
                    <p className="mt-3 flex items-center gap-3 rounded-xl bg-[var(--sun)] px-4 py-3 text-[17px] font-bold leading-snug">
                      <Icon name={there ? "map" : (TURN_ICON[upcoming.turn] ?? upcoming.turn)} className="h-7 w-7 shrink-0" />
                      {there ? `You've reached ${end.short}` : `In ${metresText(route.steps[0].metres)}: ${next}`}
                    </p>
                  )}
                  {!live && gps !== "off" && (
                    <p className="mt-2 text-[15px] text-[var(--ink)]/75">
                      {gps === "asking" ? "Finding you…" : gps === "on" ? "You're on campus. Choose “Where I am now” to be guided live." : gps === "blocked" ? "Location is off, so pick where you're starting from above." : `You're not on campus yet, so this starts from ${begin?.short}.`}
                    </p>
                  )}
                </>
              ) : (
                <p className="text-[17px] font-bold">{live && gps === "asking" ? "Finding you…" : live ? "Can't see you on campus. Pick a starting place above." : "Pick a starting place above."}</p>
              )}
            </div>
            {route && (
              <ol className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-[var(--line)] pb-4">
                {route.steps.map((s, i) => (
                  <li key={i}>
                    <button type="button" onClick={() => setLook(s.at)} className="flex w-full items-center gap-4 px-5 py-3 text-left">
                      <Icon name={TURN_ICON[s.turn] ?? s.turn} className={`h-6 w-6 shrink-0 ${s.turn === "end" ? "text-[var(--sun)]" : "text-[var(--ink)]/80"}`} />
                      <span className="min-w-0 flex-1 text-[16px] font-semibold leading-snug">{s.text}</span>
                      {s.metres > 0 && <span className="shrink-0 text-[15px] tabular-nums text-[var(--ink)]/70">{metresText(s.metres)}</span>}
                    </button>
                  </li>
                ))}
              </ol>
            )}
          </>
        ) : chosen ? (
          <div className="px-5 pb-5 pt-4" aria-live="polite">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 text-[15px] text-[var(--ink)]/75">
                  <span className="h-3 w-3 rounded-full" style={{ background: dot(chosen) }} /> {tag(chosen)}
                </p>
                <h1 className="mt-1 text-[22px] font-bold leading-tight">{chosen.name}</h1>
                {chosen.id === hall?.id && info.venueRoom && <p className="mt-0.5 text-[16px]">{info.venueRoom}</p>}
                {!chosen.at && <p className="mt-1 text-[16px] text-[var(--ink)]/80">The crew hasn&apos;t pinned this yet. Ask any volunteer, they&apos;ll take you.</p>}
              </div>
              <button type="button" aria-label="Close" onClick={() => setPicked(null)} className="-mr-2 -mt-1 grid h-11 w-11 shrink-0 place-items-center">
                <Icon name="close" />
              </button>
            </div>
            <div className="mt-4 flex gap-3">
              {chosen.at && (
                <Btn tone="sun" className="flex-1" onClick={() => void directions(chosen.id)}>
                  <Icon name="walk" /> Walk there
                </Btn>
              )}
              {chosen.phone && (
                <a href={`tel:${chosen.phone}`} className="dash-press flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--crimson)] px-3 text-[16px] font-bold">
                  <Icon name="phone" className="h-5 w-5" /> {chosen.phone}
                </a>
              )}
            </div>
          </div>
        ) : (
          <>
            <h1 className="shrink-0 px-5 pb-2 text-[20px] font-bold lg:pt-5">Where to?</h1>
            <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-3">
              {places.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => { setPicked(p.id); setOpen(false); }} className="flex min-h-[56px] w-full items-center gap-4 px-5 py-2 text-left">
                    <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: dot(p) }} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[17px] font-bold leading-tight">{p.kind === "main" ? p.name : p.short}</span>
                      <span className="block text-[15px] text-[var(--ink)]/70">{tag(p)}</span>
                    </span>
                  </button>
                </li>
              ))}
              <li className="px-5 pt-3 text-[13px] text-[var(--ink)]/60">Map data © OpenStreetMap contributors, Overture Maps{preview ? ". Sample hostel and hall." : ""}</li>
            </ul>
          </>
        )}
      </div>
    </div>
  );
}
