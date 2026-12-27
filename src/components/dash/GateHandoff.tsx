"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { GATE_KEY } from "./ScanTab";

export default function GateHandoff() {
  const router = useRouter();
  useEffect(() => {
    // kept through sign-in, picked up by the Scan tab
    sessionStorage.setItem(GATE_KEY, location.href);
    router.replace("/dashboard#scan");
  }, [router]);
  return <p className="grid min-h-dvh place-items-center text-[17px] font-bold">Opening the gate…</p>;
}
