import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isGate } from "@/data/finale";
import { cross } from "@/lib/relay/gate";
import { gateSignature, safeEqual } from "@/lib/relay/secrets";
import { me, ok, Problem, route } from "@/lib/relay/server";

const schema = z.object({ gate: z.string().max(20), key: z.string().max(40), direction: z.enum(["IN", "OUT"]) });

/** The student scanned a gate poster. */
export const POST = route(async (request: Request) => {
  const user = await me();
  const { gate, key, direction } = schema.parse(await request.json());
  if (!isGate(gate) || !safeEqual(key, gateSignature(gate))) throw new Problem("That isn't one of our gate posters", 400);
  const pass = await prisma.pass.findUnique({ where: { userId: user.id } });
  if (!pass) throw new Problem("You don't have a finale pass", 403);
  const r = await cross({ passId: pass.id, gate, want: direction, method: "POSTER" });
  return ok({ direction: r.scan.direction, at: r.scan.at.getTime(), repeated: r.repeated });
});
