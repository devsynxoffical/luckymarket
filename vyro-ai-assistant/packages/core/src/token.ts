import { createHash, createHmac, timingSafeEqual } from "node:crypto";

/** Shared secret the dashboard server uses to call the bot REST API. Derived, never sent to browsers. */
export function internalApiToken(authSecret: string): string {
  return createHash("sha256").update(`${authSecret}:internal-api`).digest("hex");
}

export interface SignedPayload {
  sub: string;
  role: string;
  exp: number;
  [key: string]: unknown;
}

const b64 = (s: string) => Buffer.from(s).toString("base64url");

/** Small HMAC token used for websocket auth (dashboard to bot). */
export function signToken(payload: Omit<SignedPayload, "exp">, authSecret: string, ttlSeconds = 3600): string {
  const body = b64(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSeconds }));
  const sig = createHmac("sha256", authSecret).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyToken(token: string | undefined, authSecret: string): SignedPayload | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", authSecret).update(body).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString()) as SignedPayload;
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}
