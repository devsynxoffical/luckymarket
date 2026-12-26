import { loadConfig, signToken } from "@vyro/core";
import { auth } from "@/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await auth();
  if (!session?.user) return Response.json({ error: "Not signed in" }, { status: 401 });
  const cfg = loadConfig();
  const token = signToken({ sub: session.user.id, role: session.user.role }, cfg.AUTH_SECRET, 60 * 60);
  return Response.json({ token, url: cfg.BOT_PUBLIC_URL }, { headers: { "cache-control": "no-store" } });
}
