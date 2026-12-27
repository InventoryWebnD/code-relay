import type { Metadata } from "next";
import GateHandoff from "@/components/dash/GateHandoff";

export const metadata: Metadata = { title: "Gate scan | Code Relay 5.0" };

/** Where a gate poster leads when it's scanned with the phone's own camera app. */
export default function GatePage() {
  return <GateHandoff />;
}
