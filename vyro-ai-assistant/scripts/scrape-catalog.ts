/**
 * Reads a client website into catalog.json (spec section 6.1).
 *
 *   pnpm catalog:scrape https://www.example-store.com
 *   CLIENT_WEBSITE=https://www.example-store.com pnpm catalog:scrape
 *
 * It follows the sitemap, keeps pages that carry schema.org Product data (JSON-LD), and collects up to 150 products:
 * name, price, category, description, image URL, product URL and variants. It respects robots.txt and waits one
 * second between requests. Review catalog.json by hand, then run `pnpm odoo:seed` to import it.
 */
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { repoRoot } from "@vyro/core";

const MAX_PRODUCTS = 150;
const MAX_PAGES = 600;
const DELAY_MS = 1000;
const AGENT = "CatalogImportBot/1.0";

interface ScrapedProduct {
  name: string;
  nameAr: string;
  category: string;
  price: number;
  currency: string | null;
  description: string;
  descriptionAr: string;
  material: string;
  color: string;
  sizeInfo: string;
  occasions: string[];
  stock: number;
  variants?: { attribute: string; values: string[] };
  imageUrl?: string;
  url: string;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const log = (msg: string) => console.log(`[scrape] ${msg}`);
let lastRequest = 0;

async function get(url: string): Promise<string | null> {
  const wait = lastRequest + DELAY_MS - Date.now();
  if (wait > 0) await sleep(wait);
  lastRequest = Date.now();
  try {
    const res = await fetch(url, { headers: { "user-agent": AGENT, accept: "text/html,application/xml;q=0.9,*/*;q=0.8" }, redirect: "follow", signal: AbortSignal.timeout(20_000) });
    if (!res.ok) return null;
    return await res.text();
  } catch {
    return null;
  }
}

/** Reads the Disallow rules that apply to every robot. An empty Disallow allows everything. */
export function parseRobots(text: string): { disallow: string[]; sitemaps: string[] } {
  const disallow: string[] = [];
  const sitemaps: string[] = [];
  let applies = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    const m = line.match(/^([A-Za-z-]+)\s*:\s*(.*)$/);
    if (!m) continue;
    const key = m[1].toLowerCase();
    const value = m[2].trim();
    if (key === "user-agent") applies = value === "*";
    else if (key === "disallow" && applies && value) disallow.push(value);
    else if (key === "sitemap" && value) sitemaps.push(value);
  }
  return { disallow, sitemaps };
}

export function allowed(path: string, disallow: string[]): boolean {
  return !disallow.some((rule) => {
    const pattern = rule.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$");
    return new RegExp(`^${pattern}`).test(path);
  });
}

const decode = (s: string) =>
  s
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const hasArabic = (s: string) => /[\u0600-\u06FF]/.test(s);

function guessCategory(text: string, fallback: string): string {
  const t = text.toLowerCase();
  if (/bracelet|bangle|سوار|اساور|أساور|بنجل/.test(t)) return "Bracelets";
  if (/\bring\b|rings|خاتم|خواتم/.test(t)) return "Rings";
  if (/necklace|pendant|chain|قلادة|سلسال|عقد/.test(t)) return "Necklaces";
  if (/flower|bouquet|rose|orchid|ورد|باقة|بوكيه/.test(t)) return "Flowers";
  if (/gift card|voucher|بطاقة هدية/.test(t)) return "Gift Cards";
  return fallback;
}

type Json = Record<string, unknown>;

function findProducts(node: unknown, out: Json[] = []): Json[] {
  if (Array.isArray(node)) node.forEach((n) => findProducts(n, out));
  else if (node && typeof node === "object") {
    const o = node as Json;
    const type = o["@type"];
    if (type === "Product" || (Array.isArray(type) && type.includes("Product"))) out.push(o);
    if (o["@graph"]) findProducts(o["@graph"], out);
  }
  return out;
}

/** Turns the schema.org Product data of one page into a catalog entry. Returns null when the page has none. */
export function extractProduct(html: string, url: string): ScrapedProduct | null {
  const blocks = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
  const products: Json[] = [];
  for (const block of blocks) {
    try {
      findProducts(JSON.parse(block.trim()), products);
    } catch {
      // Broken JSON-LD on the page: skip the block.
    }
  }
  const p = products[0];
  if (!p || typeof p.name !== "string") return null;

  const offersRaw = p.offers;
  const offers = (Array.isArray(offersRaw) ? offersRaw : offersRaw ? [offersRaw] : []) as Json[];
  const flat = offers.flatMap((o) => (Array.isArray(o.offers) ? (o.offers as Json[]) : [o]));
  const prices = flat.map((o) => Number(o.price ?? o.lowPrice)).filter((n) => Number.isFinite(n) && n > 0);
  if (!prices.length) return null;
  const inStock = flat.some((o) => !o.availability || /InStock|PreOrder|LimitedAvailability/i.test(String(o.availability)));

  const name = decode(p.name);
  const description = decode(typeof p.description === "string" ? p.description : "").slice(0, 600);
  const image = Array.isArray(p.image) ? p.image[0] : p.image;
  const imageUrl = typeof image === "string" ? image : image && typeof image === "object" ? String((image as Json).url ?? "") : "";
  const category = typeof p.category === "string" ? decode(p.category).split(/[>/]/).pop()!.trim() : "";
  const sizes = [...new Set(flat.map((o) => String(o.size ?? (o.itemOffered as Json | undefined)?.size ?? "")).filter(Boolean))];

  return {
    name: hasArabic(name) ? "" : name,
    nameAr: hasArabic(name) ? name : "",
    category: guessCategory(`${category} ${name} ${url}`, category || "Gifts"),
    price: Math.min(...prices),
    currency: (flat[0]?.priceCurrency as string | undefined) ?? null,
    description: hasArabic(description) ? "" : description,
    descriptionAr: hasArabic(description) ? description : "",
    material: typeof p.material === "string" ? decode(p.material) : "",
    color: typeof p.color === "string" ? decode(p.color) : "",
    sizeInfo: sizes.length ? `Sizes: ${sizes.join(", ")}` : "",
    occasions: [],
    stock: inStock ? 10 : 0,
    variants: sizes.length > 1 ? { attribute: "Size", values: sizes.slice(0, 8) } : undefined,
    imageUrl: imageUrl ? new URL(imageUrl, url).toString() : undefined,
    url,
  };
}

async function sitemapUrls(start: string[], origin: string, disallow: string[]): Promise<string[]> {
  const queue = [...start];
  const seen = new Set<string>();
  const pages: string[] = [];
  while (queue.length && seen.size < 30 && pages.length < 5000) {
    const sm = queue.shift()!;
    if (seen.has(sm)) continue;
    seen.add(sm);
    const xml = await get(sm);
    if (!xml) continue;
    const locs = [...xml.matchAll(/<loc>\s*(?:<!\[CDATA\[)?([^<\]]+?)(?:\]\]>)?\s*<\/loc>/g)].map((m) => m[1].trim());
    for (const loc of locs) {
      if (/\.xml(\.gz)?(\?|$)/.test(loc)) queue.push(loc);
      else if (loc.startsWith(origin) && allowed(new URL(loc).pathname, disallow)) pages.push(loc);
    }
  }
  return [...new Set(pages)];
}

async function main(): Promise<void> {
  const site = process.argv[2] ?? process.env.CLIENT_WEBSITE;
  if (!site) {
    console.error("Give the store address: pnpm catalog:scrape https://www.example-store.com");
    process.exit(1);
  }
  const origin = new URL(site).origin;
  log(`Reading ${origin}`);
  const robots = parseRobots((await get(`${origin}/robots.txt`)) ?? "");
  if (!allowed("/", robots.disallow)) {
    console.error("robots.txt does not allow reading this site. Ask the client for a product export instead.");
    process.exit(1);
  }
  const all = await sitemapUrls(robots.sitemaps.length ? robots.sitemaps : [`${origin}/sitemap.xml`], origin, robots.disallow);
  if (!all.length) {
    console.error("No sitemap pages found. Ask the client for a product export (CSV or Excel) instead.");
    process.exit(1);
  }
  // Product pages first: most shops use /product/, /products/, /shop/ or /p/ in the address.
  const likely = all.filter((u) => /\/(product|products|shop|item|p)\//i.test(u));
  const pages = (likely.length ? likely : all).slice(0, MAX_PAGES);
  log(`${all.length} pages in the sitemap, reading ${pages.length} at 1 request per second`);

  const products: ScrapedProduct[] = [];
  const names = new Set<string>();
  for (const [i, url] of pages.entries()) {
    if (products.length >= MAX_PRODUCTS) break;
    const html = await get(url);
    const product = html ? extractProduct(html, url) : null;
    const key = product ? product.name || product.nameAr : "";
    if (product && key && !names.has(key)) {
      names.add(key);
      products.push(product);
    }
    if ((i + 1) % 20 === 0) log(`${i + 1} pages read, ${products.length} products so far`);
  }

  const file = resolve(repoRoot(), "catalog.json");
  writeFileSync(file, `${JSON.stringify(products, null, 2)}\n`);
  const missingAr = products.filter((p) => !p.nameAr).length;
  log(`Wrote ${products.length} products to ${file}`);
  log(`Review the file before importing. ${missingAr} products have no Arabic name: seed-odoo fills those with an AI translation when an AI key is set and marks them for staff review.`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
