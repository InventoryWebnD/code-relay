import "server-only";
import { prisma } from "@/lib/prisma";
import { newPassSecret, teamCode, teamPassword } from "./secrets";

/** The organisers' own finalist team, for trying everything before the event. Real teams start at CR5-001. */
export const TEST_CODE = teamCode(0);
/** leaves the test team out of counts and printed lists */
export const realTeam = { loginCode: { not: null, notIn: [TEST_CODE] } };
export const realPass = { code: { not: { startsWith: `${TEST_CODE}-` } } };

// .invalid can never be a real address, so nothing is ever sent to it
const PEOPLE = [
  { name: "Test Captain", email: "test-captain@code-relay.invalid", phone: "0000000001", institution: "Code Relay crew" },
  { name: "Test Teammate", email: "test-teammate@code-relay.invalid", phone: "0000000002", institution: "Code Relay crew" },
];

export async function readTestTeam() {
  const team = await prisma.team.findUnique({ where: { loginCode: TEST_CODE } });
  return team && { code: TEST_CODE, password: teamPassword(TEST_CODE, team.loginVersion), members: PEOPLE.map((p) => ({ name: p.name, digits: p.phone.slice(-4) })) };
}

/** Takes away the team with its passes, scans, project and doubts. Real teams are never touched. */
export async function removeTestTeam() {
  await prisma.$transaction([prisma.team.deleteMany({ where: { loginCode: TEST_CODE } }), prisma.user.deleteMany({ where: { email: { in: PEOPLE.map((p) => p.email) }, role: "PARTICIPANT" } })]);
}

/** A clean test team, whatever was tried with the last one. */
export async function makeTestTeam() {
  await removeTestTeam();
  await prisma.$transaction(async (tx) => {
    const users = [];
    for (const p of PEOPLE) users.push(await tx.user.create({ data: p }));
    const team = await tx.team.create({ data: { name: "Test Team (organisers)", loginCode: TEST_CODE, track: "AI & Automation", createdById: users[0].id } });
    for (const [i, u] of users.entries()) {
      await tx.teamMember.create({ data: { teamId: team.id, userId: u.id, isCaptain: i === 0 } });
      await tx.pass.create({ data: { userId: u.id, code: `${TEST_CODE}-${i + 1}`, secret: newPassSecret(), hostel: "BHR", room: "T-101", wifiUser: "test.user", wifiPassword: "test-wifi" } });
    }
  });
  return readTestTeam();
}
