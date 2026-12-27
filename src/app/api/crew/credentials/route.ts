import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { teamPassword } from "@/lib/relay/secrets";
import { crew, ok, route } from "@/lib/relay/server";
import { realTeam } from "@/lib/relay/test-team";

/** a cell starting with = + - @ would run as a formula in Excel */
const cell = (v: string) => `"${(/^[=+\-@\t]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`;

export const GET = route(async (request: Request) => {
  await crew("ADMIN");
  const teams = await prisma.team.findMany({
    where: realTeam,
    orderBy: { loginCode: "asc" },
    include: { members: { include: { user: { select: { name: true, email: true, pass: { select: { checkedInAt: true } } } } }, orderBy: { isCaptain: "desc" } } },
  });
  const list = teams.map((t) => ({
    id: t.id,
    code: t.loginCode!,
    name: t.name,
    track: t.track,
    password: teamPassword(t.loginCode!, t.loginVersion),
    members: t.members.map((m) => ({ name: m.user.name ?? "", email: m.user.email, in: Boolean(m.user.pass?.checkedInAt) })),
  }));
  if (new URL(request.url).searchParams.get("format") !== "csv") return ok({ teams: list });

  const lines = [["Team", "Username", "Password", "Members", "Emails"], ...list.map((t) => [t.name, t.code, t.password, t.members.map((m) => m.name).join(", "), t.members.map((m) => m.email).join(", ")])];
  return new Response("\uFEFF" + lines.map((l) => l.map(cell).join(",")).join("\r\n"), {
    headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": 'attachment; filename="code-relay-team-logins.csv"' },
  });
});

/** A new password for one team (the old one stops working). */
export const POST = route(async (request: Request) => {
  await crew("ADMIN");
  const { id } = z.object({ id: z.string().max(40) }).parse(await request.json());
  const t = await prisma.team.update({ where: { id }, data: { loginVersion: { increment: 1 }, failedLogins: 0, lockedUntil: null } });
  return ok({ password: teamPassword(t.loginCode!, t.loginVersion) });
});
