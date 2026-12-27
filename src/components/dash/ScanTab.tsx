"use client";

import { useEffect, useState } from "react";
import { GATES, isGate, type GateId } from "@/data/finale";
import Scanner from "./Scanner";
import { Icon } from "./icons";
import { api, ApiError, fmtTime, useDash } from "./store";
import { WebbySprite } from "@/components/world/Webby";
import { Btn, Title } from "./ui";

export const GATE_KEY = "cr5-gate";

export function readPoster(text: string): { gate: GateId; key: string } | null {
  try {
    const u = new URL(text, location.origin);
    const g = u.searchParams.get("g");
    const k = u.searchParams.get("k");
    return u.pathname.replace(/\/$/, "").endsWith("/gate") && isGate(g) && k ? { gate: g, key: k } : null;
  } catch {
    return null;
  }
}

export default function ScanTab() {
  const { data, preview, patch, refresh, toast, go, now } = useDash();
  const [poster, setPoster] = useState<{ gate: GateId; key: string } | null>(null);
  const [busy, setBusy] = useState<"IN" | "OUT" | null>(null);
  const [done, setDone] = useState<{ direction: "IN" | "OUT"; gate: GateId; at: number } | null>(null);
  const [wrong, setWrong] = useState(false);

  // scanned with the phone's own camera app: /gate left the poster here for us
  useEffect(() => {
    const pick = () => {
      const saved = sessionStorage.getItem(GATE_KEY);
      sessionStorage.removeItem(GATE_KEY);
      const p = saved && readPoster(saved);
      if (p) setPoster(p);
    };
    pick();
  }, []);

  const gate = GATES.find((g) => g.id === (poster?.gate ?? done?.gate));
  const inside = poster?.gate === "venue" ? data.pass.inVenue : data.pass.onCampus;

  const cross = async (direction: "IN" | "OUT") => {
    if (!poster) return;
    setBusy(direction);
    try {
      const at = preview ? now() : (await api<{ at: number }>("/api/me/gate", "POST", { ...poster, direction })).at;
      if (preview) {
        patch((d) => ({
          ...d,
          pass: { ...d.pass, checkedIn: true, ...(poster.gate === "campus" ? { onCampus: direction === "IN" } : { inVenue: direction === "IN" }) },
          scans: [{ id: String(at), gate: poster.gate, direction, method: "POSTER", at }, ...d.scans],
        }));
      } else await refresh();
      navigator.vibrate?.(80);
      setDone({ direction, gate: poster.gate, at });
      setPoster(null);
    } catch (e) {
      toast((e as ApiError).message, "bad");
    }
    setBusy(null);
  };

  if (done) {
    const going = done.direction === "IN";
    return (
      <div className="mx-auto max-w-[680px]">
        {/* the finish line you just crossed */}
        <div className="-mx-5 overflow-hidden bg-[#1e7d52] text-white sm:mx-0 sm:rounded-xl">
          <span aria-hidden className="block h-[28px] bg-[conic-gradient(#fff8ef_25%,#1d060c_0_50%,#fff8ef_0_75%,#1d060c_0)] bg-[length:28px_28px]" />
          <div className="flex items-end gap-2 px-6 pt-8">
            <div className="min-w-0 flex-1 pb-9">
              <h1 className="font-display text-[clamp(34px,10vw,46px)] !normal-case !leading-none">{going ? "You're in" : "You're out"}</h1>
              <p className="mt-3 text-[18px] font-semibold">{gate?.name}</p>
              <p className="text-[17px] tabular-nums">{fmtTime(done.at)}</p>
            </div>
            <WebbySprite pose={going ? "star" : "wave"} className="h-[180px] w-auto shrink-0" />
          </div>
        </div>
        <Btn className="mt-5 w-full" tone="paper" onClick={() => go("pass")}>
          Back to my pass
        </Btn>
      </div>
    );
  }

  if (poster) {
    const order: ("IN" | "OUT")[] = inside ? ["OUT", "IN"] : ["IN", "OUT"];
    return (
      <div className="mx-auto max-w-[680px]">
        <Title sub={gate?.hint}>{gate?.name ?? "Gate"}</Title>
        <div className="grid gap-3">
          {order.map((d, i) => (
            <Btn key={d} tone={i === 0 ? "sun" : "paper"} disabled={busy !== null} busy={busy === d} onClick={() => cross(d)} className={i === 0 ? "min-h-[120px] !text-[22px]" : ""}>
              <Icon name={d === "IN" ? "in" : "out"} /> {d === "IN" ? "I'm going in" : "I'm going out"}
            </Btn>
          ))}
          <button type="button" onClick={() => setPoster(null)} className="min-h-[44px] text-[15px] font-bold underline underline-offset-4">
            Cancel
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[680px]">
      <Title sub="Point your camera at the gate poster.">Scan a gate</Title>
      <Scanner
        className="-mx-5 h-[min(58dvh,520px)] !w-auto sm:mx-0 sm:rounded-xl"
        onText={(text) => {
          const p = readPoster(text);
          setWrong(!p);
          if (p) setPoster(p);
        }}
      />
      <p role="status" className="mt-3 min-h-[24px] text-[16px] font-bold text-[var(--sun)]">
        {wrong && "That's not a Code Relay gate poster."}
      </p>
      <p className="text-[16px] text-[var(--ink)]/75">Volunteer at the gate instead? Show them your live pass.</p>
      {preview && (
        <Btn tone="paper" className="mt-4 w-full" onClick={() => setPoster({ gate: "campus", key: "sample" })}>
          Try it with a sample poster
        </Btn>
      )}
    </div>
  );
}
