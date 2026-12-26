/** Bot service entry: REST API for the dashboard, web chat, WhatsApp, scheduled jobs. */
import { existsSync, mkdirSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import cors from "cors";
import express from "express";
import { sql } from "drizzle-orm";
import { Server as IoServer } from "socket.io";
import { loadConfig, verifyToken } from "@vyro/core";
import { closeDb, runMigrations, seedAppDb } from "@vyro/db";
import { apiRouter } from "./api/index.js";
import { WebchatChannel } from "./channels/webchat.js";
import { getWhatsApp } from "./channels/whatsapp.js";
import { startJobs, type JobRunner } from "./jobs/index.js";
import { buildApp } from "./lib.js";
import { absoluteMedia, allProducts, mediaDir, syncCatalog } from "./services/catalog.js";
import { getBranding, getLanguages } from "./services/settings.js";

const here = dirname(fileURLToPath(import.meta.url));

async function main(): Promise<void> {
  const cfg = loadConfig();
  const app = buildApp({ cfg });
  const { log } = app;

  await runMigrations(cfg.DATABASE_URL);
  await seedAppDb(cfg);
  mkdirSync(mediaDir(app), { recursive: true });

  const web = express();
  web.disable("x-powered-by");
  web.set("trust proxy", 1);
  const origins = [...new Set([cfg.APP_BASE_URL, cfg.BOT_PUBLIC_URL, cfg.WEBCHAT_BASE_URL].map((u) => u.replace(/\/$/, "")))];
  web.use(cors({ origin: cfg.isProd ? origins : true }));
  web.use((_req, res, next) => {
    res.setHeader("x-content-type-options", "nosniff");
    res.setHeader("referrer-policy", "strict-origin-when-cross-origin");
    next();
  });

  const wa = getWhatsApp(app);

  web.get("/health", async (_req, res) => {
    const checks: Record<string, unknown> = { ok: true, aiProvider: cfg.aiProvider, whatsapp: (await wa.status()).state };
    try {
      await app.db.execute(sql`select 1`);
      checks.database = "ok";
    } catch {
      checks.database = "down";
      checks.ok = false;
    }
    try {
      checks.products = (await allProducts(app)).length;
      await app.odoo.search("res.company", [], { limit: 1 });
      checks.odoo = "ok";
    } catch {
      checks.odoo = "down";
    }
    res.status(checks.ok ? 200 : 503).json(checks);
  });

  /** What the web chat page needs to draw itself. Nothing private. */
  web.get("/public/config", async (_req, res) => {
    try {
      const branding = await getBranding(app);
      res.json({
        storeName: branding.storeName,
        logoUrl: absoluteMedia(app, branding.logoUrl),
        primaryColor: branding.primaryColor,
        languages: await getLanguages(app),
        voiceNotes: Boolean(cfg.GROQ_API_KEY),
      });
    } catch {
      res.json({ storeName: cfg.STORE_NAME, logoUrl: null, primaryColor: "#7B3FF2", languages: ["en", "ar"], voiceNotes: false });
    }
  });

  web.use("/media", express.static(mediaDir(app), { maxAge: "1h", fallthrough: false, index: false }));
  web.use("/api", apiRouter(app));

  const publicDir = [resolve(here, "../public"), resolve(here, "public")].find((d) => existsSync(d));
  if (publicDir) web.use(express.static(publicDir, { maxAge: cfg.isProd ? "10m" : 0 }));

  const server = createServer(web);
  const io = new IoServer(server, { cors: { origin: cfg.isProd ? origins : true }, maxHttpBufferSize: 9_000_000 });
  app.io = io;

  // Dashboard live updates. The token is signed by the dashboard server for a signed-in staff member.
  io.of("/admin").use((socket, next) => {
    const payload = verifyToken(socket.handshake.auth?.token as string | undefined, cfg.AUTH_SECRET);
    if (!payload) return next(new Error("unauthorised"));
    next();
  });
  io.of("/admin").on("connection", (socket) => {
    void wa.status().then((s) => socket.emit("whatsapp:status", s));
  });

  const webchat = new WebchatChannel(app);
  webchat.attach(io.of("/webchat"));
  app.channels.set("webchat", webchat);
  app.channels.set("whatsapp", wa);

  let jobs: JobRunner | null = null;
  server.listen(cfg.BOT_PORT, () => {
    log.info({ port: cfg.BOT_PORT, aiProvider: cfg.aiProvider, webchat: cfg.BOT_PUBLIC_URL }, "Bot service is running");
  });

  // First catalog sync. Odoo may still be starting when the bot comes up, so it retries quietly.
  void (async () => {
    for (let attempt = 1; attempt <= 30; attempt++) {
      try {
        const res = await syncCatalog(app);
        log.info(res, "Catalog synced from Odoo");
        break;
      } catch (err) {
        log.warn({ attempt, err: (err as Error).message }, "Catalog sync failed, Odoo may still be starting");
        await new Promise((r) => setTimeout(r, Math.min(30_000, 3000 * attempt)));
      }
    }
    jobs = await startJobs(app);
  })();

  if (wa.autoStart) void wa.connect();

  let closing = false;
  const shutdown = async (signal: string) => {
    if (closing) return;
    closing = true;
    log.info({ signal }, "Shutting down");
    const force = setTimeout(() => process.exit(0), 8000);
    force.unref();
    try {
      await wa.stop();
      await jobs?.stop();
      await new Promise<void>((r) => io.close(() => r()));
      await closeDb();
    } finally {
      process.exit(0);
    }
  };
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("unhandledRejection", (err) => log.error({ err: (err as Error)?.message ?? String(err) }, "Unhandled rejection"));
}

main().catch((err) => {
  console.error("The bot service could not start:", err);
  process.exit(1);
});
