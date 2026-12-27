import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { me, ok, Problem, route } from "@/lib/relay/server";

const schema = z.object({ photo: z.string().max(90_000, "That photo is too large").regex(/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/, "Please use a photo") });

/** The face on the pass. It locks at check-in, once a volunteer has compared it with the college ID. */
export const PUT = route(async (request: Request) => {
  const user = await me();
  const { photo } = schema.parse(await request.json());
  const { count } = await prisma.pass.updateMany({ where: { userId: user.id, checkedInAt: null }, data: { photo } });
  if (!count) throw new Problem("Your photo is locked after check-in. Ask the registration desk to change it.", 409);
  return ok({ ok: true });
});
