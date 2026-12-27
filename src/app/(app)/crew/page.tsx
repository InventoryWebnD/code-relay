import type { Metadata } from "next";
import Crew from "@/components/crew/Crew";

export const metadata: Metadata = { title: "Crew desk | Code Relay 5.0" };

export default function CrewPage() {
  return <Crew />;
}
