/**
 * The rotating pass code, shared by the browser (which draws it) and the server
 * (which checks it): CR5.<pass code>.<time step>.<signature>. It needs no
 * network once the pass has loaded, so it keeps working in a dead spot.
 */
export const STEP_MS = 5000;
/** how old a scanned code may be: covers a slow camera, not a shared screenshot */
export const MAX_AGE_STEPS = 5;

const enc = new TextEncoder();

export async function sign(secret: string, message: string, length = 16): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(message)));
  let bin = "";
  for (const b of mac) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").slice(0, length);
}

export const stepAt = (now: number) => Math.floor(now / STEP_MS);

export async function liveCode(passCode: string, secret: string, step: number) {
  return `CR5.${passCode}.${step.toString(36)}.${await sign(secret, `${passCode}.${step}`)}`;
}

export function parseLiveCode(raw: string) {
  const m = /^CR5\.([A-Z0-9-]{4,20})\.([0-9a-z]{4,10})\.([\w-]{16})$/.exec(raw.trim());
  return m ? { code: m[1], step: parseInt(m[2], 36), mac: m[3] } : null;
}
