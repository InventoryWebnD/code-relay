import { prisma } from "@/lib/prisma";
import { crew, ok, route } from "@/lib/relay/server";
import { realPass, realTeam } from "@/lib/relay/test-team";

export const GET = route(async () => {
  const user = await crew();
  const [teams, people, checkedIn, onCampus, inVenue, openDoubts, submitted, recent] = await Promise.all([
    prisma.team.count({ where: realTeam }),
    prisma.pass.count({ where: realPass }),
    prisma.pass.count({ where: { ...realPass, checkedInAt: { not: null } } }),
    prisma.pass.count({ where: { ...realPass, onCampus: true } }),
    prisma.pass.count({ where: { ...realPass, inVenue: true } }),
    prisma.doubt.count({ where: { repliedAt: null } }),
    prisma.finaleEntry.count({ where: { submittedAt: { not: null }, team: realTeam } }),
    prisma.gateScan.findMany({ orderBy: { at: "desc" }, take: 25, include: { pass: { include: { user: { select: { name: true } } } } } }),
  ]);
  return ok({
    role: user.role,
    name: user.name,
    counts: { teams, people, checkedIn, onCampus, inVenue, openDoubts, submitted },
    recent: recent.map((s) => ({ id: s.id, name: s.pass.user.name, code: s.pass.code, gate: s.gate, direction: s.direction, method: s.method, at: s.at.getTime() })),
  });
});
