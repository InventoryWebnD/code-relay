import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { PersonView } from "./types";

const withPerson = {
  user: {
    include: {
      teamMemberships: { where: { team: { loginCode: { not: null } } }, include: { team: true }, orderBy: { joinedAt: "desc" }, take: 1 },
    },
  },
} satisfies Prisma.PassInclude;

type PassWithPerson = Prisma.PassGetPayload<{ include: typeof withPerson }>;

export function personView(p: PassWithPerson): PersonView {
  const team = p.user.teamMemberships[0]?.team;
  return {
    passCode: p.code,
    name: p.user.name ?? "Finalist",
    college: p.user.institution,
    phone: p.user.phone,
    photo: p.photo,
    team: team?.name ?? "No team",
    teamCode: team?.loginCode ?? "",
    track: team?.track ?? null,
    hostel: p.hostel,
    room: p.room,
    checkedIn: Boolean(p.checkedInAt),
    onCampus: p.onCampus,
    inVenue: p.inVenue,
  };
}

export const findPass = (where: Prisma.PassWhereUniqueInput) => prisma.pass.findUnique({ where, include: withPerson });

export async function searchPeople(q: string) {
  const like = { contains: q, mode: "insensitive" as const };
  const passes = await prisma.pass.findMany({
    where: { OR: [{ code: like }, { user: { OR: [{ name: like }, { email: like }, { phone: { contains: q } }, { teamMemberships: { some: { team: { loginCode: { not: null }, OR: [{ name: like }, { loginCode: like }] } } } }] } }] },
    include: withPerson,
    orderBy: { code: "asc" },
    take: 24,
  });
  return passes.map(personView);
}
