/**
 * Finale (on-campus) settings shared by the student dashboard and the crew
 * desk. Dates, venue, contacts and Wi-Fi are edited in the crew desk, not here.
 */
import { EVENT } from "./cr5";

export const GATES = [
  { id: "campus", name: "Campus gate", hint: "Entering or leaving IIT Bhubaneswar" },
  { id: "venue", name: "Hackathon hall", hint: "Walking into or out of the hacking floor" },
] as const;
export type GateId = (typeof GATES)[number]["id"];
export const isGate = (g: unknown): g is GateId => GATES.some((x) => x.id === g);

export const DOUBT_CATEGORIES = [
  { id: "mentor", label: "Mentor help", hint: "Stuck on code, a model or a contract" },
  { id: "rules", label: "Rules & judging", hint: "Submission, scoring, what's allowed" },
  { id: "stay", label: "Hostel & Wi-Fi", hint: "Room, bedding, internet" },
  { id: "travel", label: "Travel", hint: "Reaching campus, leaving late" },
  { id: "other", label: "Something else", hint: "Anything at all" },
] as const;

export const TRACK_OPTIONS = ["AI & Automation", "AI for Bharat", "Onchain Payments", "AI × Web3"] as const;

export interface Contact {
  name: string;
  role: string;
  phone: string;
}
export interface FinaleInfo {
  reportingAt?: string | null;
  hackStartsAt?: string | null;
  hackEndsAt?: string | null;
  submissionDeadline?: string | null;
  /** id from src/data/campus.ts */
  venuePlace?: string | null;
  venueRoom?: string | null;
  wifiName?: string | null;
  stayNote?: string | null;
  contacts: Contact[];
  faqs: { q: string; a: string }[];
  /** map pins the crew has set, by place id */
  pins?: Record<string, [number, number]>;
  /** walking paths the crew has drawn */
  paths?: { id: string; name: string; pts: [number, number][] }[];
}

export const DEFAULT_INFO: FinaleInfo = {
  contacts: [{ name: EVENT.contact.name, role: "Secretary, WebnD", phone: EVENT.contact.phone }],
  faqs: [],
};

/** Answers that hold whatever the final dates are. Organisers add more in the crew desk. */
export const FINALE_FAQS = [
  { q: "How does the live QR work?", a: "It renews every 5 seconds, so a screenshot won't work. Open your pass, turn your brightness up and show it to the volunteer. It also works without internet once the pass has loaded." },
  { q: "My phone is dead. How do I get in?", a: "Tell the volunteer your team code (CR5-…). They can find you by name and let you in after checking your college ID." },
  { q: "Can I leave campus during the hackathon?", a: "Tell the crew first, then scan out at the gate and scan in again when you're back. Your gate log keeps count." },
  { q: "Can one teammate submit for everyone?", a: "Yes. Any member can save and submit the project, and the whole team sees the same entry. You can edit it until submissions close." },
  { q: "Which tools can we use?", a: "Any stack, framework or model you like. In AI & Automation you can build on TrueForge, but no marks are lost if you don't." },
  { q: "Where do I get help with code at 3 AM?", a: "Dashboard → Ask. Pick “Mentor help”, say where you're sitting, and your doubt lands on the crew desk straight away." },
];

export const PACKING = ["College ID card", "Government photo ID", "Laptop and charger", "Extension board", "Phone charger or power bank", "Warm layer for the night", "Any medicines you take", "Water bottle"];
