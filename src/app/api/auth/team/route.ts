import { z } from "zod";
import { ok, Problem, route } from "@/lib/relay/server";
import { findTeam, isLocked, proofKind } from "@/lib/relay/team-login";

const schema = z.object({ username: z.string().min(1).max(20), password: z.string().min(1).max(40) });

/** Step 1 of the team login: right password → who are you? */
export const POST = route(async (request: Request) => {
  const { username, password } = schema.parse(await request.json());
  const team = await findTeam(username, password);
  if (!team) throw new Problem("That team username and password don't match. Check the card we sent you.", 401);
  if (isLocked(team)) throw new Problem("Too many wrong tries. Please wait 10 minutes, or ask the crew.", 429);
  return ok({
    team: team.name,
    code: team.loginCode,
    members: team.members.map((m) => ({ id: m.userId, name: m.user.name ?? "Teammate", captain: m.isCaptain, proof: proofKind(m.user.phone) })),
  });
});
