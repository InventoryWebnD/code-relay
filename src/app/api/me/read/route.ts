import { prisma } from "@/lib/prisma";
import { me, ok, route } from "@/lib/relay/server";

export const POST = route(async () => {
  const user = await me();
  await prisma.pass.updateMany({ where: { userId: user.id }, data: { noticesReadAt: new Date() } });
  return ok({ ok: true });
});
