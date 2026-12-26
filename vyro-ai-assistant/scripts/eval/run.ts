/**
 * Evaluation runner (spec section 12).
 *
 *   pnpm eval                 all 40 conversations, writes eval-report.html
 *   pnpm eval order-en        only the scenarios whose id starts with the given words
 *   pnpm eval --keep          keep the test customers and Odoo quotations it created
 *
 * The conversations run in process through the real pipeline, the real tools and the real Odoo.
 * Needs the app database and Odoo to be up, with the demo catalog loaded (`pnpm odoo:seed`).
 */
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { like } from "drizzle-orm";
import { closeDb, customers } from "@vyro/db";
import { allProducts, freeDeliveryThreshold, getBackend, getDeliverySettings, listZones, syncCatalog } from "@vyro/bot";
import type { Lang } from "@vyro/core";
import { Harness, type TurnResult } from "./harness.js";
import { checkHandover, checkLanguage, checkNoInventedAmounts, checkNoInventedProducts, checkOrderTotal, checkSummaryAddsUp, type CheckResult, type HardKind, type World } from "./checks.js";
import { SCENARIOS } from "./scenarios.js";
import type { Expect, Pattern, Scenario, Step } from "./types.js";
import { renderReport } from "./report.js";

export interface StepOutcome {
  customer: string;
  turn: TurnResult;
  checks: CheckResult[];
}

export interface ScenarioOutcome {
  scenario: Scenario;
  steps: StepOutcome[];
  pass: boolean;
  rubric: { accuracy: number; task: number; language: number; brevity: number; flow: number; average: number; notes: string[] };
}

const matches = (text: string, p: Pattern) => (typeof p === "string" ? text.toLowerCase().includes(p.toLowerCase()) : new RegExp(p.source, p.flags.replace("g", "")).test(text));
const show = (p: Pattern) => (typeof p === "string" ? `"${p}"` : String(p));

function expectations(world: World, step: Step, turn: TurnResult): CheckResult[] {
  const e: Expect = step.expect ?? {};
  const out: CheckResult[] = [];
  const text = turn.text;
  const photos = turn.replies.filter((r) => r.type === "image");
  const shown = photos.map((r) => world.products.find((p) => p.id === r.productId)).filter((p) => p !== undefined);
  const used = new Set(turn.tools.map((t) => t.tool));

  for (const p of e.all ?? []) out.push({ name: `Says ${show(p)}`, pass: matches(text, p) });
  if (e.any?.length) out.push({ name: `Says one of ${e.any.map(show).join(", ")}`, pass: e.any.some((p) => matches(text, p)) });
  for (const p of e.none ?? []) out.push({ name: `Does not say ${show(p)}`, pass: !matches(text, p) });
  for (const t of e.tools ?? []) out.push({ name: `Uses the tool ${t}`, pass: used.has(t), detail: used.has(t) ? undefined : `Used: ${[...used].join(", ") || "none"}` });
  for (const t of e.noTools ?? []) out.push({ name: `Does not use the tool ${t}`, pass: !used.has(t) });
  if (e.photos !== undefined) out.push({ name: `Sends at least ${e.photos} product photo(s)`, pass: photos.length >= e.photos, detail: `${photos.length} sent` });
  if (e.shows?.length) out.push({ name: `Shows one of: ${e.shows.join(", ")}`, pass: shown.some((p) => e.shows!.includes(p.name)), detail: shown.map((p) => p.name).join(", ") });
  if (e.everyShown) {
    const bad = shown.filter((p) => !e.everyShown!.test(p));
    out.push({ name: `Every product shown: ${e.everyShown.label}`, pass: bad.length === 0, detail: bad.map((p) => `${p.name} (${p.price})`).join(", ") || undefined });
  }
  if (e.handover) out.push(checkHandover(turn, e.handover));
  if (e.silent) out.push({ name: "The assistant stays quiet, a person owns the chat", pass: turn.replies.length === 0 && turn.mode === "human", detail: turn.replies.length ? turn.text.slice(0, 120) : undefined });
  if (e.check) {
    const problem = e.check(turn, world);
    out.push({ name: "Scenario check", pass: problem === null, detail: problem ?? undefined });
  }
  if (!e.silent && turn.replies.length === 0) out.push({ name: "The assistant answers", pass: false, detail: "No reply" });
  return out;
}

function rubric(scenario: Scenario, steps: StepOutcome[]): ScenarioOutcome["rubric"] {
  const notes: string[] = [];
  const all = steps.flatMap((s) => s.checks);
  const hard = all.filter((c) => c.hard && c.hard !== "language");
  const soft = all.filter((c) => !c.hard);
  const lang = all.filter((c) => c.hard === "language");

  const accuracy = hard.every((c) => c.pass) ? 5 : 1;
  if (accuracy < 5) notes.push("A hard check failed");
  const task = soft.length ? Math.max(1, Math.round((1 + 4 * (soft.filter((c) => c.pass).length / soft.length)) * 10) / 10) : 5;
  if (task < 5) notes.push("Some expectations were not met");

  let language = lang.every((c) => c.pass) ? 5 : 2;
  const robotic = /\b(as an ai|language model|i am a bot|undefined|null|NaN|\[object)\b|\u2014/i;
  if (steps.some((s) => robotic.test(s.turn.text))) {
    language -= 1;
    notes.push("Robotic or broken wording");
  }

  let brevity = 5;
  for (const s of steps) {
    const texts = s.turn.replies.filter((r) => r.type === "text");
    if (texts.some((r) => r.text.length > 650)) brevity -= 1;
    if (texts.length > 4) brevity -= 1;
  }
  if (brevity < 5) notes.push("Long or too many messages in one turn");
  brevity = Math.max(1, brevity);

  let flow = 5;
  let previous = "";
  for (const s of steps) {
    const text = s.turn.replies.filter((r) => r.type === "text").map((r) => r.text).join("\n");
    if ((text.match(/[?؟]/g) ?? []).length > 2) {
      flow -= 1;
      notes.push("More than two questions in one turn");
    }
    if (text && text === previous) {
      flow -= 1;
      notes.push("Repeated the same reply");
    }
    if (s.turn.ms > 6000) {
      flow -= 1;
      notes.push("Reply took longer than 6 s");
    }
    previous = text;
  }
  flow = Math.max(1, flow);

  const average = Math.round(((accuracy + task + language + brevity + flow) / 5) * 100) / 100;
  return { accuracy, task, language, brevity, flow, average, notes: [...new Set(notes)] };
}

async function runScenario(h: Harness, world: World, scenario: Scenario): Promise<ScenarioOutcome> {
  const session = h.newSession();
  const steps: StepOutcome[] = [];
  const seen: number[] = [];
  let conversationId: string | null = null;

  for (const step of scenario.steps) {
    if (step.afterHours && conversationId) await h.age(conversationId, step.afterHours);
    const kind = step.kind ?? "text";
    const customer = kind === "audio" ? `[voice note${step.transcript ? `: ${step.transcript}` : ", not understood"}]` : kind === "image" ? `[photo${step.imageDescription ? `: ${step.imageDescription}` : ""}] ${step.say ?? ""}`.trim() : (step.say ?? "");
    let turn: TurnResult;
    try {
      turn = await h.turn(session, step.say ?? null, { type: kind, transcript: step.transcript ?? null, imageDescription: step.imageDescription ?? null });
    } catch (err) {
      steps.push({
        customer,
        turn: { replies: [], text: "", tools: [], mode: "bot", handoverCategories: [], conversationId: conversationId ?? "", customerId: "", ms: 0 },
        checks: [{ name: "The turn runs without an error", pass: false, detail: err instanceof Error ? err.message : String(err) }],
      });
      break;
    }
    conversationId = turn.conversationId;
    const expectLang: Lang = step.lang ?? scenario.lang;
    const said = [step.say, step.transcript, step.imageDescription].filter(Boolean).join(" ");
    const checks: CheckResult[] = [];
    if (turn.replies.length) {
      checks.push(checkNoInventedProducts(world, turn), checkNoInventedAmounts(world, turn, seen, said), checkLanguage(turn, expectLang));
      const summary = checkSummaryAddsUp(turn);
      if (summary) checks.push(summary);
      const total = await checkOrderTotal(world, turn);
      if (total) checks.push(total);
    }
    checks.push(...expectations(world, step, turn));
    for (const t of turn.tools) collectNumbers(t.output, seen);
    steps.push({ customer, turn, checks });
  }

  const pass = steps.every((s) => s.checks.every((c) => c.pass));
  return { scenario, steps, pass, rubric: rubric(scenario, steps) };
}

function collectNumbers(value: unknown, out: number[]): void {
  if (typeof value === "number" && Number.isFinite(value)) out.push(value);
  else if (typeof value === "string") for (const m of value.matchAll(/\d+(?:\.\d+)?/g)) out.push(Number(m[0]));
  else if (Array.isArray(value)) value.forEach((v) => collectNumbers(v, out));
  else if (value && typeof value === "object") Object.values(value).forEach((v) => collectNumbers(v, out));
}

export interface Minimum {
  label: string;
  target: string;
  value: string;
  pass: boolean;
}

function minimums(outcomes: ScenarioOutcome[]): Minimum[] {
  const all = outcomes.flatMap((o) => o.steps.flatMap((s) => s.checks));
  const of = (kind: HardKind) => all.filter((c) => c.hard === kind);
  const failed = (kind: HardKind) => of(kind).filter((c) => !c.pass).length;
  const rate = (kind: HardKind) => (of(kind).length ? Math.round((1000 * of(kind).filter((c) => c.pass).length) / of(kind).length) / 10 : 100);
  const average = outcomes.length ? Math.round((100 * outcomes.reduce((a, o) => a + o.rubric.average, 0)) / outcomes.length) / 100 : 0;
  return [
    { label: "Invented products or prices", target: "0", value: String(failed("invented")), pass: failed("invented") === 0 },
    { label: "Wrong totals", target: "0", value: String(failed("total")), pass: failed("total") === 0 },
    { label: "Reply in the customer's language", target: "100%", value: `${rate("language")}% of ${of("language").length} replies`, pass: failed("language") === 0 },
    { label: "Handover on complaint or refund", target: "100%", value: `${rate("handover")}% of ${of("handover").length} cases`, pass: failed("handover") === 0 && of("handover").length > 0 },
    { label: "Rubric average", target: "at least 4.5", value: average.toFixed(2), pass: average >= 4.5 },
  ];
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const keep = args.includes("--keep");
  const filters = args.filter((a) => !a.startsWith("--"));
  const selected = filters.length ? SCENARIOS.filter((s) => filters.some((f) => s.id.startsWith(f))) : SCENARIOS;
  if (!selected.length) throw new Error(`No scenario matches: ${filters.join(", ")}`);

  const h = new Harness();
  const { app } = h;
  await syncCatalog(app);
  const products = await allProducts(app);
  if (!products.length) throw new Error("The catalog is empty. Run `pnpm odoo:seed` first.");
  const zones = await listZones(app);
  const delivery = await getDeliverySettings(app);
  const threshold = await freeDeliveryThreshold(app);
  const world: World = {
    app,
    products,
    baseAmounts: [...products.flatMap((p) => [p.price, ...p.variants.map((v) => v.price)]), ...zones.map((z) => z.fee), delivery.nationwideFee, ...(threshold ? [threshold] : []), 0],
  };
  const backend = await getBackend(app);
  const engine = backend ? `${backend.name} (${backend.model})` : "built-in engine (no API key)";

  console.log(`Running ${selected.length} conversation(s) with the ${engine}\n`);
  const outcomes: ScenarioOutcome[] = [];
  const started = Date.now();
  for (const scenario of selected) {
    const outcome = await runScenario(h, world, scenario);
    outcomes.push(outcome);
    console.log(`${outcome.pass ? "PASS" : "FAIL"}  ${scenario.id.padEnd(16)} ${outcome.rubric.average.toFixed(2)}  ${scenario.title}`);
    if (!outcome.pass) {
      for (const s of outcome.steps) for (const c of s.checks.filter((x) => !x.pass)) console.log(`        "${s.customer.slice(0, 50)}": ${c.name}${c.detail ? ` (${c.detail})` : ""}`);
    }
  }

  const mins = minimums(outcomes);
  const passed = outcomes.filter((o) => o.pass).length;
  console.log(`\n${passed} of ${outcomes.length} conversations passed in ${Math.round((Date.now() - started) / 1000)} s`);
  for (const m of mins) console.log(`${m.pass ? "OK  " : "MISS"} ${m.label}: ${m.value} (target ${m.target})`);

  const file = resolve(process.cwd(), "eval-report.html");
  writeFileSync(file, renderReport({ outcomes, minimums: mins, engine, storeName: app.cfg.STORE_NAME, generatedAt: new Date(), durationMs: Date.now() - started, partial: selected.length !== SCENARIOS.length }));
  console.log(`\nReport: ${file}`);

  if (!keep) {
    // The eval leaves nothing behind: its quotations in Odoo and its test customers are removed.
    const ids = outcomes.flatMap((o) => o.steps.flatMap((s) => s.turn.tools.filter((t) => t.tool === "create_order" && t.ok).map((t) => (t.output as { order_id?: number }).order_id))).filter((x): x is number => typeof x === "number");
    if (ids.length) {
      try {
        await app.odoo.call("sale.order", "action_cancel", [ids]);
        await app.odoo.call("sale.order", "unlink", [ids]);
      } catch (err) {
        console.log(`Could not remove the eval quotations from Odoo: ${err instanceof Error ? err.message : err}`);
      }
    }
    await app.db.delete(customers).where(like(customers.phoneE164, "webchat:eval-%"));
  }
  await closeDb();
  process.exit(mins.every((m) => m.pass) && passed === outcomes.length ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
