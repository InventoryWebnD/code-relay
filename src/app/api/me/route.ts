import { prisma } from "@/lib/prisma";
import { finaleTeam, getInfo, me, ok, route } from "@/lib/relay/server";
import type { Dashboard } from "@/lib/relay/types";

/** Everything the student dashboard shows, in one request (it is cached on the phone for offline use). */
export const GET = route(async () => {
  const user = await me();
  const team = await finaleTeam(user.id);
  const self = team?.members.find((m) => m.userId === user.id)?.user;
  const pass = self?.pass;
  const isCrew = user.role === "ADMIN" || user.role === "VOLUNTEER";
  if (!team || !self || !pass) return ok({ finalist: false, crew: isCrew, name: user.name });

  const audiences = ["ALL", ...(team.track ? [team.track] : [])];
  const [info, scans, notices, schedule, doubts, publicDoubts] = await Promise.all([
    getInfo(),
    prisma.gateScan.findMany({ where: { passId: pass.id }, orderBy: { at: "desc" }, take: 30 }),
    prisma.notice.findMany({ where: { OR: [{ teamId: team.id }, { teamId: null, audience: { in: audiences } }] }, orderBy: { createdAt: "desc" }, take: 60 }),
    prisma.scheduleItem.findMany({ orderBy: { startsAt: "asc" } }),
    prisma.doubt.findMany({ where: { OR: [{ userId: user.id }, { teamId: team.id }] }, orderBy: { createdAt: "desc" }, take: 40, include: { user: { select: { name: true } } } }),
    prisma.doubt.findMany({ where: { isPublic: true, repliedAt: { not: null }, NOT: { teamId: team.id } }, orderBy: { repliedAt: "desc" }, take: 30 }),
  ]);

  const body: Dashboard = {
    finalist: true,
    crew: isCrew,
    now: Date.now(),
    you: { id: self.id, name: self.name ?? "Finalist", email: self.email, phone: self.phone, college: self.institution },
    pass: {
      code: pass.code,
      secret: pass.secret,
      photo: pass.photo,
      hostel: pass.hostel,
      room: pass.room,
      wifiUser: pass.wifiUser,
      wifiPassword: pass.wifiPassword,
      checkedIn: Boolean(pass.checkedInAt),
      onCampus: pass.onCampus,
      inVenue: pass.inVenue,
      noticesReadAt: pass.noticesReadAt?.getTime() ?? 0,
    },
    team: {
      name: team.name,
      code: team.loginCode!,
      track: team.track,
      members: team.members.map((m) => ({ id: m.userId, name: m.user.name ?? "Teammate", captain: m.isCaptain, phone: m.user.phone, college: m.user.institution, checkedIn: Boolean(m.user.pass?.checkedInAt), onCampus: Boolean(m.user.pass?.onCampus) })),
    },
    entry: team.entry && {
      title: team.entry.title,
      summary: team.entry.summary,
      repoUrl: team.entry.repoUrl,
      liveUrl: team.entry.liveUrl,
      videoUrl: team.entry.videoUrl,
      deckUrl: team.entry.deckUrl,
      submittedAt: team.entry.submittedAt?.getTime() ?? null,
      updatedAt: team.entry.updatedAt.getTime(),
      updatedBy: team.entry.updatedBy,
    },
    info,
    scans: scans.map((s) => ({ id: s.id, gate: s.gate, direction: s.direction, method: s.method, at: s.at.getTime() })),
    notices: notices.map((n) => ({ id: n.id, title: n.title, body: n.body, urgent: n.urgent, link: n.link, forTeam: Boolean(n.teamId), at: n.createdAt.getTime() })),
    schedule: schedule.map((s) => ({ id: s.id, title: s.title, body: s.body, kind: s.kind, place: s.place, audience: s.audience, startsAt: s.startsAt.getTime(), endsAt: s.endsAt?.getTime() ?? null })),
    doubts: [
      ...doubts.map((d) => ({ id: d.id, category: d.category, body: d.body, where: d.where, reply: d.reply, at: d.createdAt.getTime(), repliedAt: d.repliedAt?.getTime() ?? null, mine: true, by: d.userId === user.id ? "You" : (d.user.name ?? "Teammate") })),
      ...publicDoubts.map((d) => ({ id: d.id, category: d.category, body: d.body, where: null, reply: d.reply, at: d.createdAt.getTime(), repliedAt: d.repliedAt?.getTime() ?? null, mine: false, by: "A fellow finalist" })),
    ],
  };
  return ok(body);
});
