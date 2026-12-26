import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { inArray, notInArray, sql } from "drizzle-orm";
import { normalizeArabic, normalizeText, stemArabicToken, tokenize, type CatalogProduct } from "@vyro/core";
import { catalogCache, synonyms } from "@vyro/db";
import { fetchCatalog, fetchProductImage, type OdooProduct } from "@vyro/odoo";
import type { App } from "../context.js";

const CATEGORY_AR: Record<string, string> = {
  bracelets: "أساور",
  rings: "خواتم",
  necklaces: "قلائد",
  flowers: "ورد",
  "gift cards": "بطاقات هدايا",
};

const LOW_STOCK = 3;

export function mediaDir(app: App): string {
  const dir = resolve(app.cfg.dataDir, "media");
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  return dir;
}

export function productImagePath(app: App, productId: number): string {
  return resolve(mediaDir(app), "products", `${productId}.png`);
}

function toCatalogProduct(app: App, p: OdooProduct, hasImage: boolean, imageVersion: string): CatalogProduct {
  const stock = p.isService ? 999 : p.variants.reduce((s, v) => s + v.stock, 0);
  const category = p.category || "Other";
  const firstInStock = p.variants.find((v) => v.stock > 0) ?? p.variants[0];
  return {
    id: p.id,
    defaultVariantId: firstInStock?.id ?? 0,
    name: p.name,
    nameAr: p.nameAr,
    category,
    categoryAr: CATEGORY_AR[category.toLowerCase()] ?? category,
    price: p.price,
    description: p.description,
    descriptionAr: p.descriptionAr,
    material: p.material,
    color: p.color,
    sizeInfo: p.sizeInfo,
    occasions: p.occasions,
    stock,
    inStock: stock > 0,
    lowStock: stock > 0 && stock < LOW_STOCK,
    isGiftCard: /gift card/i.test(category) || p.isService,
    isFlower: /flower/i.test(category),
    aiTranslated: p.aiTranslated,
    imageUrl: hasImage ? `/media/products/${p.id}.png?v=${imageVersion}` : null,
    url: p.websiteUrl ? `${app.cfg.odooPublicUrl}${p.websiteUrl}` : null,
    variants: p.variants.map((v) => ({ ...v, stock: p.isService ? 999 : v.stock })),
    updatedAt: p.writeDate,
  };
}

function searchText(p: CatalogProduct): { en: string; ar: string } {
  const en = normalizeText([p.name, p.category, p.material, p.color, p.occasions.join(" "), p.description, p.sizeInfo].join(" "));
  const arRaw = normalizeText([p.nameAr, p.categoryAr, p.descriptionAr].join(" "));
  // Index both the surface form and the stemmed form so "الخاتم" and "خاتم" both match.
  const ar = [...new Set(arRaw.split(" ").flatMap((t) => [t, stemArabicToken(t)]))].join(" ");
  return { en, ar };
}

let memory: { products: CatalogProduct[]; at: number } | null = null;
let lastSyncAt: string | null = null;
let syncing: Promise<{ count: number; ms: number }> | null = null;

/** Pulls all published products from Odoo into catalog_cache and stores their images on disk. */
export function syncCatalog(app: App): Promise<{ count: number; ms: number }> {
  if (syncing) return syncing;
  syncing = (async () => {
    const started = Date.now();
    const products = await fetchCatalog(app.odoo);
    const dir = resolve(mediaDir(app), "products");
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });

    const existing = await app.db.select({ id: catalogCache.odooProductId, data: catalogCache.dataJson }).from(catalogCache);
    const known = new Map(existing.map((e) => [e.id, e.data as CatalogProduct]));

    for (const p of products) {
      const prev = known.get(p.id);
      const file = productImagePath(app, p.id);
      const version = p.writeDate.replace(/\D/g, "").slice(-10);
      let hasImage = existsSync(file);
      if (!hasImage || !prev || prev.updatedAt !== p.writeDate) {
        const b64 = await fetchProductImage(app.odoo, p.id).catch(() => null);
        if (b64) {
          writeFileSync(file, Buffer.from(b64, "base64"));
          hasImage = true;
        }
      }
      const data = toCatalogProduct(app, p, hasImage, version);
      const text = searchText(data);
      await app.db
        .insert(catalogCache)
        .values({ odooProductId: p.id, dataJson: data, searchEn: text.en, searchAr: text.ar, price: data.price, inStock: data.inStock, updatedAt: new Date() })
        .onConflictDoUpdate({
          target: catalogCache.odooProductId,
          set: { dataJson: data, searchEn: text.en, searchAr: text.ar, price: data.price, inStock: data.inStock, updatedAt: new Date() },
        });
    }
    const ids = products.map((p) => p.id);
    if (ids.length) await app.db.delete(catalogCache).where(notInArray(catalogCache.odooProductId, ids));
    else await app.db.delete(catalogCache);
    memory = null;
    lastSyncAt = new Date().toISOString();
    return { count: products.length, ms: Date.now() - started };
  })().finally(() => {
    syncing = null;
  });
  return syncing;
}

export function getLastSyncAt(): string | null {
  return lastSyncAt;
}

/** All cached products, kept in memory for a few seconds. The catalog is small and read on every message. */
export async function allProducts(app: App): Promise<CatalogProduct[]> {
  if (memory && Date.now() - memory.at < 15_000) return memory.products;
  const rows = await app.db.select({ data: catalogCache.dataJson, updatedAt: catalogCache.updatedAt }).from(catalogCache);
  const products = rows.map((r) => r.data as CatalogProduct).sort((a, b) => a.id - b.id);
  memory = { products, at: Date.now() };
  if (!lastSyncAt && rows.length) lastSyncAt = rows.reduce((m, r) => (r.updatedAt > m ? r.updatedAt : m), rows[0].updatedAt).toISOString();
  return products;
}

export function invalidateCatalogMemory(): void {
  memory = null;
}

export async function getProduct(app: App, id: number): Promise<CatalogProduct | null> {
  return (await allProducts(app)).find((p) => p.id === id) ?? null;
}

export async function getProducts(app: App, ids: number[]): Promise<CatalogProduct[]> {
  const all = await allProducts(app);
  return ids.map((id) => all.find((p) => p.id === id)).filter((p): p is CatalogProduct => Boolean(p));
}

/** Makes product image URLs absolute for API responses and channels. */
export function absoluteMedia(app: App, url: string | null): string | null {
  if (!url) return null;
  return url.startsWith("http") ? url : `${app.cfg.BOT_PUBLIC_URL}${url}`;
}

/* ------------------------------------------------------------------ */
/* Synonyms                                                            */
/* ------------------------------------------------------------------ */

let synonymCache: { groups: string[][]; at: number } | null = null;

export async function synonymGroups(app: App): Promise<string[][]> {
  if (synonymCache && Date.now() - synonymCache.at < 15_000) return synonymCache.groups;
  const rows = await app.db.select().from(synonyms);
  const groups = rows.map((r) => r.terms.map((t) => normalizeText(t)).filter(Boolean));
  synonymCache = { groups, at: Date.now() };
  return groups;
}

export function invalidateSynonyms(): void {
  synonymCache = null;
}

/** Expands query tokens with every term of the synonym groups they belong to. */
export function expandTokens(tokens: string[], groups: string[][], fullText = ""): string[] {
  const out = new Set<string>();
  const padded = ` ${fullText} `;
  for (const t of tokens) {
    out.add(t);
    const stem = stemArabicToken(t);
    out.add(stem);
    for (const g of groups) {
      if (g.includes(t) || g.includes(stem)) for (const term of g) for (const part of term.split(" ")) out.add(part);
    }
  }
  // Multi-word synonyms such as "gift card".
  for (const g of groups) {
    if (g.some((term) => term.includes(" ") && padded.includes(` ${term} `))) for (const term of g) for (const part of term.split(" ")) out.add(part);
  }
  return [...out].filter((t) => t.length > 1);
}

/* ------------------------------------------------------------------ */
/* Search                                                              */
/* ------------------------------------------------------------------ */

export interface SearchParams {
  query?: string;
  category?: string;
  maxPrice?: number;
  minPrice?: number;
  color?: string;
  material?: string;
  occasion?: string;
  inStockOnly?: boolean;
  limit?: number;
}

const STOPWORDS = new Set(
  "a an the i want need looking for some any do you have please show me something with and or of to in on is are it my gift present price under below over above about around budget omr best nice good one ones can would like buy get new".split(" "),
);
const STOPWORDS_AR = new Set(
  ["ابي", "ابغي", "ابغى", "اريد", "ودي", "عندكم", "عندك", "هل", "في", "من", "على", "لو", "سمحت", "ممكن", "شي", "شيء", "هديه", "هدية", "حق", "مال", "لي", "مع", "او", "و", "يا", "اللي", "ابا", "بغيت", "اشوف", "وريني", "عطني", "سعر", "حدود", "اقل", "اكثر", "ريال", "تحت", "فوق"].map((w) => normalizeArabic(w)),
);

export function queryTokens(query: string): string[] {
  return tokenize(query).filter((t) => !STOPWORDS.has(t) && !STOPWORDS_AR.has(t) && !/^\d+([.,]\d+)?$/.test(t));
}

const tsSafe = (t: string) => t.replace(/[^\p{L}\p{N}]/gu, "");

/**
 * Postgres full-text search over the cached catalog (simple config, normalised Arabic),
 * plus attribute filters. Results are ranked by relevance, then stock.
 */
export async function searchProducts(app: App, params: SearchParams): Promise<CatalogProduct[]> {
  const limit = Math.min(Math.max(params.limit ?? 6, 1), 20);
  const groups = await synonymGroups(app);
  const raw = params.query ? queryTokens(params.query) : [];
  const expanded = expandTokens(raw, groups, normalizeText(params.query ?? "")).map(tsSafe).filter(Boolean);

  const conds = [sql`true`];
  if (params.category) conds.push(sql`lower(${catalogCache.dataJson}->>'category') = ${params.category.toLowerCase()}`);
  if (params.maxPrice !== undefined) conds.push(sql`${catalogCache.price} <= ${params.maxPrice}`);
  if (params.minPrice !== undefined) conds.push(sql`${catalogCache.price} >= ${params.minPrice}`);
  if (params.inStockOnly) conds.push(sql`${catalogCache.inStock} = true`);
  if (params.color) conds.push(sql`lower(${catalogCache.dataJson}->>'color') like ${`%${params.color.toLowerCase()}%`}`);
  if (params.material) conds.push(sql`lower(${catalogCache.dataJson}->>'material') like ${`%${params.material.toLowerCase()}%`}`);
  if (params.occasion) conds.push(sql`${catalogCache.dataJson}->'occasions' ? ${params.occasion.toLowerCase()}`);

  const doc = sql`to_tsvector('simple', ${catalogCache.searchEn} || ' ' || ${catalogCache.searchAr})`;
  let rank = sql`0::real`;
  if (expanded.length) {
    const tsquery = expanded.map((t) => `${t}:*`).join(" | ");
    conds.push(sql`${doc} @@ to_tsquery('simple', ${tsquery})`);
    rank = sql`ts_rank(${doc}, to_tsquery('simple', ${tsquery}))`;
  }
  const where = sql.join(conds, sql` and `);
  const rows = await app.db
    .select({ data: catalogCache.dataJson, rank: sql<number>`${rank}` })
    .from(catalogCache)
    .where(where)
    .orderBy(sql`${rank} desc`, sql`${catalogCache.inStock} desc`, catalogCache.price)
    .limit(60);

  const products = rows.map((r) => ({ p: r.data as CatalogProduct, rank: Number(r.rank) }));
  // Name matches matter most: boost products whose name holds the customer's own words.
  if (raw.length) {
    const rawSet = new Set(raw.flatMap((t) => [t, stemArabicToken(t)]));
    for (const row of products) {
      const nameTokens = new Set([...tokenize(row.p.name), ...tokenize(row.p.nameAr).flatMap((t) => [t, stemArabicToken(t)])]);
      let hits = 0;
      for (const t of rawSet) if (nameTokens.has(t)) hits++;
      row.rank += hits * 0.5;
    }
    products.sort((a, b) => b.rank - a.rank || Number(b.p.inStock) - Number(a.p.inStock) || a.p.price - b.p.price);
  }
  // A query that matches nothing by text still returns the filtered list, so the customer always sees options.
  if (products.length === 0 && expanded.length && (params.category || params.occasion || params.maxPrice !== undefined)) {
    return searchProducts(app, { ...params, query: undefined });
  }
  return products.slice(0, limit).map((r) => r.p);
}

/** Same category and price band, in stock, cheapest difference first. */
export async function similarProducts(app: App, productId: number, limit = 3): Promise<CatalogProduct[]> {
  const all = await allProducts(app);
  const base = all.find((p) => p.id === productId);
  if (!base) return [];
  const band = (ratio: number) =>
    all.filter((p) => p.id !== base.id && p.inStock && p.category === base.category && p.price >= base.price * (1 - ratio) && p.price <= base.price * (1 + ratio));
  let pool = band(0.35);
  if (pool.length < limit) pool = band(0.7);
  if (pool.length < limit) pool = all.filter((p) => p.id !== base.id && p.inStock && p.category === base.category);
  const score = (p: CatalogProduct) =>
    Math.abs(p.price - base.price) / (base.price || 1) - (p.color === base.color ? 0.3 : 0) - (p.material.split(",")[0] === base.material.split(",")[0] ? 0.2 : 0);
  return pool.sort((a, b) => score(a) - score(b)).slice(0, limit);
}

/** Live stock of variants, read straight from Odoo. Used right before pricing and ordering. */
export async function liveVariantStock(app: App, variantIds: number[]): Promise<Map<number, number>> {
  const rows = await app.odoo.read<{ id: number; free_qty: number; is_storable?: boolean; type?: string }>("product.product", variantIds, ["free_qty", "is_storable", "type"]);
  return new Map(rows.map((r) => [r.id, r.is_storable === false || r.type === "service" ? 999 : Math.max(0, Math.floor(r.free_qty || 0))]));
}

export async function refreshProductsStock(app: App, productIds: number[]): Promise<void> {
  if (productIds.length === 0) return;
  const rows = await app.db.select().from(catalogCache).where(inArray(catalogCache.odooProductId, productIds));
  for (const row of rows) {
    const data = row.dataJson as CatalogProduct;
    const live = await liveVariantStock(app, data.variants.map((v) => v.id));
    data.variants = data.variants.map((v) => ({ ...v, stock: live.get(v.id) ?? v.stock }));
    data.stock = data.isGiftCard ? 999 : data.variants.reduce((s, v) => s + v.stock, 0);
    data.inStock = data.stock > 0;
    data.lowStock = data.stock > 0 && data.stock < LOW_STOCK;
    data.defaultVariantId = (data.variants.find((v) => v.stock > 0) ?? data.variants[0])?.id ?? data.defaultVariantId;
    await app.db.update(catalogCache).set({ dataJson: data, inStock: data.inStock }).where(sql`${catalogCache.odooProductId} = ${row.odooProductId}`);
  }
  memory = null;
}
