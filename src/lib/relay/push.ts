import "server-only";
import * as webpush from "web-push";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";

/** Browsers' own push services: we never send a request anywhere else. */
const PUSH_HOSTS = [/^fcm\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/, /(^|\.)push\.apple\.com$/];
export function isPushEndpoint(url: string) {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && !u.port && PUSH_HOSTS.some((h) => h.test(u.hostname));
  } catch {
    return false;
  }
}

function ready() {
  const { NEXT_PUBLIC_VAPID_PUBLIC_KEY: pub, VAPID_PRIVATE_KEY: priv, VAPID_SUBJECT: subject } = process.env;
  if (!pub || !priv || !subject) return false;
  webpush.setVapidDetails(subject, pub, priv);
  return true;
}

/** Sends to everyone matching `who`; without VAPID keys the in-app alerts still work. */
export async function pushTo(who: Prisma.UserWhereInput, message: { title: string; body: string; url?: string; urgent?: boolean }) {
  if (!ready()) return;
  const subs = await prisma.pushSubscription.findMany({ where: { user: who } });
  const payload = JSON.stringify({ ...message, body: message.body.slice(0, 180) });
  const gone: string[] = [];
  for (let i = 0; i < subs.length; i += 50) {
    await Promise.all(
      subs.slice(i, i + 50).map(async (s) => {
        if (!isPushEndpoint(s.endpoint)) return;
        try {
          await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600 * 6, urgency: message.urgent ? "high" : "normal", timeout: 8000 });
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode;
          if (code === 404 || code === 410) gone.push(s.id);
          else console.error("[push]", code ?? e);
        }
      }),
    );
  }
  if (gone.length) await prisma.pushSubscription.deleteMany({ where: { id: { in: gone } } });
}

/** users who should hear a notice */
export function audienceWhere(n: { audience: string; teamId: string | null }): Prisma.UserWhereInput {
  const team: Prisma.TeamWhereInput = { loginCode: { not: null } };
  if (n.teamId) team.id = n.teamId;
  else if (n.audience !== "ALL") team.track = n.audience;
  return { teamMemberships: { some: { team } } };
}
