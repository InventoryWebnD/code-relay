import "server-only";
import { prisma } from "@/lib/prisma";
import { normaliseCode, normalisePassword, safeEqual, teamPassword } from "./secrets";

const digits = (s: string) => s.replace(/\D/g, "");
const MAX_TRIES = 8;
const LOCK_MS = 10 * 60_000;

/** Step 1: does this username + password belong to a team? */
export async function findTeam(username: string, password: string) {
  const loginCode = normaliseCode(username);
  const team = await prisma.team.findUnique({
    where: { loginCode },
    include: { members: { include: { user: true }, orderBy: { joinedAt: "asc" } } },
  });
  const expected = teamPassword(loginCode, team?.loginVersion ?? 1);
  if (!safeEqual(normalisePassword(password), normalisePassword(expected)) || !team) return null;
  return team;
}

export const isLocked = (team: { lockedUntil: Date | null }) => Boolean(team.lockedUntil && team.lockedUntil > new Date());

/** what a teammate must type to prove which member they are */
export const proofKind = (phone: string | null) => (phone && digits(phone).length >= 4 ? ("phone" as const) : ("email" as const));

/** Step 2: the member proves it's them with their own phone's last 4 digits (or email). */
export async function findMember(username: string, password: string, userId: string, proof: string) {
  const team = await findTeam(username, password);
  if (!team || isLocked(team)) return null;
  const user = team.members.find((m) => m.userId === userId)?.user;
  if (!user) return null;

  const good = proofKind(user.phone) === "phone" ? safeEqual(digits(proof), digits(user.phone!).slice(-4)) : safeEqual(proof.trim().toLowerCase(), user.email.toLowerCase());
  if (!good) {
    const { failedLogins } = await prisma.team.update({ where: { id: team.id }, data: { failedLogins: { increment: 1 } } });
    if (failedLogins >= MAX_TRIES) await prisma.team.update({ where: { id: team.id }, data: { failedLogins: 0, lockedUntil: new Date(Date.now() + LOCK_MS) } });
    return null;
  }
  if (team.failedLogins) await prisma.team.update({ where: { id: team.id }, data: { failedLogins: 0, lockedUntil: null } });
  return user;
}
