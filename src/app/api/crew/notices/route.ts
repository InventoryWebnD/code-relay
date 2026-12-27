import { after } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { TRACK_OPTIONS } from "@/data/finale";
import { audienceWhere, pushTo } from "@/lib/relay/push";
import { normaliseCode } from "@/lib/relay/secrets";
import { crew, ok, Problem, route } from "@/lib/relay/server";

const schema = z.object({
  title: z.string().trim().min(3, "Give it a short title").max(90),
  body: z.string().trim().min(3, "Write the message").max(2000),
  urgent: z.boolean().default(false),
  /** ALL, a track name, or a team code such as CR5-042 */
  audience: z.string().trim().max(40).default("ALL"),
  link: z.string().trim().url("Paste a full link").startsWith("https://", "Links must start with https://").max(400).or(z.literal("")).optional(),
});

export const GET = route(async () => {
  await crew();
  const notices = await prisma.notice.findMany({ orderBy: { createdAt: "desc" }, take: 60, include: { team: { select: { name: true, loginCode: true } }, createdBy: { select: { name: true } } } });
  return ok({ notices: notices.map((n) => ({ id: n.id, title: n.title, body: n.body, urgent: n.urgent, audience: n.team ? `${n.team.loginCode} · ${n.team.name}` : n.audience, by: n.createdBy?.name ?? null, at: n.createdAt.getTime() })) });
});

export const POST = route(async (request: Request) => {
  const user = await crew("ADMIN");
  const { audience, link, ...data } = schema.parse(await request.json());
  let teamId: string | null = null;
  let group = "ALL";
  if ((TRACK_OPTIONS as readonly string[]).includes(audience)) group = audience;
  else if (audience !== "ALL") {
    const team = await prisma.team.findUnique({ where: { loginCode: normaliseCode(audience) } });
    if (!team) throw new Problem(`No team called ${audience}`, 404);
    teamId = team.id;
  }
  const notice = await prisma.notice.create({ data: { ...data, link: link || null, audience: group, teamId, createdById: user.id } });
  after(() => pushTo(audienceWhere(notice), { title: notice.title, body: notice.body, url: "/dashboard#alerts", urgent: notice.urgent }));
  return ok({ id: notice.id }, 201);
});

export const DELETE = route(async (request: Request) => {
  await crew("ADMIN");
  const { id } = z.object({ id: z.string().max(40) }).parse(await request.json());
  await prisma.notice.deleteMany({ where: { id } });
  return ok({ ok: true });
});
