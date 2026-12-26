/**
 * Prepares the demo Odoo: modules, custom fields, company settings, catalog, stock, offers, customers, carts.
 * Safe to run again at any time: it updates existing records and restores stock and demo orders.
 *
 *   pnpm odoo:seed            full setup
 *   pnpm odoo:seed --quick    skip module install and language install (used by demo:reset)
 */
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import sharp from "sharp";
import { currencyDecimals, loadConfig, normalizePhone, repoRoot, type Config } from "@vyro/core";
import { ensureCustomFields, m2oId, OdooClient, OdooError } from "@vyro/odoo";
import { productSvg } from "./lib/product-art.js";
import { SAMPLE_CATALOG, type CatalogItem } from "./sample-catalog.js";

const MODULES = ["sale_management", "website_sale", "stock", "loyalty", "sale_loyalty", "website_sale_loyalty", "delivery", "payment_demo", "contacts"];

export const OFFER_NAMES = {
  bundle: "Bracelet + Ring 15% off",
  freeDelivery: (threshold: number, currency: string) => `Free delivery over ${threshold} ${currency}`,
  birthday: "Birthday 10%",
};

const log = (msg: string) => console.log(`[seed-odoo] ${msg}`);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Prices in the sample catalog are written for 3-decimal currencies (OMR, KWD, BHD). Scale for the others. */
export function priceScale(currency: string): number {
  return currencyDecimals(currency) === 3 ? 1 : 10;
}

async function connect(cfg: Config): Promise<OdooClient> {
  const make = (apiKey: string) => new OdooClient({ url: cfg.ODOO_URL, db: cfg.ODOO_DB, user: cfg.ODOO_USER, apiKey, timeoutMs: 60_000 });
  for (let attempt = 0; attempt < 40; attempt++) {
    try {
      const client = make(cfg.ODOO_API_KEY);
      await client.authenticate();
      return client;
    } catch (err) {
      if (err instanceof OdooError && err.kind === "auth") {
        // Fresh Odoo database: the admin password is still "admin". Set it to ODOO_API_KEY.
        if (cfg.ODOO_API_KEY !== "admin") {
          const boot = make("admin");
          const uid = await boot.authenticate().catch(() => null);
          if (uid) {
            await boot.write("res.users", [uid], { password: cfg.ODOO_API_KEY });
            log("Admin password changed from the default to ODOO_API_KEY");
            continue;
          }
        }
        throw err;
      }
      if (attempt === 0) log(`Waiting for Odoo at ${cfg.ODOO_URL} ...`);
      await sleep(5000);
    }
  }
  throw new Error("Odoo did not become reachable");
}

async function installModules(client: OdooClient): Promise<void> {
  for (const name of MODULES) {
    const [mod] = await client.searchRead<{ id: number; state: string }>("ir.module.module", [["name", "=", name]], ["state"]);
    if (!mod) throw new Error(`Odoo module ${name} is not available in this Odoo`);
    if (mod.state === "installed") continue;
    log(`Installing module ${name} ...`);
    for (let attempt = 0; ; attempt++) {
      try {
        await client.call("ir.module.module", "button_immediate_install", [[mod.id]], {}, 900_000);
        break;
      } catch (err) {
        // A running Odoo cron can hold a lock for a moment. Wait and try again.
        if (attempt >= 6) throw err;
        await sleep(5000);
        const [again] = await client.searchRead<{ state: string }>("ir.module.module", [["id", "=", mod.id]], ["state"]);
        if (again?.state === "installed") break;
      }
    }
  }
}

async function configureCompany(client: OdooClient, cfg: Config): Promise<{ websiteId: number }> {
  const [currency] = await client.searchRead<{ id: number }>("res.currency", [["name", "=", cfg.CURRENCY]], ["id"], { context: { active_test: false } });
  if (!currency) throw new Error(`Currency ${cfg.CURRENCY} does not exist in Odoo`);
  await client.write("res.currency", [currency.id], { active: true });
  const [company] = await client.searchRead<{ id: number; currency_id: unknown }>("res.company", [], ["currency_id"], { limit: 1, order: "id" });
  const [country] = await client.search("res.country", [["code", "=", cfg.DEFAULT_PHONE_REGION]]).then((ids) => ids).catch(() => []);
  const vals: Record<string, unknown> = { name: cfg.STORE_NAME, account_sale_tax_id: false };
  if (country) vals.country_id = country;
  if (m2oId(company.currency_id) !== currency.id) vals.currency_id = currency.id;
  try {
    await client.write("res.company", [company.id], vals);
  } catch (err) {
    // The currency cannot change once accounting entries exist. Keep the rest.
    log(`Company currency not changed: ${(err as Error).message.split("\n")[0]}`);
    delete vals.currency_id;
    await client.write("res.company", [company.id], vals);
  }

  // Installing the shop creates a default price list in the old company currency. Orders take their currency
  // from the price list, so it has to follow the company currency or the payment page shows the wrong one.
  const [after] = await client.searchRead<{ id: number; currency_id: unknown }>("res.company", [["id", "=", company.id]], ["currency_id"]);
  const companyCurrency = m2oId(after.currency_id);
  const stale = await client.search("product.pricelist", [["currency_id", "!=", companyCurrency]], { context: { active_test: false } });
  if (stale.length) {
    await client.write("product.pricelist", stale, { currency_id: companyCurrency });
    log(`Price lists switched to the company currency: ${stale.length}`);
  }

  const [website] = await client.searchRead<{ id: number }>("website", [], ["id"], { limit: 1, order: "id" });
  await client.write("website", [website.id], { name: cfg.STORE_NAME });

  for (const [key, value] of [["web.base.url", cfg.odooPublicUrl], ["web.base.url.freeze", "True"]]) {
    const ids = await client.search("ir.config_parameter", [["key", "=", key]]);
    if (ids.length) await client.write("ir.config_parameter", ids, { value });
    else await client.create("ir.config_parameter", { key, value });
  }

  // Prices in the demo are final prices: no taxes on the delivery product either.
  const carriers = await client.searchRead<{ product_id: unknown }>("delivery.carrier", [], ["product_id"]);
  for (const c of carriers) {
    const [p] = await client.read<{ product_tmpl_id: unknown }>("product.product", [m2oId(c.product_id)!], ["product_tmpl_id"]);
    await client.write("product.template", [m2oId(p.product_tmpl_id)!], { taxes_id: [[6, 0, []]] });
  }

  const demo = await client.search("payment.provider", [["code", "=", "demo"]], { context: { active_test: false } });
  if (demo.length) await client.write("payment.provider", demo, { state: "test", is_published: true });
  return { websiteId: website.id };
}

async function installArabic(client: OdooClient): Promise<void> {
  try {
    const [lang] = await client.searchRead<{ id: number; active: boolean }>("res.lang", [["code", "=", "ar_001"]], ["active"], { context: { active_test: false } });
    if (!lang || lang.active) return;
    log("Activating Arabic in Odoo (website and customer language) ...");
    const wizard = await client.create("base.language.install", { lang_ids: [[6, 0, [lang.id]]], overwrite: false });
    await client.call("base.language.install", "lang_install", [[wizard]], {}, 600_000);
  } catch (err) {
    log(`Arabic language not activated (not required): ${(err as Error).message.split("\n")[0]}`);
  }
}

/** Removes orders, carts and coupons from earlier demo runs so each rehearsal starts clean. */
async function clearDemoActivity(client: OdooClient): Promise<void> {
  const confirmed = await client.search("sale.order", [["state", "=", "sale"]]);
  for (const id of confirmed) {
    try {
      await client.call("sale.order", "action_cancel", [[id]], { context: { disable_cancel_warning: true } });
    } catch {
      // Orders that cannot be cancelled (already invoiced) are left in place.
    }
  }
  const removable = await client.search("sale.order", [["state", "in", ["draft", "sent", "cancel"]]]);
  if (removable.length) {
    const sent = await client.search("sale.order", [["id", "in", removable], ["state", "=", "sent"]]);
    if (sent.length) await client.call("sale.order", "action_cancel", [sent], { context: { disable_cancel_warning: true } }).catch(() => undefined);
    await client.unlink("sale.order", removable).catch((err) => log(`Some old orders were kept: ${(err as Error).message.split("\n")[0]}`));
  }
  const cards = await client.search("loyalty.card", [["program_id.name", "=", OFFER_NAMES.birthday]]);
  if (cards.length) await client.unlink("loyalty.card", cards).catch(() => undefined);
}

async function upsert(client: OdooClient, model: string, domain: [string, string, unknown][], values: Record<string, unknown>, context?: Record<string, unknown>): Promise<number> {
  const ids = await client.search(model, domain, { limit: 1, context: { active_test: false, ...context } });
  if (ids.length) {
    await client.write(model, ids, values, context);
    return ids[0];
  }
  return client.create(model, values, context);
}

function loadCatalog(): CatalogItem[] {
  const file = resolve(repoRoot(), "catalog.json");
  if (!existsSync(file)) return SAMPLE_CATALOG;
  log("Using catalog.json (scraped client catalog)");
  const raw = JSON.parse(readFileSync(file, "utf8")) as Partial<CatalogItem>[];
  return raw
    .filter((r) => r.name && typeof r.price === "number")
    .map((r) => ({
      name: r.name!,
      nameAr: r.nameAr ?? "",
      category: (r.category as CatalogItem["category"]) ?? "Bracelets",
      price: r.price!,
      description: r.description ?? "",
      descriptionAr: r.descriptionAr ?? "",
      material: r.material ?? "",
      color: r.color ?? "",
      sizeInfo: r.sizeInfo ?? "",
      occasions: r.occasions ?? [],
      stock: r.stock ?? 10,
      variants: r.variants,
      art: r.art ?? { kind: "giftcard" },
      imageUrl: r.imageUrl,
      url: r.url,
    }));
}

async function imageFor(item: CatalogItem): Promise<string> {
  if (item.imageUrl) {
    try {
      const res = await fetch(item.imageUrl);
      if (res.ok) return (await sharp(Buffer.from(await res.arrayBuffer())).resize(1024, 1024, { fit: "inside" }).png().toBuffer()).toString("base64");
    } catch {
      // Fall back to the generated placeholder.
    }
  }
  return (await sharp(Buffer.from(productSvg(item))).png().toBuffer()).toString("base64");
}

async function seedCatalog(client: OdooClient, cfg: Config, fromScrape: boolean): Promise<Map<string, { templateId: number; variantIds: number[] }>> {
  const scale = fromScrape ? 1 : priceScale(cfg.CURRENCY);
  const catalog = loadCatalog();
  const [warehouse] = await client.searchRead<{ lot_stock_id: unknown }>("stock.warehouse", [], ["lot_stock_id"], { limit: 1 });
  const stockLocation = m2oId(warehouse.lot_stock_id)!;

  const categoryIds = new Map<string, { internal: number; website: number }>();
  for (const name of [...new Set(catalog.map((c) => c.category))]) {
    const internal = await upsert(client, "product.category", [["name", "=", name]], { name });
    const website = await upsert(client, "product.public.category", [["name", "=", name]], { name });
    categoryIds.set(name, { internal, website });
  }

  const attributeIds = new Map<string, number>();
  const valueIds = new Map<string, number>();
  const attrValue = async (attribute: string, value: string) => {
    if (!attributeIds.has(attribute)) {
      attributeIds.set(attribute, await upsert(client, "product.attribute", [["name", "=", attribute]], { name: attribute, create_variant: "always" }));
    }
    const key = `${attribute}:${value}`;
    if (!valueIds.has(key)) {
      valueIds.set(key, await upsert(client, "product.attribute.value", [["name", "=", value], ["attribute_id", "=", attributeIds.get(attribute)!]], { name: value, attribute_id: attributeIds.get(attribute)! }));
    }
    return valueIds.get(key)!;
  };

  const result = new Map<string, { templateId: number; variantIds: number[] }>();
  let done = 0;
  for (const item of catalog) {
    const isGiftCard = item.category === "Gift Cards";
    const cat = categoryIds.get(item.category)!;
    const values: Record<string, unknown> = {
      name: item.name,
      list_price: Math.round(item.price * scale * 1000) / 1000,
      categ_id: cat.internal,
      public_categ_ids: [[6, 0, [cat.website]]],
      description_sale: item.description,
      type: isGiftCard ? "service" : "consu",
      is_storable: !isGiftCard,
      sale_ok: true,
      is_published: true,
      active: true,
      taxes_id: [[6, 0, []]],
      x_material: item.material,
      x_color: item.color,
      x_size_info: item.sizeInfo,
      x_occasion: item.occasions.join(", "),
      x_name_ar: item.nameAr,
      x_description_ar: item.descriptionAr,
      x_ai_translated: false,
      image_1920: await imageFor(item),
    };
    const existing = await client.search("product.template", [["name", "=", item.name]], { limit: 1, context: { active_test: false } });
    let templateId: number;
    if (existing.length) {
      templateId = existing[0];
      await client.write("product.template", [templateId], values);
    } else {
      if (item.variants) {
        const ids: number[] = [];
        for (const v of item.variants.values) ids.push(await attrValue(item.variants.attribute, v));
        values.attribute_line_ids = [[0, 0, { attribute_id: attributeIds.get(item.variants.attribute)!, value_ids: [[6, 0, ids]] }]];
      }
      templateId = await client.create("product.template", values);
    }
    const variantIds = await client.search("product.product", [["product_tmpl_id", "=", templateId]], { order: "id" });
    if (!isGiftCard) {
      const per = variantIds.length ? Math.floor(item.stock / variantIds.length) : 0;
      for (let i = 0; i < variantIds.length; i++) {
        // Low stock items keep their exact total: the remainder goes to the first variant.
        const qty = per + (i === 0 ? item.stock - per * variantIds.length : 0);
        const quant = await client.create("stock.quant", { product_id: variantIds[i], location_id: stockLocation, inventory_quantity: qty }, { inventory_mode: true });
        await client.call("stock.quant", "action_apply_inventory", [[quant]]);
      }
    }
    result.set(item.name, { templateId, variantIds });
    done++;
    if (done % 10 === 0) log(`  ${done}/${catalog.length} products`);
  }

  // Gift card products fill the standard Odoo gift card program, so paid cards get a real code.
  try {
    const giftTemplates = [...result.entries()].filter(([name]) => name.startsWith("Gift Card")).flatMap(([, v]) => v.variantIds);
    const [rule] = await client.searchRead<{ id: number }>("loyalty.rule", [["program_id.program_type", "=", "gift_card"]], ["id"], { limit: 1 });
    if (rule && giftTemplates.length) await client.write("loyalty.rule", [rule.id], { product_ids: giftTemplates.map((id) => [4, id, 0]) });
  } catch (err) {
    log(`Gift card program not linked: ${(err as Error).message.split("\n")[0]}`);
  }
  return result;
}

async function seedOffers(client: OdooClient, cfg: Config): Promise<void> {
  const scale = priceScale(cfg.CURRENCY);
  const cat = async (name: string) => (await client.search("product.category", [["name", "=", name]], { limit: 1 }))[0];
  const bracelets = await cat("Bracelets");
  const rings = await cat("Rings");
  const freeName = OFFER_NAMES.freeDelivery(30 * scale, cfg.CURRENCY);

  const programs: { name: string; values: Record<string, unknown>; rules: Record<string, unknown>[]; rewards: Record<string, unknown>[] }[] = [];
  if (bracelets && rings) {
    programs.push({
      name: OFFER_NAMES.bundle,
      values: { program_type: "promotion", applies_on: "current", trigger: "auto" },
      // One point for a bracelet in the order, one for a ring. The reward needs both points.
      rules: [
        { product_category_id: bracelets, minimum_qty: 1, reward_point_amount: 1, reward_point_mode: "order" },
        { product_category_id: rings, minimum_qty: 1, reward_point_amount: 1, reward_point_mode: "order" },
      ],
      rewards: [{ reward_type: "discount", discount: 15, discount_mode: "percent", discount_applicability: "cheapest", required_points: 2 }],
    });
  }
  programs.push(
    {
      name: freeName,
      values: { program_type: "promotion", applies_on: "current", trigger: "auto" },
      rules: [{ minimum_amount: 30 * scale, minimum_amount_tax_mode: "incl", reward_point_amount: 1, reward_point_mode: "order" }],
      rewards: [{ reward_type: "shipping", required_points: 1 }],
    },
    {
      name: OFFER_NAMES.birthday,
      values: { program_type: "coupons", applies_on: "current", trigger: "with_code" },
      rules: [{ minimum_qty: 1, reward_point_amount: 1, reward_point_mode: "order" }],
      rewards: [{ reward_type: "discount", discount: 10, discount_mode: "percent", discount_applicability: "order", required_points: 1 }],
    },
  );

  for (const p of programs) {
    const existing = await client.search("loyalty.program", [["name", "=", p.name]], { limit: 1, context: { active_test: false } });
    if (existing.length) {
      await client.write("loyalty.program", existing, { active: true });
      continue;
    }
    await client.create("loyalty.program", {
      name: p.name,
      ...p.values,
      rule_ids: p.rules.map((r) => [0, 0, r]),
      reward_ids: p.rewards.map((r) => [0, 0, r]),
    });
  }
}

interface DemoCustomer {
  name: string;
  phone: string;
  lang: "ar" | "en";
  birthday: string;
  email?: string;
}

function todayIn(timezone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function demoTestPhone(cfg: Config): string {
  return normalizePhone(cfg.DEMO_TEST_PHONE || cfg.STAFF_ALERT_NUMBER || "+96890000001", cfg.DEFAULT_PHONE_REGION) ?? "+96890000001";
}

async function seedCustomers(client: OdooClient, cfg: Config, products: Map<string, { templateId: number; variantIds: number[] }>, websiteId: number): Promise<void> {
  const today = todayIn(cfg.TIMEZONE);
  const testPhone = demoTestPhone(cfg);
  const customers: DemoCustomer[] = [
    { name: "Demo Tester", phone: testPhone, lang: "en", birthday: `1990-${today.slice(5)}` },
    { name: "Fatma Al Balushi", phone: "+96891110001", lang: "ar", birthday: "1992-03-14", email: "fatma@example.com" },
    { name: "Ahmed Al Harthy", phone: "+96891110002", lang: "ar", birthday: "1988-07-02" },
    { name: "Maryam Al Lawati", phone: "+96891110003", lang: "ar", birthday: "1995-11-21" },
    { name: "Salim Al Rashdi", phone: "+96891110004", lang: "ar", birthday: "1985-01-30" },
    { name: "Sara Thompson", phone: "+96891110005", lang: "en", birthday: "1991-05-09", email: "sara@example.com" },
    { name: "Khalid Al Zadjali", phone: "+96891110006", lang: "ar", birthday: "1993-09-17" },
    { name: "Noor Al Hinai", phone: "+96891110007", lang: "ar", birthday: "1998-12-05" },
    { name: "James Carter", phone: "+96891110008", lang: "en", birthday: "1987-04-22" },
    { name: "Aisha Al Maskari", phone: "+96891110009", lang: "ar", birthday: "1996-08-11" },
  ];
  const langs = new Set((await client.searchRead<{ code: string }>("res.lang", [], ["code"])).map((l) => l.code));
  const partnerIds = new Map<string, number>();
  for (const c of customers) {
    const values: Record<string, unknown> = { name: c.name, phone: c.phone, x_birthday: c.birthday, x_whatsapp_opt_in: true };
    if (c.email) values.email = c.email;
    const code = c.lang === "ar" ? "ar_001" : "en_US";
    if (langs.has(code)) values.lang = code;
    partnerIds.set(c.name, await upsert(client, "res.partner", [["phone", "=", c.phone]], values));
  }

  const variant = (name: string) => products.get(name)?.variantIds[0];
  const hoursAgo = (h: number) => new Date(Date.now() - h * 3600_000).toISOString().slice(0, 19).replace("T", " ");

  // Open website carts: the tester and one more customer left two items three hours ago.
  const carts: [string, string[]][] = [
    ["Demo Tester", ["Heart Pendant Necklace", "Dozen Red Roses Bouquet"]],
    ["Maryam Al Lawati", ["Gold Plated Charm Bracelet", "Adjustable Heart Ring"]],
  ];
  for (const [customer, items] of carts) {
    const lines = items.map(variant).filter((v): v is number => Boolean(v)).map((v) => [0, 0, { product_id: v, product_uom_qty: 1 }]);
    if (!lines.length) continue;
    await client.create("sale.order", { partner_id: partnerIds.get(customer)!, website_id: websiteId, date_order: hoursAgo(3), order_line: lines });
  }

  // Past orders, so the assistant recognises a returning customer.
  const history: [string, string[], number][] = [
    ["Fatma Al Balushi", ["Freshwater Pearl Bracelet"], 40],
    ["Fatma Al Balushi", ["Red Rose Box (25 roses)", "Gift Card 10"], 12],
    ["Sara Thompson", ["Classic Solitaire Ring"], 20],
  ];
  for (const [customer, items, daysAgo] of history) {
    const lines = items.map(variant).filter((v): v is number => Boolean(v)).map((v) => [0, 0, { product_id: v, product_uom_qty: 1 }]);
    if (!lines.length) continue;
    const id = await client.create("sale.order", { partner_id: partnerIds.get(customer)!, order_line: lines });
    await client.call("sale.order", "action_confirm", [[id]]);
    await client.write("sale.order", [id], { date_order: hoursAgo(daysAgo * 24) }).catch(() => undefined);
  }
}

export async function seedOdoo(opts: { quick?: boolean } = {}): Promise<void> {
  const cfg = loadConfig();
  const started = Date.now();
  const client = await connect(cfg);
  const version = await client.version();
  log(`Connected to Odoo ${version.server_version} at ${cfg.ODOO_URL}, database ${cfg.ODOO_DB}`);
  if (!opts.quick) await installModules(client);
  const created = await ensureCustomFields(client);
  if (created.length) log(`Custom fields created: ${created.join(", ")}`);
  const { websiteId } = await configureCompany(client, cfg);
  if (!opts.quick) await installArabic(client);
  log("Clearing orders, carts and coupons from earlier runs ...");
  await clearDemoActivity(client);
  log("Seeding catalog, images and stock ...");
  const fromScrape = existsSync(resolve(repoRoot(), "catalog.json"));
  const products = await seedCatalog(client, cfg, fromScrape);
  log("Seeding offers ...");
  await seedOffers(client, cfg);
  log("Seeding customers, carts and past orders ...");
  await seedCustomers(client, cfg, products, websiteId);
  log(`Done in ${Math.round((Date.now() - started) / 1000)} s: ${products.size} products. Test customer phone: ${demoTestPhone(cfg)}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  seedOdoo({ quick: process.argv.includes("--quick") }).catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
