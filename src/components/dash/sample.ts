import type { Dashboard } from "@/lib/relay/types";
import { DEFAULT_INFO } from "@/data/finale";

/** Made-up data for /dashboard/preview. Always shown under a "Preview" banner. */
export function sampleDashboard(): Dashboard {
  const now = Date.now();
  const H = 3600_000;
  // hour marks around "now", so the preview always looks mid-hackathon
  const base = Math.floor(now / H) * H;
  const at = (h: number) => base + h * H;
  const iso = (h: number) => new Date(at(h)).toISOString();
  return {
    finalist: true,
    crew: false,
    now,
    you: { id: "u1", name: "Aarohi Sample", email: "aarohi@example.com", phone: null, college: "Example Institute of Technology" },
    pass: { code: "CR5-000-1", secret: "sample-secret-not-a-real-pass", photo: null, hostel: "Ganga (GHR)", room: "204", wifiUser: "sample.user", wifiPassword: "sample-pass", checkedIn: true, onCampus: true, inVenue: true, noticesReadAt: now - 2 * H },
    team: {
      name: "Sample Sprinters",
      code: "CR5-000",
      track: "AI & Automation",
      members: [
        { id: "u1", name: "Aarohi Sample", captain: true, phone: null, college: null, checkedIn: true, onCampus: true },
        { id: "u2", name: "Kabir Example", captain: false, phone: null, college: null, checkedIn: true, onCampus: true },
        { id: "u3", name: "Meera Demo", captain: false, phone: null, college: null, checkedIn: true, onCampus: false },
      ],
    },
    entry: { title: "Baton Agent", summary: "", repoUrl: null, liveUrl: null, videoUrl: null, deckUrl: null, submittedAt: null, updatedAt: now - 0.4 * H, updatedBy: "Kabir Example" },
    info: { ...DEFAULT_INFO, hackStartsAt: iso(-9), hackEndsAt: iso(21), submissionDeadline: iso(20), venuePlace: "udayagiri", venueRoom: "Sample hall", wifiName: "Sample-WiFi", stayNote: null },
    scans: [
      { id: "s3", gate: "venue", direction: "IN", method: "VOLUNTEER", at: now - 1.2 * H },
      { id: "s2", gate: "campus", direction: "IN", method: "POSTER", at: now - 1.5 * H },
      { id: "s1", gate: "campus", direction: "OUT", method: "VOLUNTEER", at: now - 3 * H },
    ],
    notices: [
      { id: "n1", title: "Mentors are on the floor", body: "Raise a doubt from Ask and tell us where you're sitting.", urgent: false, link: null, forTeam: false, at: now - 0.3 * H },
      { id: "n2", title: "Food is being served", body: "Show your live pass at the counter.", urgent: false, link: null, forTeam: false, at: now - 5 * H },
    ],
    schedule: [
      { id: "e1", title: "Opening ceremony", body: "Everyone in the auditorium.", kind: "TALK", place: "Auditorium", audience: "ALL", startsAt: at(-10), endsAt: at(-9) },
      { id: "e2", title: "Hacking begins", body: null, kind: "HACK", place: "udayagiri", audience: "ALL", startsAt: at(-9), endsAt: null },
      { id: "e3", title: "Mentor hour", body: "Bring your blockers.", kind: "GENERAL", place: "udayagiri", audience: "AI & Automation", startsAt: at(0), endsAt: at(1) },
      { id: "e4", title: "Snack break", body: null, kind: "FOOD", place: "bhr-canteen", audience: "ALL", startsAt: at(3), endsAt: at(4) },
      { id: "e5", title: "Submissions close", body: "Submit from Team & project.", kind: "HACK", place: null, audience: "ALL", startsAt: at(20), endsAt: null },
      { id: "e6", title: "Judging", body: null, kind: "JUDGING", place: "udayagiri", audience: "ALL", startsAt: at(22), endsAt: at(24) },
    ],
    doubts: [
      { id: "d1", category: "rules", body: "Can we use a hosted model with a free tier?", where: null, reply: "Yes, any provider or open model is fine.", at: now - 2 * H, repliedAt: now - 1 * H, mine: true, by: "You" },
      { id: "d2", category: "stay", body: "Is the laundry open at night?", where: null, reply: "Please ask at your hostel's front desk.", at: now - 6 * H, repliedAt: now - 5 * H, mine: false, by: "A fellow finalist" },
    ],
  };
}
