import type { Metadata } from "next";
import Dash from "@/components/dash/Dash";

export const metadata: Metadata = { title: "My dashboard | Code Relay 5.0" };

export default function DashboardPage() {
  return <Dash />;
}
