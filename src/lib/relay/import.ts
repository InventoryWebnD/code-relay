import { TRACK_OPTIONS } from "@/data/finale";

/** RFC 4180 CSV: quoted fields, doubled quotes, commas/semicolons/tabs, any newline. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^\uFEFF/, "");
  const head = src.slice(0, src.search(/\r?\n|$/));
  const sep = [",", ";", "\t"].reduce((a, b) => (head.split(b).length > head.split(a).length ? b : a));
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (src[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === sep) {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows.map((r) => r.map((v) => v.trim())).filter((r) => r.some(Boolean));
}

/** Which column is which: matches Unstop's export and a plain hand-made sheet. */
const COLUMNS = {
  teamId: [/^team ?id$/, /^team ?(no|number|code)$/],
  team: [/^team ?name$/, /^team$/],
  name: [/^(candidate|participant|member|player|student|full)?('?s)? ?name$/],
  email: [/e-?mail/],
  phone: [/mobile|phone|contact|whatsapp/],
  college: [/organi[sz]ation|college|institut|university/],
  role: [/^(candidate|member|player|team)?('?s)? ?(role|type|position)$/, /leader|captain/],
  track: [/track|domain|problem/],
  hostel: [/hostel|accommodation|stay/],
  room: [/^room/],
  wifiUser: [/wi-?fi.*(user|id|login|name)/],
  wifiPassword: [/wi-?fi.*pass/],
} as const;
type Column = keyof typeof COLUMNS;

export interface ImportRow {
  line: number;
  teamId: string;
  team: string;
  name: string;
  email: string;
  phone: string;
  college: string;
  captain: boolean;
  track: string;
  hostel: string;
  room: string;
  wifiUser: string;
  wifiPassword: string;
}

export function readTrack(v: string) {
  const s = v.toLowerCase();
  if (!s) return "";
  if (/bharat/.test(s)) return "AI for Bharat";
  if (/onchain|on-chain|payment/.test(s)) return "Onchain Payments";
  if (/ai.*web ?3|web ?3.*ai/.test(s)) return "AI × Web3";
  if (/automation/.test(s)) return "AI & Automation";
  return (TRACK_OPTIONS as readonly string[]).find((t) => t.toLowerCase() === s) ?? "";
}

export function readSheet(text: string) {
  const [head, ...body] = parseCsv(text);
  const problems: string[] = [];
  if (!head) return { rows: [], problems: ["The file is empty"], columns: {} };
  const keys = head.map((h) => h.toLowerCase().replace(/[_\s]+/g, " ").trim());
  const at = {} as Record<Column, number>;
  const taken = new Set<number>();
  for (const col of Object.keys(COLUMNS) as Column[]) {
    at[col] = -1;
    for (const re of COLUMNS[col]) {
      const i = keys.findIndex((k, n) => !taken.has(n) && re.test(k));
      if (i >= 0) {
        at[col] = i;
        taken.add(i);
        break;
      }
    }
  }
  for (const need of ["team", "name", "email"] as const) if (at[need] < 0) problems.push(`No “${need}” column found`);
  const columns = Object.fromEntries((Object.keys(at) as Column[]).filter((c) => at[c] >= 0).map((c) => [c, head[at[c]]]));
  if (problems.length) return { rows: [], problems, columns };

  const rows: ImportRow[] = [];
  const seen = new Map<string, number>();
  let team = "";
  let teamId = "";
  body.forEach((r, i) => {
    const get = (c: Column) => (at[c] >= 0 ? (r[at[c]] ?? "") : "").slice(0, 160);
    const line = i + 2;
    // merged cells export as blanks under the first member: carry the team down
    if (get("team")) {
      team = get("team");
      teamId = get("teamId");
    }
    const email = get("email").toLowerCase();
    if (!team) return void problems.push(`Row ${line}: no team name`);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return void problems.push(`Row ${line} (${get("name") || "no name"}): the email looks wrong`);
    if (seen.has(email)) return void problems.push(`Row ${line}: ${email} is already on row ${seen.get(email)}`);
    seen.set(email, line);
    rows.push({
      line, team, teamId, email,
      name: get("name") || email.split("@")[0],
      phone: get("phone"),
      college: get("college"),
      captain: /lead|captain|yes|true/i.test(get("role")),
      track: readTrack(get("track")),
      hostel: get("hostel"),
      room: get("room"),
      wifiUser: get("wifiUser"),
      wifiPassword: get("wifiPassword"),
    });
  });
  return { rows, problems, columns };
}
