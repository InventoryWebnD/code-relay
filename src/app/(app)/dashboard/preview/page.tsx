import type { Metadata } from "next";
import Dash from "@/components/dash/Dash";

export const metadata: Metadata = { title: "Dashboard preview | Code Relay 5.0" };

/** The student dashboard with made-up data: for organisers, sponsors and curious finalists. */
export default function DashboardPreviewPage() {
  return <Dash preview />;
}
