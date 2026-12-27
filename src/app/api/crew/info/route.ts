import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { PLACES } from "@/data/campus";
import { GATES } from "@/data/finale";
import { gateSignature } from "@/lib/relay/secrets";
import { crew, getInfo, ok, route } from "@/lib/relay/server";

const when = z.iso.datetime({ offset: true }).nullable();
const text = (n: number) => z.string().trim().max(n).nullable();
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
});

export const GET = route(async () => {
  await crew("ADMIN");
  return ok({ info: await getInfo(), posters: GATES.map((g) => ({ ...g, path: `/gate?g=${g.id}&k=${gateSignature(g.id)}` })) });
});

export const PUT = route(async (request: Request) => {
  await crew("ADMIN");
  const value = schema.parse(await request.json());
  await prisma.eventInfo.upsert({ where: { key: "finale" }, create: { key: "finale", value }, update: { value } });
  return ok({ ok: true });
});
