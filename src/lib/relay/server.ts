import "server-only";
import { connection, NextResponse } from "next/server";
import { ZodError } from "zod";
import { requireUser } from "@/lib/auth-helpers";
import { jsonError } from "@/lib/http";
import { prisma } from "@/lib/prisma";
import { DEFAULT_INFO, type FinaleInfo } from "@/data/finale";

type Handler<A extends unknown[]> = (...args: A) => Promise<Response>;

/** An error whose message is safe, and meant, for the person using the app. */
export class Problem extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}

/** Wraps a route: friendly errors for people, details only in the server log. */
export function route<A extends unknown[]>(fn: Handler<A>): Handler<A> {
  return async (...args) => {
    await connection(); // always per person, never prerendered
    try {
      const res = await fn(...args);
      res.headers.set("cache-control", "private, no-store");
      return res;
    } catch (e) {
      if (e instanceof Problem) return jsonError(e.message, e.status);
      if (e instanceof ZodError) {
        const first = e.issues[0];
        return jsonError(first ? `${first.path.join(" ") || "Form"}: ${first.message}` : "Please check the form", 422);
      }
      if (e instanceof SyntaxError) return jsonError("Couldn't read that request", 400);
      console.error("[relay]", e);
      return jsonError("Something went wrong on our side. Please try again.", 500);
    }
  };
}

export const ok = (data: unknown, status = 200) => NextResponse.json(data, { status });

export async function me() {
  const { user } = await requireUser();
  if (!user) throw new Problem("Please sign in again", 401);
  return user;
}

/** VOLUNTEER: gate, lookup, answering doubts. ADMIN: everything. */
export async function crew(level: "VOLUNTEER" | "ADMIN" = "VOLUNTEER") {
  const user = await me();
  if (user.role !== "ADMIN" && (level === "ADMIN" || user.role !== "VOLUNTEER")) {
    throw new Problem(level === "ADMIN" ? "Only organisers can do this" : "This desk is for the crew", 403);
  }
  return user;
}

/** the finale team of a user (older editions' teams have no loginCode) */
export function finaleTeam(userId: string) {
  return prisma.team.findFirst({
    where: { loginCode: { not: null }, members: { some: { userId } } },
    orderBy: { createdAt: "desc" },
    include: { members: { include: { user: { include: { pass: true } } }, orderBy: { joinedAt: "asc" } }, entry: true },
  });
}

export async function getInfo(): Promise<FinaleInfo> {
  const row = await prisma.eventInfo.findUnique({ where: { key: "finale" } });
  return { ...DEFAULT_INFO, ...((row?.value as object | null) ?? {}) };
}
