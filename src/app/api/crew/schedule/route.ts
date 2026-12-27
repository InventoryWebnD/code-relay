import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { TRACK_OPTIONS } from "@/data/finale";
import { crew, ok, route } from "@/lib/relay/server";

const schema = z
  .object({
    id: z.string().max(40).optional(),
    title: z.string().trim().min(2, "Give it a title").max(100),
    body: z.string().trim().max(600).optional(),
    kind: z.enum(["GENERAL", "HACK", "TALK", "FOOD", "JUDGING", "FUN"]),
    place: z.string().trim().max(80).optional(),
    audience: z.enum(["ALL", ...TRACK_OPTIONS]),
    startsAt: z.iso.datetime({ offset: true }),
    endsAt: z.iso.datetime({ offset: true }).nullable(),
  })
  .refine((s) => !s.endsAt || Date.parse(s.endsAt) > Date.parse(s.startsAt), "The end is before the start");

export const GET = route(async () => {
  await crew();
  const items = await prisma.scheduleItem.findMany({ orderBy: { startsAt: "asc" } });
  return ok({ items: items.map((s) => ({ id: s.id, title: s.title, body: s.body, kind: s.kind, place: s.place, audience: s.audience, startsAt: s.startsAt.getTime(), endsAt: s.endsAt?.getTime() ?? null })) });
});

export const PUT = route(async (request: Request) => {
  await crew("ADMIN");
  const { id, body, place, startsAt, endsAt, ...rest } = schema.parse(await request.json());
  const data = { ...rest, body: body || null, place: place || null, startsAt: new Date(startsAt), endsAt: endsAt ? new Date(endsAt) : null };
  const item = id ? await prisma.scheduleItem.update({ where: { id }, data }) : await prisma.scheduleItem.create({ data });
  return ok({ id: item.id });
});

export const DELETE = route(async (request: Request) => {
  await crew("ADMIN");
  const { id } = z.object({ id: z.string().max(40) }).parse(await request.json());
  await prisma.scheduleItem.deleteMany({ where: { id } });
  return ok({ ok: true });
});
