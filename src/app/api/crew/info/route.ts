import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { PLACES } from "@/data/campus";
import { GATES } from "@/data/finale";
import { gateSignature } from "@/lib/relay/secrets";
import { crew, getInfo, ok, route } from "@/lib/relay/server";

const when = z.iso.datetime({ offset: true }).nullable();
const text = (n: number) => z.string().trim().max(n).nullable();
// anywhere on or right around the campus
const spot = z.tuple([z.number().min(20.139).max(20.158), z.number().min(85.655).max(85.689)]);
const schema = z.object({
  reportingAt: when,
  hackStartsAt: when,
  hackEndsAt: when,
  submissionDeadline: when,
  venuePlace: z.string().refine((id) => PLACES.some((p) => p.id === id), "Pick a place on the map").nullable(),
  venueRoom: text(80),
  wifiName: text(80),
  stayNote: text(600),
  contacts: z.array(z.object({ name: z.string().trim().min(1).max(60), role: z.string().trim().max(60), phone: z.string().trim().regex(/^\+?[\d\s-]{3,18}$/, "Check the phone number") })).max(20),
  faqs: z.array(z.object({ q: z.string().trim().min(3).max(160), a: z.string().trim().min(2).max(1000) })).max(30),
  pins: z.partialRecord(z.enum(PLACES.map((p) => p.id) as [string, ...string[]]), spot).optional(),
  paths: z.array(z.object({ id: z.string().max(40), name: z.string().trim().min(2, "Give the path a name").max(40), pts: z.array(spot).min(2).max(60) })).max(40).optional(),
});

export const GET = route(async () => {
  await crew("ADMIN");
  return ok({ info: await getInfo(), posters: GATES.map((g) => ({ ...g, path: `/gate?g=${g.id}&k=${gateSignature(g.id)}` })) });
});

export const PUT = route(async (request: Request) => {
  await crew("ADMIN");
  // each desk saves only its own part: the rest stays as it is
  const part = schema.partial().parse(await request.json());
  const value = { ...(await getInfo()), ...part } as object;
  await prisma.eventInfo.upsert({ where: { key: "finale" }, create: { key: "finale", value }, update: { value } });
  return ok({ ok: true });
});
