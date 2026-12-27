import type { FinaleInfo } from "@/data/finale";

export interface Scan {
  id: string;
  gate: string;
  direction: "IN" | "OUT";
  method: "VOLUNTEER" | "POSTER";
  at: number;
}
export interface NoticeView {
  id: string;
  title: string;
  body: string;
  urgent: boolean;
  link: string | null;
  forTeam: boolean;
  at: number;
}
export interface Slot {
  id: string;
  title: string;
  body: string | null;
  kind: string;
  place: string | null;
  audience: string;
  startsAt: number;
  endsAt: number | null;
}
export interface DoubtView {
  id: string;
  category: string;
  body: string;
  where: string | null;
  reply: string | null;
  at: number;
  repliedAt: number | null;
  mine: boolean;
  by: string;
}
export interface Entry {
  title: string;
  summary: string;
  repoUrl: string | null;
  liveUrl: string | null;
  videoUrl: string | null;
  deckUrl: string | null;
  submittedAt: number | null;
  updatedAt: number;
  updatedBy: string | null;
}
export interface Dashboard {
  finalist: true;
  crew: boolean;
  /** server clock, so a phone with a wrong time still shows a valid code */
  now: number;
  you: { id: string; name: string; email: string; phone: string | null; college: string | null };
  pass: {
    code: string;
    secret: string;
    photo: string | null;
    hostel: string | null;
    room: string | null;
    wifiUser: string | null;
    wifiPassword: string | null;
    checkedIn: boolean;
    onCampus: boolean;
    inVenue: boolean;
    noticesReadAt: number;
  };
  team: { name: string; code: string; track: string | null; members: { id: string; name: string; captain: boolean; phone: string | null; college: string | null; checkedIn: boolean; onCampus: boolean }[] };
  entry: Entry | null;
  info: FinaleInfo;
  scans: Scan[];
  notices: NoticeView[];
  schedule: Slot[];
  doubts: DoubtView[];
}

/** what a volunteer sees after a scan or a lookup */
export interface PersonView {
  passCode: string;
  name: string;
  college: string | null;
  phone: string | null;
  photo: string | null;
  team: string;
  teamCode: string;
  track: string | null;
  hostel: string | null;
  room: string | null;
  checkedIn: boolean;
  onCampus: boolean;
  inVenue: boolean;
}
