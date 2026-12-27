import "server-only";
import type { Pass, ScanDirection, ScanMethod } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import type { GateId } from "@/data/finale";
import { Problem } from "./server";

/** two scans of the same person this close together are one scan */
export const SCAN_COOLDOWN_MS = 8000;

/**
 * Records one crossing. The state flip and the cooldown are decided inside a
 * transaction that locks the pass row, so two volunteers scanning the same
 * person at once can't log them in and straight back out.
 */
export async function cross(opts: { passId: string; gate: GateId; want?: ScanDirection; method: ScanMethod; volunteerId?: string; step?: number }) {
  return prisma.$transaction(async (tx) => {
    const [pass] = await tx.$queryRaw<Pass[]>`SELECT * FROM "Pass" WHERE id = ${opts.passId} FOR UPDATE`;
    if (!pass) throw new Problem("Pass not found", 404);
    if (!pass.checkedInAt) throw new Problem("Not checked in yet: visit the registration desk first", 409);
    if (opts.step !== undefined && opts.step <= pass.lastStep) throw new Problem("That code was just used. Wait for the next one.", 409);

    const inside = opts.gate === "campus" ? pass.onCampus : pass.inVenue;
    const direction: ScanDirection = opts.want ?? (inside ? "OUT" : "IN");
    const last = await tx.gateScan.findFirst({ where: { passId: pass.id, gate: opts.gate }, orderBy: { at: "desc" } });
    if (last && Date.now() - last.at.getTime() < SCAN_COOLDOWN_MS) {
      return { scan: last, repeated: true, onCampus: pass.onCampus, inVenue: pass.inVenue };
    }

    const scan = await tx.gateScan.create({
      data: { passId: pass.id, gate: opts.gate, direction, method: opts.method, volunteerId: opts.volunteerId },
    });
    const isIn = direction === "IN";
    // walking into the hall means you're on campus; leaving campus means you've left the hall
    const state = opts.gate === "campus" ? { onCampus: isIn, inVenue: isIn ? pass.inVenue : false } : { inVenue: isIn, onCampus: isIn ? true : pass.onCampus };
    await tx.pass.update({ where: { id: pass.id }, data: { ...state, ...(opts.step !== undefined ? { lastStep: opts.step } : {}) } });
    return { scan, repeated: false, ...state };
  });
}
