import { after } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { pushTo } from "@/lib/relay/push";
import { crew, ok, route } from "@/lib/relay/server";

export const GET = route(async () => {
  await crew();
  const doubts = await prisma.doubt.findMany({
    orderBy: [{ repliedAt: { sort: "desc", nulls: "first" } }, { createdAt: "asc" }],
    take: 120,
    include: { user: { select: { name: true, phone: true } }, team: { select: { name: true, loginCode: true } }, repliedBy: { select: { name: true } } },
  });
  return ok({
    doubts: doubts.map((d) => ({ id: d.id, category: d.category, body: d.body, where: d.where, reply: d.reply, isPublic: d.isPublic, at: d.createdAt.getTime(), repliedAt: d.repliedAt?.getTime() ?? null, by: d.user.name, phone: d.user.phone, team: d.team && `${d.team.loginCode} · ${d.team.name}`, repliedBy: d.repliedBy?.name ?? null })),
  });
});

export const POST = route(async (request: Request) => {
  const user = await crew();
  const { id, reply, isPublic } = z.object({ id: z.string().max(40), reply: z.string().trim().min(1, "Write a reply").max(2000), isPublic: z.boolean() }).parse(await request.json());
  const d = await prisma.doubt.update({ where: { id }, data: { reply, isPublic, repliedById: user.id, repliedAt: new Date() } });
  after(() => pushTo({ id: d.userId }, { title: "Your doubt has an answer", body: reply, url: "/dashboard#ask" }));
  return ok({ ok: true });
});
