import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { DOUBT_CATEGORIES } from "@/data/finale";
import { finaleTeam, me, ok, Problem, route } from "@/lib/relay/server";

const schema = z.object({
  category: z.enum(DOUBT_CATEGORIES.map((c) => c.id) as [string, ...string[]]),
  body: z.string().trim().min(5, "Tell us a little more").max(1000),
  where: z.string().trim().max(80).optional(),
});

export const POST = route(async (request: Request) => {
  const user = await me();
  const data = schema.parse(await request.json());
  const team = await finaleTeam(user.id);
  if (!team) throw new Problem("Only finalists can ask here", 403);
  const recent = await prisma.doubt.count({ where: { userId: user.id, createdAt: { gt: new Date(Date.now() - 3600_000) } } });
  if (recent >= 15) throw new Problem("That's a lot of doubts in an hour! Please find a volunteer, they'll help you faster.", 429);
  const doubt = await prisma.doubt.create({ data: { ...data, where: data.where || null, userId: user.id, teamId: team.id } });
  return ok({ id: doubt.id }, 201);
});
