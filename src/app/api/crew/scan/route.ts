import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isGate, type GateId } from "@/data/finale";
import { cross } from "@/lib/relay/gate";
import { MAX_AGE_STEPS, parseLiveCode, sign, stepAt } from "@/lib/relay/live-code";
import { findPass, personView } from "@/lib/relay/people";
import { crew, ok, Problem, route } from "@/lib/relay/server";
import { safeEqual } from "@/lib/relay/secrets";

const schema = z
  .object({
    /** the scanned QR text… */
    token: z.string().max(120).optional(),
    /** …or a pass picked by name, for dead phones */
    passCode: z.string().max(20).optional(),
    gate: z.string().refine(isGate, "Pick a gate"),
    action: z.enum(["AUTO", "IN", "OUT", "CHECKIN", "LOOKUP"]),
  })
  .refine((b) => b.token || b.passCode, "Nothing was scanned");

export const POST = route(async (request: Request) => {
  const volunteer = await crew();
  const body = schema.parse(await request.json());
  const gate = body.gate as GateId;

  let step: number | undefined;
  let code = body.passCode;
  if (body.token) {
    const live = parseLiveCode(body.token);
    if (!live) throw new Problem("That's not a Code Relay pass", 400);
    code = live.code;
    step = live.step;
  }
  const pass = await findPass({ code });
  if (!pass) throw new Problem("No pass found for that code", 404);
  if (body.token) {
    const live = parseLiveCode(body.token)!;
    if (!safeEqual(live.mac, await sign(pass.secret, `${pass.code}.${live.step}`))) throw new Problem("This code isn't genuine. Check their college ID.", 403);
    const age = stepAt(Date.now()) - live.step;
    if (age > MAX_AGE_STEPS || age < -2) throw new Problem("This code has expired. Ask them to open the live pass, not a screenshot.", 410);
  }

  if (body.action === "CHECKIN" && !pass.checkedInAt) {
    await prisma.pass.updateMany({ where: { id: pass.id, checkedInAt: null }, data: { checkedInAt: new Date() } });
  }
  const fresh = body.action === "CHECKIN" ? (await findPass({ id: pass.id }))! : pass;

  // First visit: the volunteer compares face and college ID before anything is logged.
  if (body.action === "LOOKUP" || !fresh.checkedInAt) return ok({ person: personView(fresh), needsCheckIn: !fresh.checkedInAt, scan: null });

  const want = body.action === "AUTO" ? undefined : body.action === "OUT" ? "OUT" : "IN";
  const r = await cross({ passId: fresh.id, gate, want, method: "VOLUNTEER", volunteerId: volunteer.id, step });
  return ok({
    person: { ...personView(fresh), onCampus: r.onCampus, inVenue: r.inVenue },
    needsCheckIn: false,
    scan: { id: r.scan.id, gate: r.scan.gate, direction: r.scan.direction, at: r.scan.at.getTime(), repeated: r.repeated },
  });
});

/** Undo a mistaken scan (your own, within two minutes, and only the person's latest). */
export const DELETE = route(async (request: Request) => {
  const volunteer = await crew();
  const { id } = z.object({ id: z.string().max(40) }).parse(await request.json());
  await prisma.$transaction(async (tx) => {
    const scan = await tx.gateScan.findUnique({ where: { id } });
    if (!scan || scan.volunteerId !== volunteer.id || Date.now() - scan.at.getTime() > 120_000) throw new Problem("Too late to undo that scan", 409);
    await tx.$queryRaw`SELECT id FROM "Pass" WHERE id = ${scan.passId} FOR UPDATE`;
    const newer = await tx.gateScan.count({ where: { passId: scan.passId, at: { gt: scan.at } } });
    if (newer) throw new Problem("They've been scanned again since then", 409);
    await tx.gateScan.delete({ where: { id } });
    const lastOf = (gate: string) => tx.gateScan.findFirst({ where: { passId: scan.passId, gate }, orderBy: { at: "desc" } });
    const [campus, venue] = [await lastOf("campus"), await lastOf("venue")];
    const inVenue = venue?.direction === "IN" && !(campus?.direction === "OUT" && campus.at > venue.at);
    await tx.pass.update({ where: { id: scan.passId }, data: { inVenue, onCampus: inVenue || campus?.direction === "IN" } });
  });
  return ok({ ok: true });
});
