/** Staff content routes: instructions, answers library, synonyms, products, offers, automations, delivery zones. */
import { Router } from "express";
import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import type { AutomationJob, DeliveryZone, FaqEntry, Instruction, SynonymGroup } from "@vyro/core";
import { deliveryZones, faq, instructions, synonyms, users } from "@vyro/db";
import { findPartnerByPhone } from "@vyro/odoo";
import { createTestSession } from "../channels/webchat.js";
import type { App } from "../context.js";
import { automationHistory, runAutomationTest, testPhone } from "../services/automations.js";
import { absoluteMedia, allProducts, getLastSyncAt, invalidateSynonyms, syncCatalog } from "../services/catalog.js";
import { invalidateZones, listZones } from "../services/delivery.js";
import { invalidateOffers, listOffers } from "../services/offers.js";
import { getAutomationConfig, setAutomationConfig } from "../services/settings.js";
import { audit, h, HttpError, idParam, parse } from "./http.js";

const dateOrNull = z
  .union([z.string(), z.null()])
  .optional()
  .transform((v) => (v ? new Date(v) : v === null ? null : undefined))
  .refine((v) => v === undefined || v === null || !Number.isNaN(v.getTime()), "Invalid date");

const instructionBody = z.object({
  text: z.string().trim().min(3).max(2000),
  language: z.enum(["any", "en", "ar"]).default("any"),
  active: z.boolean().default(true),
  startsAt: dateOrNull,
  endsAt: dateOrNull,
});

const faqBody = z.object({
  question: z.string().trim().min(2).max(500),
  answerEn: z.string().trim().max(2000).default(""),
  answerAr: z.string().trim().max(2000).default(""),
  active: z.boolean().default(true),
});

const zoneBody = z.object({
  nameEn: z.string().trim().min(1).max(80),
  nameAr: z.string().trim().min(1).max(80),
  fee: z.coerce.number().min(0).max(1000),
  sameDayCutoff: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use the 24 hour format HH:mm"),
  supported: z.boolean().default(true),
  aliases: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
});

const automationBody = z
  .object({
    enabled: z.boolean(),
    templateEn: z.string().trim().min(5).max(1500),
    templateAr: z.string().trim().min(5).max(1500),
    sendTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use the 24 hour format HH:mm"),
    delayHours: z.coerce.number().min(0.25).max(72),
    maxAgeHours: z.coerce.number().min(1).max(240),
    dailyLimit: z.coerce.number().int().min(1).max(200),
  })
  .partial();

const termsBody = z.object({ terms: z.array(z.string().trim().min(1).max(60)).min(2, "A synonym group needs at least two words").max(20) });

export function contentRoutes(app: App): Router {
  const r = Router();
  const jobParam = (v: string): AutomationJob => {
    if (v !== "birthday" && v !== "abandoned_cart") throw new HttpError(404, "Unknown automation");
    return v;
  };

  /* ---------- Instructions ---------- */

  const instructionView = async (id: string): Promise<Instruction> => {
    const [row] = await app.db.select({ i: instructions, by: users.name }).from(instructions).leftJoin(users, eq(users.id, instructions.createdBy)).where(eq(instructions.id, id));
    if (!row) throw new HttpError(404, "Instruction not found");
    return toInstruction(row.i, row.by);
  };
  const toInstruction = (i: typeof instructions.$inferSelect, by: string | null): Instruction => ({
    id: i.id,
    text: i.text,
    language: i.language,
    active: i.active,
    startsAt: i.startsAt?.toISOString() ?? null,
    endsAt: i.endsAt?.toISOString() ?? null,
    createdByName: by,
    createdAt: i.createdAt.toISOString(),
  });

  r.get(
    "/instructions",
    h(async () => {
      const rows = await app.db.select({ i: instructions, by: users.name }).from(instructions).leftJoin(users, eq(users.id, instructions.createdBy)).orderBy(desc(instructions.createdAt));
      return rows.map((x) => toInstruction(x.i, x.by));
    }),
  );
  r.post(
    "/instructions",
    h(async (req) => {
      const body = parse(instructionBody, req.body);
      const [row] = await app.db
        .insert(instructions)
        .values({ text: body.text, language: body.language, active: body.active, startsAt: body.startsAt ?? null, endsAt: body.endsAt ?? null, createdBy: req.staff?.id ?? null })
        .returning();
      invalidateOffers();
      await audit(app, req, "instruction.create", row.id, { text: body.text.slice(0, 200) });
      return instructionView(row.id);
    }),
  );
  r.patch(
    "/instructions/:id",
    h(async (req) => {
      const id = idParam(req);
      const body = parse(instructionBody.partial(), req.body);
      const patch: Partial<typeof instructions.$inferInsert> = {};
      if (body.text !== undefined) patch.text = body.text;
      if (req.body?.language !== undefined) patch.language = body.language;
      if (req.body?.active !== undefined) patch.active = body.active;
      if (body.startsAt !== undefined) patch.startsAt = body.startsAt;
      if (body.endsAt !== undefined) patch.endsAt = body.endsAt;
      if (Object.keys(patch).length) await app.db.update(instructions).set(patch).where(eq(instructions.id, id));
      invalidateOffers();
      await audit(app, req, "instruction.update", id, patch);
      return instructionView(id);
    }),
  );
  r.delete(
    "/instructions/:id",
    h(async (req) => {
      const id = idParam(req);
      await app.db.delete(instructions).where(eq(instructions.id, id));
      invalidateOffers();
      await audit(app, req, "instruction.delete", id);
      return { ok: true };
    }),
  );

  /** "Test it": a private web chat session. A draft instruction applies only inside that session and is never stored. */
  r.post(
    "/test-session",
    h(async (req) => {
      const body = parse(z.object({ draftInstruction: z.object({ text: z.string().trim().min(3).max(2000), language: z.enum(["any", "en", "ar"]).default("any") }).nullish() }), req.body);
      return createTestSession(app, { draftInstruction: body.draftInstruction ?? null });
    }),
  );

  /* ---------- Answers library ---------- */

  const toFaq = (f: typeof faq.$inferSelect): FaqEntry => ({ id: f.id, question: f.question, answerEn: f.answerEn, answerAr: f.answerAr, source: f.source, active: f.active, createdAt: f.createdAt.toISOString() });

  r.get("/faq", h(async () => (await app.db.select().from(faq).orderBy(desc(faq.createdAt))).map(toFaq)));
  r.post(
    "/faq",
    h(async (req) => {
      const body = parse(faqBody, req.body);
      if (!body.answerEn && !body.answerAr) throw new HttpError(400, "Write the answer in at least one language.");
      const [row] = await app.db.insert(faq).values({ ...body, source: "manual" }).returning();
      await audit(app, req, "faq.create", row.id, { question: body.question });
      return toFaq(row);
    }),
  );
  r.patch(
    "/faq/:id",
    h(async (req) => {
      const id = idParam(req);
      const body = parse(faqBody.partial(), req.body);
      const patch: Partial<typeof faq.$inferInsert> = {};
      for (const key of ["question", "answerEn", "answerAr", "active"] as const) if (req.body?.[key] !== undefined) (patch as Record<string, unknown>)[key] = body[key];
      const [row] = Object.keys(patch).length ? await app.db.update(faq).set(patch).where(eq(faq.id, id)).returning() : await app.db.select().from(faq).where(eq(faq.id, id));
      if (!row) throw new HttpError(404, "Answer not found");
      await audit(app, req, "faq.update", id, patch);
      return toFaq(row);
    }),
  );
  r.delete(
    "/faq/:id",
    h(async (req) => {
      const id = idParam(req);
      await app.db.delete(faq).where(eq(faq.id, id));
      await audit(app, req, "faq.delete", id);
      return { ok: true };
    }),
  );

  /* ---------- Synonyms ---------- */

  const toGroup = (s: typeof synonyms.$inferSelect): SynonymGroup => ({ id: s.id, terms: s.terms });
  r.get("/synonyms", h(async () => (await app.db.select().from(synonyms)).map(toGroup)));
  r.post(
    "/synonyms",
    h(async (req) => {
      const { terms } = parse(termsBody, req.body);
      const [row] = await app.db.insert(synonyms).values({ terms }).returning();
      invalidateSynonyms();
      await audit(app, req, "synonym.create", row.id, { terms });
      return toGroup(row);
    }),
  );
  r.patch(
    "/synonyms/:id",
    h(async (req) => {
      const id = idParam(req);
      const { terms } = parse(termsBody, req.body);
      const [row] = await app.db.update(synonyms).set({ terms }).where(eq(synonyms.id, id)).returning();
      if (!row) throw new HttpError(404, "Synonym group not found");
      invalidateSynonyms();
      await audit(app, req, "synonym.update", id, { terms });
      return toGroup(row);
    }),
  );
  r.delete(
    "/synonyms/:id",
    h(async (req) => {
      const id = idParam(req);
      await app.db.delete(synonyms).where(eq(synonyms.id, id));
      invalidateSynonyms();
      await audit(app, req, "synonym.delete", id);
      return { ok: true };
    }),
  );

  /* ---------- Products and offers (read only, Odoo is the source of truth) ---------- */

  r.get(
    "/products",
    h(async (req) => {
      const q = String(req.query.q ?? "").trim().toLowerCase();
      const category = String(req.query.category ?? "").trim().toLowerCase();
      const stock = String(req.query.stock ?? "all");
      const all = await allProducts(app);
      const products = all
        .filter((p) => !q || `${p.name} ${p.nameAr} ${p.category} ${p.material} ${p.color}`.toLowerCase().includes(q))
        .filter((p) => !category || p.category.toLowerCase() === category)
        .filter((p) => stock === "all" || (stock === "in" ? p.inStock : !p.inStock))
        .sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name))
        .map((p) => ({ ...p, imageUrl: absoluteMedia(app, p.imageUrl) }));
      return { products, categories: [...new Set(all.map((p) => p.category))].sort(), lastSyncAt: getLastSyncAt(), odooUrl: app.cfg.odooPublicUrl };
    }),
  );
  r.post(
    "/products/sync",
    h(async (req) => {
      const res = await syncCatalog(app);
      invalidateOffers();
      await audit(app, req, "catalog.sync", null, res);
      return { ok: true, ...res };
    }),
  );
  r.get("/offers", h(async () => ({ offers: await listOffers(app) })));

  /* ---------- Automations ---------- */

  r.get(
    "/automations",
    h(async () => {
      const phone = testPhone(app);
      let testCustomer: { name: string; phone: string } | null = null;
      try {
        const partner = await findPartnerByPhone(app.odoo, phone, app.cfg.DEFAULT_PHONE_REGION);
        testCustomer = partner ? { name: partner.name, phone } : null;
      } catch {
        testCustomer = null;
      }
      return { configs: [await getAutomationConfig(app, "birthday"), await getAutomationConfig(app, "abandoned_cart")], runs: await automationHistory(app, 60), testCustomer };
    }),
  );
  r.put(
    "/automations/:job",
    h(async (req) => {
      const job = jobParam(req.params.job);
      const patch = parse(automationBody, req.body);
      const next = await setAutomationConfig(app, job, patch);
      await audit(app, req, "automation.update", job, patch);
      return next;
    }),
  );
  r.post(
    "/automations/:job/run-test",
    h(async (req) => {
      const job = jobParam(req.params.job);
      const body = parse(z.object({ dryRun: z.boolean().optional(), phone: z.string().trim().max(30).optional() }), req.body);
      const result = await runAutomationTest(app, job, { dryRun: body.dryRun, phone: body.phone || null });
      await audit(app, req, "automation.run_test", job, { dryRun: Boolean(body.dryRun), status: result.status });
      return result;
    }),
  );

  /* ---------- Delivery zones ---------- */

  const toZone = (z0: typeof deliveryZones.$inferSelect): DeliveryZone => ({ id: z0.id, nameEn: z0.nameEn, nameAr: z0.nameAr, fee: z0.fee, sameDayCutoff: z0.sameDayCutoff, supported: z0.supported, aliases: z0.aliases });
  r.get("/delivery-zones", h(async () => listZones(app)));
  r.post(
    "/delivery-zones",
    h(async (req) => {
      const body = parse(zoneBody, req.body);
      const [row] = await app.db.insert(deliveryZones).values(body).returning();
      invalidateZones();
      await audit(app, req, "zone.create", row.id, body);
      return toZone(row);
    }),
  );
  r.patch(
    "/delivery-zones/:id",
    h(async (req) => {
      const id = idParam(req);
      const body = parse(zoneBody.partial(), req.body);
      const patch: Record<string, unknown> = {};
      for (const key of ["nameEn", "nameAr", "fee", "sameDayCutoff", "supported", "aliases"] as const) if (req.body?.[key] !== undefined) patch[key] = body[key];
      const [row] = Object.keys(patch).length ? await app.db.update(deliveryZones).set(patch).where(eq(deliveryZones.id, id)).returning() : await app.db.select().from(deliveryZones).where(eq(deliveryZones.id, id));
      if (!row) throw new HttpError(404, "Delivery zone not found");
      invalidateZones();
      await audit(app, req, "zone.update", id, patch);
      return toZone(row);
    }),
  );
  r.delete(
    "/delivery-zones/:id",
    h(async (req) => {
      const id = idParam(req);
      await app.db.delete(deliveryZones).where(eq(deliveryZones.id, id));
      invalidateZones();
      await audit(app, req, "zone.delete", id);
      return { ok: true };
    }),
  );

  return r;
}
