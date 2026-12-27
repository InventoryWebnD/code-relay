import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { finaleTeam, getInfo, me, ok, Problem, route } from "@/lib/relay/server";

const link = z
  .string()
  .trim()
  .max(400)
  .transform((v) => (v && !/^https?:\/\//i.test(v) ? `https://${v}` : v))
  .refine((v) => !v || /^https?:\/\/[^\s/]+\.[^\s]+$/i.test(v), "Please paste a full link")
  .transform((v) => v || null);

const schema = z.object({
  title: z.string().trim().min(2, "Give your project a name").max(100),
  summary: z.string().trim().max(1500),
  repoUrl: link,
  liveUrl: link,
  videoUrl: link,
  deckUrl: link,
  submit: z.boolean(),
});

export const PUT = route(async (request: Request) => {
  const user = await me();
  const { submit, ...data } = schema.parse(await request.json());
  const team = await finaleTeam(user.id);
  if (!team) throw new Problem("Only finalists can submit", 403);
  const { submissionDeadline } = await getInfo();
  if (submissionDeadline && Date.now() > Date.parse(submissionDeadline)) throw new Problem("Submissions have closed. Please talk to an organiser.", 403);
  if (submit && !data.repoUrl) throw new Problem("Add your GitHub repo link before you submit");
  if (submit && data.summary.length < 20) throw new Problem("Write a line or two about what you built before you submit");

  const fields = { ...data, updatedBy: user.name, ...(submit ? { submittedAt: new Date() } : {}) };
  const entry = await prisma.finaleEntry.upsert({ where: { teamId: team.id }, create: { ...fields, teamId: team.id }, update: fields });
  return ok({ submittedAt: entry.submittedAt?.getTime() ?? null });
});
