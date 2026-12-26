import { internalApiToken, loadConfig, type Branding, type Role } from "@vyro/core";
import { auth } from "@/auth";

export class BotError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}

export interface BotUser {
  id: string;
  role: Role;
}

export function botHeaders(user?: BotUser | null): Record<string, string> {
  const cfg = loadConfig();
  const headers: Record<string, string> = {
    authorization: `Bearer ${internalApiToken(cfg.AUTH_SECRET)}`,
    "content-type": "application/json",
  };
  if (user) {
    headers["x-user-id"] = user.id;
    headers["x-user-role"] = user.role;
  }
  return headers;
}

/** Server-side call to the bot REST API on behalf of the signed-in staff member. */
export async function botFetch<T>(path: string, init: { method?: string; body?: unknown; user?: BotUser | null } = {}): Promise<T> {
  const cfg = loadConfig();
  let user = init.user;
  if (user === undefined) {
    const session = await auth();
    user = session?.user ? { id: session.user.id, role: session.user.role } : null;
  }
  let res: Response;
  try {
    res = await fetch(`${cfg.BOT_INTERNAL_URL}${path}`, {
      method: init.method ?? "GET",
      headers: botHeaders(user),
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: "no-store",
    });
  } catch {
    throw new BotError("The assistant service is not reachable.", 502);
  }
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      // keep the generic message
    }
    throw new BotError(message, res.status);
  }
  return (await res.json()) as T;
}

/** Branding for the shell and the login page. Falls back to env defaults when the bot is down. */
export async function getBranding(): Promise<Branding> {
  const cfg = loadConfig();
  try {
    return await botFetch<Branding>("/api/branding", { user: null });
  } catch {
    return { storeName: cfg.STORE_NAME, logoUrl: null, primaryColor: "#7B3FF2" };
  }
}
