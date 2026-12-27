"use client";

import { useState } from "react";
import { CAMPUS_URL, directionsUrl, PLACE_KINDS, placeById, placeByName, PLACES, type Place, type PlaceKind } from "@/data/campus";
import CampusMap from "./CampusMap";
import { Icon } from "./icons";
import { useDash } from "./store";
import { Chip, ChipRow, Title } from "./ui";

export default function MapTab({ focus }: { focus?: string }) {
  const { data, toast } = useDash();
  const hall = placeById(data.info.venuePlace);
  const hostel = placeByName(data.pass.hostel);
  const [kind, setKind] = useState<PlaceKind | null>(null);
  const [picked, setPicked] = useState<Place | null>(() => placeById(focus) ?? null);
  const [here, setHere] = useState<[number, number] | null>(null);
  const [seen, setSeen] = useState(focus);
  if (focus !== seen) {
    setSeen(focus);
    setPicked(placeById(focus) ?? null);
  }

  const match = (p: Place) => !kind || p.kind === kind;
  const show = PLACES.filter((p) => match(p) || p === picked);
  const tag = (p: Place) => (p === hall ? "Hackathon hall" : p === hostel ? "Your hostel" : p.note);

  const locate = () => {
    if (!navigator.geolocation) return toast("This phone can't share its location here.", "bad");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const inside = coords.latitude > 20.1405 && coords.latitude < 20.156 && coords.longitude > 85.6575 && coords.longitude < 85.6865;
        if (!inside) return toast("You're not on campus yet. Use the directions to get here.", "bad");
        setHere([coords.latitude, coords.longitude]);
      },
      () => toast("Location is off. Allow it to see where you are.", "bad"),
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  const card = picked && (
    <div className="rounded-[22px] border-2 border-[var(--ink)] bg-[var(--paper)] p-4 shadow-[0_5px_0_0_var(--ink)]">
      <div className="flex items-start gap-3">
        <span className="mt-1 h-10 w-2 shrink-0 rounded-full" style={{ background: PLACE_KINDS.find((k) => k.id === picked.kind)!.color }} />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-[var(--ink)]/65">{tag(picked)}</p>
          <h2 className="text-[18px] font-bold leading-snug">{picked.name}</h2>
          {picked === hall ? data.info.venueRoom && <p className="text-[15px] text-[var(--ink)]/75">{data.info.venueRoom}</p> : picked === hostel && <p className="text-[15px] text-[var(--ink)]/75">{picked.note}</p>}
          {picked.check && <p className="mt-1 text-[14px] font-semibold text-[var(--crimson)]">{picked.at ? "Position from open map data, not yet confirmed by the crew." : "Exact spot not on this map yet."}</p>}
        </div>
        <button type="button" aria-label="Close" onClick={() => setPicked(null)} className="-mr-1 -mt-1 grid h-11 w-11 shrink-0 place-items-center">
          <Icon name="close" className="h-5 w-5" />
        </button>
      </div>
      {picked.phone && (
        <a href={`tel:${picked.phone}`} className="dash-press mt-3 flex min-h-[50px] items-center justify-center gap-2 rounded-2xl border-2 border-[var(--ink)] bg-[var(--crimson)] font-bold text-[var(--cream)]">
          <Icon name="phone" className="h-5 w-5" /> Emergency: {picked.phone}
        </a>
      )}
      <a href={directionsUrl(picked)} target="_blank" rel="noreferrer" className="dash-press mt-3 flex min-h-[50px] items-center justify-center gap-2 rounded-2xl border-2 border-[var(--ink)] bg-[var(--sun)] font-bold">
        <Icon name="map" className="h-5 w-5" /> {picked.at ? "Walk there with Google Maps" : "Find it on Google Maps"}
      </a>
    </div>
  );

  return (
    <div>
      <Title sub="Only the places you'll need.">Campus map</Title>
      <ChipRow label="Quick places and categories">
        {hostel && (
          <Chip on={picked === hostel} color="var(--sun)" onClick={() => setPicked(hostel)}>
            My hostel
          </Chip>
        )}
        {hall && (
          <Chip on={picked === hall} color="var(--sun)" onClick={() => setPicked(hall)}>
            Hackathon hall
          </Chip>
        )}
        {PLACE_KINDS.filter((k) => PLACES.filter((p) => p.kind === k.id).length > 1).map((k) => (
          <Chip key={k.id} on={kind === k.id} color={k.color} onClick={() => setKind(kind === k.id ? null : k.id)}>
            {k.label}
          </Chip>
        ))}
      </ChipRow>

      <div className="mt-3 grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="lg:sticky lg:top-6 lg:self-start">
          <div className="relative h-[min(54dvh,520px)] overflow-hidden rounded-[24px] border-2 border-[var(--ink)] lg:h-[calc(100dvh-240px)]">
            <CampusMap show={show} selected={picked} onSelect={setPicked} here={here} />
            <button type="button" onClick={locate} aria-label="Show where I am" className="dash-press absolute bottom-7 right-3 grid h-12 w-12 place-items-center rounded-full border-2 border-[var(--ink)] bg-[var(--paper)]">
              <Icon name="locate" />
            </button>
          </div>
          {/* phones: floats above the bar, so a tapped pin always answers on screen */}
          <div aria-live="polite" className={picked ? "fixed inset-x-3 bottom-[calc(108px+env(safe-area-inset-bottom))] z-30 mx-auto max-w-[520px] lg:static lg:mt-3 lg:max-w-none" : ""}>
            {card}
          </div>
        </div>
        <ul className="divide-y-2 divide-[var(--ink)]/10 self-start rounded-[22px] border-2 border-[var(--ink)] bg-[var(--paper)] px-4">
          {PLACES.filter(match).map((p) => (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => {
                  setPicked(p);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                className="flex min-h-[60px] w-full items-center gap-3 py-2.5 text-left"
              >
                <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: PLACE_KINDS.find((k) => k.id === p.kind)!.color }} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-bold leading-tight">{p.kind === "main" ? p.name : p.short}{p.kind === "hostel" && <span className="font-medium"> · {p.name.split(" ")[0]}</span>}</span>
                  <span className="block text-[14px] text-[var(--ink)]/65">{tag(p)}</span>
                </span>
                <Icon name="next" className="h-4 w-4 shrink-0" />
              </button>
            </li>
          ))}
        </ul>
      </div>
      {!hall && <p className="mt-4 text-[15px] text-[var(--ink)]/70">The hackathon hall will be marked here once the crew confirms it.</p>}
      <p className="mt-3 text-[15px]">
        Still travelling?{" "}
        <a href={CAMPUS_URL} target="_blank" rel="noreferrer" className="font-bold underline underline-offset-4">
          Open the campus in Google Maps
        </a>
      </p>
    </div>
  );
}
