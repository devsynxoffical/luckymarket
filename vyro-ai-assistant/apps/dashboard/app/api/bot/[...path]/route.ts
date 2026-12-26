import type { NextRequest } from "next/server";
import { loadConfig } from "@vyro/core";
import { auth } from "@/auth";
import { botHeaders } from "@/lib/bot";

export const dynamic = "force-dynamic";

const ADMIN_ONLY = [/^settings$/, /^users(\/|$)/, /^audit-log$/, /^export\//, /^customers\//, /^whatsapp\/(connect|pairing-code|logout)$/];

async function handle(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const session = await auth();
  if (!session?.user) return Response.json({ error: "Not signed in" }, { status: 401 });

  const { path } = await ctx.params;
  const joined = path.join("/");
  if (joined.startsWith("auth/")) return Response.json({ error: "Not found" }, { status: 404 });
  if (session.user.role !== "admin" && ADMIN_ONLY.some((re) => re.test(joined))) {
    return Response.json({ error: "Only admins can do this." }, { status: 403 });
  }

  const cfg = loadConfig();
  const target = `${cfg.BOT_INTERNAL_URL}/api/${path.map(encodeURIComponent).join("/")}${req.nextUrl.search}`;
  const hasBody = !["GET", "HEAD"].includes(req.method);
  try {
    const res = await fetch(target, {
      method: req.method,
      headers: botHeaders({ id: session.user.id, role: session.user.role }),
      body: hasBody ? await req.text() : undefined,
      cache: "no-store",
    });
    const headers = new Headers();
    headers.set("content-type", res.headers.get("content-type") ?? "application/json");
    const disposition = res.headers.get("content-disposition");
    if (disposition) headers.set("content-disposition", disposition);
    headers.set("cache-control", "no-store");
    return new Response(res.body, { status: res.status, headers });
  } catch {
    return Response.json({ error: "The assistant service is not reachable." }, { status: 502 });
  }
}

export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
