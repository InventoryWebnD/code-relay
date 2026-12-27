"use client";

import { useEffect, useState } from "react";
import { GATES, isGate, type GateId } from "@/data/finale";
import Scanner from "./Scanner";
import { Icon } from "./icons";
import { api, ApiError, fmtTime, useDash } from "./store";
import { Btn, Card, Title } from "./ui";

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
    return (
      <div className="mx-auto max-w-[480px]">
        <Card className="bg-[#1e7d52] px-6 py-12 text-center text-white">
          <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-white text-[#1e7d52]">
            <Icon name="check" className="h-10 w-10" />
          </span>
          <h1 className="mt-6 font-display text-[30px] !normal-case !leading-tight">{done.direction === "IN" ? "You're in" : "You're out"}</h1>
          <p className="mt-2 text-[17px]">
            {gate?.name} · {fmtTime(done.at)}
          </p>
        </Card>
        <Btn className="mt-4 w-full" tone="paper" onClick={() => go("pass")}>
          Back to my pass
        </Btn>
      </div>
    );
  }

  if (poster) {
    const order: ("IN" | "OUT")[] = inside ? ["OUT", "IN"] : ["IN", "OUT"];
    return (
      <div className="mx-auto max-w-[480px]">
        <Title sub={gate?.hint}>{gate?.name}</Title>
        <div className="grid gap-3">
          {order.map((d, i) => (
            <Btn key={d} tone={i === 0 ? "sun" : "paper"} disabled={busy !== null} busy={busy === d} onClick={() => cross(d)} className={i === 0 ? "min-h-[92px] !text-[20px]" : ""}>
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
    <div className="mx-auto max-w-[480px]">
      <Title sub="Point your camera at the gate poster.">Scan a gate</Title>
      <Scanner
        onText={(text) => {
          const p = readPoster(text);
          setWrong(!p);
          if (p) setPoster(p);
        }}
      />
      <p role="status" className="mt-3 min-h-[24px] text-center text-[15px] font-semibold text-[var(--crimson)]">
        {wrong && "That's not a Code Relay gate poster."}
      </p>
      <p className="text-center text-[15px] text-[var(--ink)]/70">Volunteer at the gate instead? Show them your live pass.</p>
      {preview && (
        <Btn tone="paper" className="mt-4 w-full" onClick={() => setPoster({ gate: "campus", key: "sample" })}>
          Try it with a sample poster
        </Btn>
      )}
    </div>
  );
}
