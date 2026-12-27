import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "crypto";

function rootSecret() {
  const s = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET;
  if (!s) throw new Error("AUTH_SECRET is not set");
  return s;
}

const mac = (message: string) => createHmac("sha256", rootSecret()).update(message).digest();

export function safeEqual(a: string, b: string) {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

/* no 0/O, 1/I/L, U: easy to read out and to type on a phone */
const ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";

/** Usernames follow one rule: CR5-001, CR5-002, … */
export const teamCode = (n: number) => `CR5-${String(n).padStart(3, "0")}`;

/**
 * Passwords follow one rule too, "relay-XXXX-XXXX", but the X's come from the
 * server secret: organisers can print them again any time, nobody can work out
 * another team's from their own.
 */
export function teamPassword(loginCode: string, version: number) {
  const bytes = mac(`team-login:${loginCode}:${version}`);
  let out = "";
  for (let i = 0; i < 8; i++) out += ALPHABET[bytes.readUInt16BE(i * 2) % ALPHABET.length];
  return `relay-${out.slice(0, 4)}-${out.slice(4)}`;
}

/** what people actually type: any case, with or without dashes and spaces */
export const normalisePassword = (p: string) => p.replace(/[\s-]/g, "").toUpperCase();
export function normaliseCode(c: string) {
  const digits = /^(?:CR5?)?[\s-]*0*(\d{1,4})$/i.exec(c.trim());
  return digits ? teamCode(Number(digits[1])) : c.trim().toUpperCase();
}

export const newPassSecret = () => randomBytes(24).toString("base64url");

/** proves a gate poster was printed by us */
export const gateSignature = (gate: string) => mac(`gate-poster:${gate}`).toString("base64url").slice(0, 20);
