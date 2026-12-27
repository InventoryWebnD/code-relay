/**
 * IIT Bhubaneswar, Argul: only the places a finalist needs. Positions come from
 * open map data (OpenStreetMap contributors / Overture Maps, release 2026-12-16).
 * `check: true` marks what the open data couldn't confirm; the app says so.
 */
export type PlaceKind = "hack" | "main" | "hostel" | "activity" | "food" | "medical";

export interface Place {
  id: string;
  name: string;
  short: string;
  kind: PlaceKind;
  /** missing = we don't have a confirmed position; the app links to a map search */
  at?: [lat: number, lng: number];
  note: string;
  search?: string;
  phone?: string;
  check?: boolean;
}

export const PLACE_KINDS: { id: PlaceKind; label: string; color: string; ink: string }[] = [
  { id: "hack", label: "Lecture hall", color: "#991B3D", ink: "#F6F0E8" },
  { id: "main", label: "Main building", color: "#15060B", ink: "#F6F0E8" },
  { id: "hostel", label: "Hostels", color: "#1F3478", ink: "#F6F0E8" },
  { id: "activity", label: "Activity", color: "#5AA7A7", ink: "#15060B" },
  { id: "food", label: "Food", color: "#F5B000", ink: "#15060B" },
  { id: "medical", label: "Medical", color: "#C2264F", ink: "#F6F0E8" },
];

/** The night canteens are under the hostels, so their pins sit on the south edge of each building. */
export const PLACES: Place[] = [
  { id: "udayagiri", name: "Udayagiri Lecture Hall", short: "UHL", kind: "hack", at: [20.1462, 85.67471], note: "Lecture halls" },
  { id: "main", name: "Main Building", short: "Main Bldg", kind: "main", at: [20.14828, 85.6711], note: "Centre of the campus" },
  { id: "rushikulya", name: "Rushikulya Hall of Residence", short: "RHR", kind: "hostel", at: [20.14695, 85.66161], note: "Boys' hostel" },
  { id: "brahmaputra", name: "Brahmaputra Hall of Residence", short: "BHR", kind: "hostel", at: [20.14885, 85.66344], note: "Boys' hostel" },
  { id: "ganga", name: "Ganga Hall of Residence", short: "GHR", kind: "hostel", at: [20.15241, 85.66724], note: "Girls' hostel" },
  { id: "sac", name: "Student Activity Centre", short: "SAC", kind: "activity", at: [20.15215, 85.66576], note: "Next to the sports courts" },
  { id: "dominos", name: "Domino's", short: "Domino's", kind: "food", at: [20.14826, 85.66531], note: "A short walk from BHR" },
  { id: "bhr-canteen", name: "BHR Night Canteen", short: "BHR Night Canteen", kind: "food", at: [20.14842, 85.66392], note: "Under Brahmaputra hostel" },
  { id: "rhr-canteen", name: "RHR Night Canteen", short: "RHR Night Canteen", kind: "food", at: [20.14649, 85.6621], note: "Under Rushikulya hostel" },
  { id: "sanjeevani", name: "Sanjeevan Health Centre", short: "Sanjeevani", kind: "medical", note: "Campus health centre", phone: "0674-7139200", search: "Sanjeevan Health Centre, IIT Bhubaneswar, Argul", check: true },
];

export const placeById = (id?: string | null) => PLACES.find((p) => p.id === id);

/** organisers type hostel and place names by hand: match whole words, the longest name wins */
export function placeByName(name?: string | null) {
  const s = ` ${name?.toLowerCase().replace(/[^a-z0-9']+/g, " ").trim()} `;
  let best: { p: Place; n: number } | undefined;
  for (const p of PLACES) {
    for (const word of [p.id, p.short, p.name].map((w) => w.toLowerCase()).filter((w) => w !== "main")) {
      if (s.includes(` ${word} `) && word.length > (best?.n ?? 0)) best = { p, n: word.length };
    }
  }
  return best?.p;
}

const spot = (p: Place) => (p.at ? p.at.join(",") : (p.search ?? `${p.name}, IIT Bhubaneswar, Argul`));
export const directionsUrl = (p: Place) =>
  p.at ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(spot(p))}&travelmode=walking` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(spot(p))}`;
export const CAMPUS_URL = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent("IIT Bhubaneswar, Argul, Jatni, Odisha")}`;
