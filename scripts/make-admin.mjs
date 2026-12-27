// Makes an organiser account for the crew desk:
//   node --env-file=.env scripts/make-admin.mjs you@example.com "Your Name"
// An account that already exists keeps its password and becomes an organiser.
import { randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const [email, name = "Organiser"] = process.argv.slice(2);
if (!email?.includes("@")) {
  console.error('Usage: node --env-file=.env scripts/make-admin.mjs you@example.com "Your Name"');
  process.exit(1);
}
const db = new PrismaClient();
const where = { email: email.trim().toLowerCase() };
const old = await db.user.findUnique({ where });
if (old?.passwordHash) {
  await db.user.update({ where, data: { role: "ADMIN" } });
  console.log(`${where.email} is now an organiser. Sign in at /login with the password they already use.`);
} else {
  const password = randomBytes(9).toString("base64url");
  const data = { role: "ADMIN", passwordHash: await bcrypt.hash(password, 12) };
  await db.user.upsert({ where, update: data, create: { ...where, name, ...data } });
  console.log(`Organiser: ${where.email}\nPassword:  ${password}\nSign in at /login, then "Crew, or signing in with email?"`);
}
await db.$disconnect();
