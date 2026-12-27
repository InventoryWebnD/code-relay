"use client";

import { useState } from "react";
import { placesWith } from "@/data/campus";
import type { FinaleInfo } from "@/data/finale";
import CampusMap, { boxOf, spotOf } from "@/components/dash/CampusMap";
import { api, type ApiError } from "@/components/dash/store";
import { Btn, Field, inputClass, Rows } from "@/components/dash/ui";
import { gapToRoad, metresText, onCampus, toLatLng, type XY } from "@/lib/campus/route";
import { useCrew, useLoad } from "./context";

/** Organisers draw walking paths and move pins; every student's map follows. */
export default function MapDesk() {
  const { data, reload } = useLoad<{ info: FinaleInfo }>("/api/crew/info");
  const { say } = useCrew();
  const [mode, setMode] = useState<"path" | "pin" | null>(null);
  const [pts, setPts] = useState<XY[]>([]);
  const [name, setName] = useState("");
  const [place, setPlace] = useState("sanjeevani");
  const [busy, setBusy] = useState(false);
  if (!data) return <p className="py-10 text-[16px] font-bold">Loading…</p>;

  const { pins = {}, paths = [] } = data.info;
  const places = placesWith(pins);
  const chosen = places.find((p) => p.id === place)!;
  const end = () => {
    setMode(null);
    setPts([]);
    setName("");
  };
  const save = async (part: Partial<FinaleInfo>, done: string) => {
    setBusy(true);
    try {
      await api("/api/crew/info", "PUT", part);
      await reload();
      say(done);
      end();
    } catch (e) {
      say((e as ApiError).message, true);
    }
    setBusy(false);
  };
  const tap = (p: XY) => {
    if (!onCampus(p)) return say("That's outside the campus.", true);
    setPts(mode === "pin" ? [p] : pts.length < 60 ? [...pts, p] : pts);
  };
  const length = pts.slice(1).reduce((n, p, i) => n + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
  const loose = mode === "path" && pts.length > 1 && [pts[0], pts[pts.length - 1]].some((p) => gapToRoad(p) > 25);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:items-start">
      <div className="sticky top-[62px] z-20 -mx-4 h-[50dvh] sm:mx-0 lg:h-[calc(100dvh-190px)] [&>div]:sm:rounded-xl">
        <CampusMap
          show={places}
          selected={mode === "pin" ? chosen : null}
          onTap={mode ? tap : undefined}
          paths={paths}
          draft={pts}
          frame={mode === "pin" && chosen.at ? boxOf([spotOf(chosen)], 200) : null}
        />
      </div>

      <div>
        {mode === null && (
          <>
            <h2 className="text-[20px] font-bold">Walking paths</h2>
            <p className="mb-4 mt-1 text-[16px] text-[var(--ink)]/75">Directions already use every road and footpath on the map. Draw a path only if people really walk it and it&apos;s missing.</p>
            {paths.length > 0 && (
              <Rows className="mb-4">
                {paths.map((p) => (
                  <li key={p.id} className="flex min-h-[60px] items-center gap-3">
                    <span className="min-w-0 flex-1 truncate text-[17px] font-bold">{p.name}</span>
                    <button type="button" disabled={busy} onClick={() => window.confirm(`Remove “${p.name}”? Directions will stop using it.`) && void save({ paths: paths.filter((x) => x.id !== p.id) }, "Path removed.")} className="min-h-[44px] text-[15px] font-bold underline underline-offset-4">
                      Remove
                    </button>
                  </li>
                ))}
              </Rows>
            )}
            <Btn tone="sun" className="w-full" onClick={() => setMode("path")}>Draw a path</Btn>
            <h2 className="mt-9 text-[20px] font-bold">Pins</h2>
            <p className="mb-4 mt-1 text-[16px] text-[var(--ink)]/75">{places.some((p) => !p.at) ? `${places.filter((p) => !p.at).map((p) => p.short).join(", ")} isn't on the map yet. Place it here.` : "Move a pin if it isn't on the right entrance."}</p>
            <Btn tone="paper" className="w-full" onClick={() => setMode("pin")}>Place or move a pin</Btn>
          </>
        )}

        {mode === "path" && (
          <form onSubmit={(e) => { e.preventDefault(); void save({ paths: [...paths, { id: crypto.randomUUID(), name: name.trim(), pts: pts.map(toLatLng) }] }, "Path saved. Directions use it from now on."); }} className="grid gap-4">
            <h2 className="text-[20px] font-bold">Draw a path</h2>
            <p className="text-[16px] text-[var(--ink)]/75">Tap along the path from one end to the other. Start and finish on a road.</p>
            <p className="text-[17px] font-bold" aria-live="polite">{pts.length < 2 ? `${pts.length} of at least 2 points` : `${pts.length} points, ${metresText(length)}`}</p>
            {loose && <p className="rounded-xl bg-[var(--sun)] px-4 py-3 text-[15px] font-semibold">One end isn&apos;t near a road, so people may be sent across open ground to reach it.</p>}
            <Field label="Name" hint="shown as “Take …”">
              <input required minLength={2} maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="the path behind SAC" className={inputClass} />
            </Field>
            <Btn tone="sun" type="submit" busy={busy} disabled={pts.length < 2 || name.trim().length < 2}>Save path</Btn>
            <div className="grid grid-cols-2 gap-3">
              <Btn tone="paper" type="button" disabled={!pts.length} onClick={() => setPts(pts.slice(0, -1))}>Undo</Btn>
              <Btn tone="paper" type="button" onClick={end}>Cancel</Btn>
            </div>
          </form>
        )}

        {mode === "pin" && (
          <div className="grid gap-4">
            <h2 className="text-[20px] font-bold">Place a pin</h2>
            <Field label="Place">
              <select value={place} onChange={(e) => { setPlace(e.target.value); setPts([]); }} className={inputClass}>
                {places.map((p) => <option key={p.id} value={p.id}>{p.name}{p.at ? "" : " (not placed)"}</option>)}
              </select>
            </Field>
            <p className="text-[16px] text-[var(--ink)]/75">Tap the map right at the entrance.</p>
            <Btn tone="sun" busy={busy} disabled={!pts.length} onClick={() => void save({ pins: { ...pins, [place]: toLatLng(pts[0]) } }, `${chosen.short} is pinned.`)}>Save pin</Btn>
            {pins[place] && (
              <Btn tone="paper" disabled={busy} onClick={() => void save({ pins: Object.fromEntries(Object.entries(pins).filter(([k]) => k !== place)) }, "Pin reset.")}>Undo the crew&apos;s pin</Btn>
            )}
            <Btn tone="paper" onClick={end}>Cancel</Btn>
          </div>
        )}
      </div>
    </div>
  );
}
