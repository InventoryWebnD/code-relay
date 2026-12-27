import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { readSheet, type ImportRow } from "@/lib/relay/import";
import { newPassSecret, teamCode } from "@/lib/relay/secrets";
import { crew, ok, Problem, route } from "@/lib/relay/server";

export const maxDuration = 60;

const schema = z.object({ csv: z.string().min(1).max(2_000_000), save: z.boolean() });

/**
 * Finalist list (Unstop export or any sheet) → teams, members and passes.
 * Safe to run again with a corrected file: people are matched by email, teams
 * by Unstop team ID or name, and blank cells never erase what is already saved.
 */
export const POST = route(async (request: Request) => {
  await crew("ADMIN");
  const { csv, save } = schema.parse(await request.json());
  const { rows, problems, columns } = readSheet(csv);

  const groups = new Map<string, ImportRow[]>();
  for (const r of rows) {
    const key = r.teamId ? `id:${r.teamId}` : `name:${r.team.toLowerCase()}`;
    groups.set(key, [...(groups.get(key) ?? []), r]);
  }
  for (const g of groups.values()) if (g.length > 4) problems.push(`${g[0].team}: ${g.length} members (the limit is 4)`);
  const summary = { teams: groups.size, people: rows.length, problems: problems.slice(0, 60), columns, sample: rows.slice(0, 6) };
  if (!save) return ok({ saved: false, ...summary });
  if (!rows.length) throw new Problem("There's nothing to import in that file");

  const codes = await prisma.team.findMany({ where: { loginCode: { not: null } }, select: { loginCode: true } });
  let next = Math.max(0, ...codes.map((c) => Number(c.loginCode!.split("-")[1]) || 0)) + 1;

  for (const members of groups.values()) {
    const number = next;
    const created = await prisma.$transaction(
      async (tx) => {
        const first = members[0];
        const users = [];
        for (const m of members) {
          const existing = await tx.user.findUnique({ where: { email: m.email }, include: { pass: true } });
          if (existing && existing.role !== "PARTICIPANT") {
            problems.push(`Row ${m.line}: ${m.email} is a crew account, skipped`);
            continue;
          }
          const details = { name: m.name, ...(m.phone ? { phone: m.phone } : {}), ...(m.college ? { institution: m.college } : {}) };
          // Anyone could have opened a website account with a finalist's email, unverified:
          // drop that password the first time a pass is attached. Finalists use the team login.
          const user = existing
            ? await tx.user.update({ where: { id: existing.id }, data: { ...details, ...(existing.pass ? {} : { passwordHash: null }) } })
            : await tx.user.create({ data: { email: m.email, ...details } });
          users.push({ user, row: m, hadPass: existing?.pass });
        }
        if (!users.length) return false;

        const captain = users.find((u) => u.row.captain) ?? users[0];
        const found = await tx.team.findFirst({
          where: { loginCode: { not: null }, OR: [...(first.teamId ? [{ externalId: first.teamId }] : [{ name: { equals: first.team, mode: "insensitive" as const } }])] },
        });
        const track = members.find((m) => m.track)?.track;
        const data = { name: first.team.slice(0, 80), ...(track ? { track } : {}), ...(first.teamId ? { externalId: first.teamId } : {}) };
        const team = found
          ? await tx.team.update({ where: { id: found.id }, data })
          : await tx.team.create({ data: { ...data, loginCode: teamCode(number), createdById: captain.user.id } });

        for (const { user, row, hadPass } of users) {
          // moved teams in the new sheet: leave the old finale team
          await tx.teamMember.deleteMany({ where: { userId: user.id, teamId: { not: team.id }, team: { loginCode: { not: null } } } });
          const isCaptain = user.id === captain.user.id;
          await tx.teamMember.upsert({ where: { teamId_userId: { teamId: team.id, userId: user.id } }, create: { teamId: team.id, userId: user.id, isCaptain }, update: { isCaptain } });
          const stay = Object.fromEntries((["hostel", "room", "wifiUser", "wifiPassword"] as const).filter((k) => row[k]).map((k) => [k, row[k]]));
          if (hadPass) await tx.pass.update({ where: { userId: user.id }, data: stay });
          else {
            const taken = await tx.pass.findMany({ where: { code: { startsWith: `${team.loginCode}-` } }, select: { code: true } });
            const n = Math.max(0, ...taken.map((t) => Number(t.code.split("-")[2]) || 0)) + 1;
            await tx.pass.create({ data: { userId: user.id, code: `${team.loginCode}-${n}`, secret: newPassSecret(), ...stay } });
          }
        }
        return !found;
      },
      { timeout: 20_000 },
    );
    if (created) next++;
  }
  return ok({ saved: true, ...summary, problems: problems.slice(0, 60) });
});
