import { hash } from "bcryptjs";
import { randomInt } from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { searchPeople } from "@/lib/relay/people";
import { crew, ok, Problem, route } from "@/lib/relay/server";

export const GET = route(async (request: Request) => {
  await crew();
  const q = new URL(request.url).searchParams.get("q")?.trim().slice(0, 60) ?? "";
  return ok({ people: q.length < 2 ? [] : await searchPeople(q) });
});

/** An organiser adds a gate volunteer; the password is shown once. */
export const POST = route(async (request: Request) => {
  await crew("ADMIN");
  const { name, email } = z.object({ name: z.string().trim().min(2).max(80), email: z.string().trim().toLowerCase().email("Enter a valid email") }).parse(await request.json());
  const existing = await prisma.user.findUnique({ where: { email }, include: { pass: true } });
  if (existing?.role === "ADMIN") throw new Problem("That person is already an organiser", 409);
  if (existing?.pass) throw new Problem("That person is a finalist, so they can't also be crew", 409);
  const alphabet = "23456789abcdefghjkmnpqrstvwxyz";
  const password = `crew-${Array.from({ length: 10 }, () => alphabet[randomInt(alphabet.length)]).join("")}`;
  const data = { name, role: "VOLUNTEER" as const, passwordHash: await hash(password, 12) };
  await prisma.user.upsert({ where: { email }, create: { email, ...data }, update: data });
  return ok({ email, password }, 201);
});

/** Edit one finalist's stay details, or unlock their photo. */
export const PATCH = route(async (request: Request) => {
  await crew("ADMIN");
  const text = z.string().trim().max(120).nullable().optional();
  const { passCode, resetPhoto, ...data } = z.object({ passCode: z.string().max(20), hostel: text, room: text, wifiUser: text, wifiPassword: text, resetPhoto: z.boolean().optional() }).parse(await request.json());
  await prisma.pass.update({ where: { code: passCode }, data: { ...data, ...(resetPhoto ? { photo: null } : {}) } });
  return ok({ ok: true });
});
