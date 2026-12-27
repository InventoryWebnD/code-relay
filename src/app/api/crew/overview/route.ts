import { prisma } from "@/lib/prisma";
import { crew, ok, route } from "@/lib/relay/server";

export const GET = route(async () => {
  const user = await crew();
  const [teams, people, checkedIn, onCampus, inVenue, openDoubts, submitted, recent] = await Promise.all([
    prisma.team.count({ where: { loginCode: { not: null } } }),
    prisma.pass.count(),
    prisma.pass.count({ where: { checkedInAt: { not: null } } }),
    prisma.pass.count({ where: { onCampus: true } }),
    prisma.pass.count({ where: { inVenue: true } }),
    prisma.doubt.count({ where: { repliedAt: null } }),
    prisma.finaleEntry.count({ where: { submittedAt: { not: null } } }),
    prisma.gateScan.findMany({ orderBy: { at: "desc" }, take: 25, include: { pass: { include: { user: { select: { name: true } } } } } }),
  ]);
  return ok({
    role: user.role,
    name: user.name,
    counts: { teams, people, checkedIn, onCampus, inVenue, openDoubts, submitted },
    recent: recent.map((s) => ({ id: s.id, name: s.pass.user.name, code: s.pass.code, gate: s.gate, direction: s.direction, method: s.method, at: s.at.getTime() })),
  });
});
