import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isPushEndpoint } from "@/lib/relay/push";
import { me, ok, route } from "@/lib/relay/server";

const schema = z.object({
  endpoint: z.string().max(1000).refine(isPushEndpoint, "Unknown push service"),
  keys: z.object({ p256dh: z.string().min(20).max(200), auth: z.string().min(8).max(100) }),
});

export const POST = route(async (request: Request) => {
  const user = await me();
  const { endpoint, keys } = schema.parse(await request.json());
  const data = { userId: user.id, p256dh: keys.p256dh, auth: keys.auth };
  await prisma.pushSubscription.upsert({ where: { endpoint }, create: { endpoint, ...data }, update: data });
  return ok({ ok: true }, 201);
});

export const DELETE = route(async (request: Request) => {
  const user = await me();
  const { endpoint } = z.object({ endpoint: z.string().max(1000) }).parse(await request.json());
  await prisma.pushSubscription.deleteMany({ where: { endpoint, userId: user.id } });
  return ok({ ok: true });
});
