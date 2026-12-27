import { crew, ok, route } from "@/lib/relay/server";
import { makeTestTeam, readTestTeam, removeTestTeam } from "@/lib/relay/test-team";

export const GET = route(async () => {
  await crew("ADMIN");
  return ok({ team: await readTestTeam() });
});

/** makes it, or starts it again from scratch */
export const POST = route(async () => {
  await crew("ADMIN");
  return ok({ team: await makeTestTeam() });
});

export const DELETE = route(async () => {
  await crew("ADMIN");
  await removeTestTeam();
  return ok({ team: null });
});
