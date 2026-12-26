/** Sign in, overview, analytics, settings, WhatsApp, users, privacy and export routes. */
import { rm } from "node:fs/promises";
import { resolve } from "node:path";
import bcrypt from "bcryptjs";
import { Router } from "express";
import { desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { normalizePhone, type AuditEntry, type UserView } from "@vyro/core";
import { auditLog, customers, SETTINGS_KEYS, users } from "@vyro/db";
import { getWhatsApp } from "../channels/whatsapp.js";
import type { App } from "../context.js";
import { analytics, overview } from "../services/analytics.js";
import { absoluteMedia, mediaDir } from "../services/catalog.js";
import { clearSettingsCache, getAppSettings, getBranding, getStoreFacts, setSetting } from "../services/settings.js";
import { adminOnly, audit, h, HttpError, idParam, parse } from "./http.js";

const toUser = (u: typeof users.$inferSelect): UserView => ({ id: u.id, email: u.email, name: u.name, role: u.role, createdAt: u.createdAt.toISOString() });

/** Five wrong passwords per email or address within 15 minutes lock the sign in for that window. */
const attempts = new Map<string, { count: number; until: number }>();
const WINDOW_MS = 15 * 60_000;
const MAX_ATTEMPTS = 5;
function blocked(key: string): boolean {
  const a = attempts.get(key);
  if (!a) return false;
  if (a.until < Date.now()) {
    attempts.delete(key);
    return false;
  }
  return a.count >= MAX_ATTEMPTS;
}
function fail(key: string): void {
  const a = attempts.get(key);
  if (!a || a.until < Date.now()) attempts.set(key, { count: 1, until: Date.now() + WINDOW_MS });
  else a.count++;
}

const csvCell = (v: unknown) => {
  let s = v == null ? "" : String(v);
  // Cells that start with a formula character are neutralised so a spreadsheet never runs them.
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};

export function adminRoutes(app: App): Router {
  const r = Router();
  const wa = getWhatsApp(app);

  r.post(
    "/auth/verify",
    h(async (req) => {
      const { email, password } = parse(z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1).max(200) }), req.body);
      const ip = String(req.headers["x-forwarded-for"] ?? req.ip ?? "").split(",")[0].trim();
      const keys = [`e:${email}`, `i:${ip}:${email}`];
      if (keys.some(blocked)) throw new HttpError(429, "Too many attempts. Please wait 15 minutes and try again.");
      const [user] = await app.db.select().from(users).where(eq(users.email, email));
      // The hash is always checked, so the response time does not reveal whether the email exists.
      const ok = await bcrypt.compare(password, user?.passwordHash ?? "$2a$10$CwTycUXWue0Thq9StjUM0uJ8e3zJ0bT5VQ7yq0mIh1Q0c2n5cT5eW");
      if (!user || !ok) {
        keys.forEach(fail);
        throw new HttpError(401, "Wrong email or password");
      }
      keys.forEach((k) => attempts.delete(k));
      await app.db.insert(auditLog).values({ userId: user.id, action: "auth.login", target: user.email, dataJson: null });
      return { user: toUser(user) };
    }),
  );

  r.get(
    "/branding",
    h(async () => {
      const b = await getBranding(app);
      return { ...b, logoUrl: absoluteMedia(app, b.logoUrl) };
    }),
  );
  r.get("/overview", h(async () => overview(app, await wa.status())));
  r.get("/analytics", h(async (req) => analytics(app, Number(req.query.days ?? 7))));

  /* ---------- Settings (admin) ---------- */

  r.get("/settings", adminOnly, h(async () => getAppSettings(app)));
  r.put(
    "/settings",
    adminOnly,
    h(async (req) => {
      const body = parse(
        z.object({
          branding: z.object({ storeName: z.string().trim().min(1).max(60), logoUrl: z.string().trim().max(200_000).nullable(), primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Use a colour like #7B3FF2") }).partial().optional(),
          storeFacts: z.record(z.string().max(2000)).optional(),
          staffAlertNumber: z.string().trim().max(30).optional(),
          languages: z.array(z.enum(["en", "ar"])).min(1).max(2).optional(),
        }),
        req.body,
      );
      if (body.branding) await setSetting(app, SETTINGS_KEYS.branding, { ...(await getBranding(app)), ...body.branding });
      if (body.storeFacts) await setSetting(app, SETTINGS_KEYS.storeFacts, { ...(await getStoreFacts(app)), ...body.storeFacts });
      if (body.staffAlertNumber !== undefined) {
        const number = body.staffAlertNumber ? normalizePhone(body.staffAlertNumber, app.cfg.DEFAULT_PHONE_REGION) : "";
        if (body.staffAlertNumber && !number) throw new HttpError(400, "The staff alert number is not a valid phone number.");
        await setSetting(app, SETTINGS_KEYS.staffAlertNumber, number ?? "");
      }
      if (body.languages) await setSetting(app, SETTINGS_KEYS.languages, [...new Set(body.languages)]);
      clearSettingsCache();
      await audit(app, req, "settings.update", null, { keys: Object.keys(body) });
      return getAppSettings(app);
    }),
  );

  /* ---------- WhatsApp ---------- */

  r.get("/whatsapp/status", h(async () => wa.status()));
  r.post(
    "/whatsapp/connect",
    adminOnly,
    h(async (req) => {
      await audit(app, req, "whatsapp.connect");
      return wa.connect();
    }),
  );
  r.post(
    "/whatsapp/pairing-code",
    adminOnly,
    h(async (req) => {
      const { phone } = parse(z.object({ phone: z.string().trim().min(6).max(30) }), req.body);
      await audit(app, req, "whatsapp.pairing_code");
      try {
        return { code: await wa.requestPairingCode(phone) };
      } catch (err) {
        throw new HttpError(400, (err as Error).message);
      }
    }),
  );
  r.post(
    "/whatsapp/logout",
    adminOnly,
    h(async (req) => {
      await audit(app, req, "whatsapp.logout");
      return wa.logout();
    }),
  );

  /* ---------- Users (admin) ---------- */

  const password = z.string().min(8, "Use at least 8 characters").max(200);
  r.get("/users", adminOnly, h(async () => (await app.db.select().from(users).orderBy(users.createdAt)).map(toUser)));
  r.post(
    "/users",
    adminOnly,
    h(async (req) => {
      const body = parse(z.object({ email: z.string().trim().toLowerCase().email(), name: z.string().trim().min(1).max(80), role: z.enum(["admin", "agent"]), password }), req.body);
      const [existing] = await app.db.select({ id: users.id }).from(users).where(eq(users.email, body.email));
      if (existing) throw new HttpError(409, "A user with this email already exists.");
      const [row] = await app.db.insert(users).values({ email: body.email, name: body.name, role: body.role, passwordHash: await bcrypt.hash(body.password, 10) }).returning();
      await audit(app, req, "user.create", row.id, { email: row.email, role: row.role });
      return toUser(row);
    }),
  );
  r.patch(
    "/users/:id",
    adminOnly,
    h(async (req) => {
      const id = idParam(req);
      const body = parse(z.object({ name: z.string().trim().min(1).max(80).optional(), role: z.enum(["admin", "agent"]).optional(), password: password.optional() }), req.body);
      if (body.role === "agent" && id === req.staff?.id) throw new HttpError(400, "You cannot remove your own admin role.");
      const patch: Partial<typeof users.$inferInsert> = {};
      if (body.name) patch.name = body.name;
      if (body.role) patch.role = body.role;
      if (body.password) patch.passwordHash = await bcrypt.hash(body.password, 10);
      const [row] = Object.keys(patch).length ? await app.db.update(users).set(patch).where(eq(users.id, id)).returning() : await app.db.select().from(users).where(eq(users.id, id));
      if (!row) throw new HttpError(404, "User not found");
      await audit(app, req, "user.update", id, { name: body.name, role: body.role, passwordChanged: Boolean(body.password) });
      return toUser(row);
    }),
  );
  r.delete(
    "/users/:id",
    adminOnly,
    h(async (req) => {
      const id = idParam(req);
      if (id === req.staff?.id) throw new HttpError(400, "You cannot delete your own account.");
      const [{ admins }] = await app.db.select({ admins: sql<number>`count(*)::int` }).from(users).where(eq(users.role, "admin"));
      const [target] = await app.db.select().from(users).where(eq(users.id, id));
      if (!target) throw new HttpError(404, "User not found");
      if (target.role === "admin" && admins <= 1) throw new HttpError(400, "The last admin cannot be deleted.");
      await app.db.delete(users).where(eq(users.id, id));
      await audit(app, req, "user.delete", id, { email: target.email });
      return { ok: true };
    }),
  );

  /* ---------- Privacy: delete a customer with all messages (admin) ---------- */

  r.delete(
    "/customers/:id",
    adminOnly,
    h(async (req) => {
      const id = idParam(req);
      const [customer] = await app.db.select().from(customers).where(eq(customers.id, id));
      if (!customer) throw new HttpError(404, "Customer not found");
      const media = await app.db.execute<{ media_url: string }>(sql`
        select m.media_url from messages m join conversations c on c.id = m.conversation_id
        where c.customer_id = ${id} and m.media_url like '/media/inbound/%'`);
      for (const row of media.rows) {
        await rm(resolve(mediaDir(app), row.media_url.replace(/^\/media\//, "")), { force: true }).catch(() => undefined);
      }
      // Conversations, messages, tool calls, handovers, events, obstacles, orders and automation runs go with the customer.
      await app.db.delete(customers).where(eq(customers.id, id));
      await audit(app, req, "customer.delete", id);
      return { ok: true };
    }),
  );

  /* ---------- Export and audit log (admin) ---------- */

  r.get("/export/conversations.csv", adminOnly, async (req, res, next) => {
    try {
      const data = await app.db.execute<Record<string, unknown>>(sql`
        select c.id as conversation_id, cu.name as customer, cu.phone_e164 as phone, c.channel, m.created_at, m.direction, m.sender, m.type,
               coalesce(m.text, m.transcript, '') as text, m.intent, m.sentiment
        from messages m join conversations c on c.id = m.conversation_id join customers cu on cu.id = c.customer_id
        where m.sender <> 'system' order by c.id, m.created_at limit 50000`);
      const header = ["conversation_id", "customer", "phone", "channel", "created_at", "direction", "sender", "type", "text", "intent", "sentiment"];
      const lines = [header.join(","), ...data.rows.map((row) => header.map((k) => csvCell(row[k] instanceof Date ? (row[k] as Date).toISOString() : row[k])).join(","))];
      await audit(app, req, "export.conversations", null, { rows: data.rows.length });
      res.setHeader("content-type", "text/csv; charset=utf-8");
      res.setHeader("content-disposition", `attachment; filename="conversations-${new Date().toISOString().slice(0, 10)}.csv"`);
      // The byte order mark makes Excel read Arabic text correctly.
      res.send(`\uFEFF${lines.join("\r\n")}`);
    } catch (err) {
      next(err);
    }
  });

  r.get(
    "/audit-log",
    adminOnly,
    h(async (req) => {
      const limit = Math.min(Math.max(Number(req.query.limit ?? 100) || 100, 1), 500);
      const rows = await app.db.select({ a: auditLog, name: users.name }).from(auditLog).leftJoin(users, eq(users.id, auditLog.userId)).orderBy(desc(auditLog.createdAt)).limit(limit);
      return rows.map(({ a, name }): AuditEntry => ({ id: a.id, userName: name, action: a.action, target: a.target, data: a.dataJson, createdAt: a.createdAt.toISOString() }));
    }),
  );

  return r;
}
