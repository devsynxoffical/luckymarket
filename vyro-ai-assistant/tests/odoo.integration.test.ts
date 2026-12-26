/**
 * Integration tests against a real Odoo 18 with the demo data (`pnpm odoo:seed`).
 * They are skipped when Odoo cannot be reached, so `pnpm test` also works on a machine without Odoo.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadConfig } from "@vyro/core";
import { couponExists, createCoupon, discardDraftOrder, fetchCatalog, fetchPrograms, finalizeOrder, findPartnerByPhone, findWebsiteCarts, getOdoo, quoteCart, type OdooClient, type OdooProduct } from "@vyro/odoo";

const cfg = loadConfig();
let odoo: OdooClient;
let reachable = false;
let catalog: OdooProduct[] = [];
const cleanup: number[] = [];

beforeAll(async () => {
  odoo = getOdoo(cfg);
  try {
    await odoo.authenticate();
    catalog = await fetchCatalog(odoo);
    reachable = catalog.length > 0;
  } catch {
    reachable = false;
  }
  if (!reachable) console.warn("Odoo is not reachable or has no products: integration tests are skipped.");
});

afterAll(async () => {
  if (!reachable || !cleanup.length) return;
  await odoo.call("sale.order", "action_cancel", [cleanup]).catch(() => undefined);
  await odoo.unlink("sale.order", cleanup).catch(() => undefined);
});

const byName = (name: string) => {
  const p = catalog.find((x) => x.name === name);
  if (!p) throw new Error(`Demo product missing: ${name}. Run pnpm odoo:seed.`);
  return p;
};

describe("Odoo integration", () => {
  it("reads the catalog with prices, stock and both languages", (ctx) => {
    if (!reachable) return ctx.skip();
    expect(catalog.length).toBeGreaterThanOrEqual(40);
    const bracelet = byName("Turquoise Stone Bracelet");
    expect(bracelet.price).toBe(11);
    const stock = (p: OdooProduct) => p.variants.reduce((sum, v) => sum + v.stock, 0);
    expect(stock(bracelet)).toBeGreaterThan(0);
    expect(bracelet.nameAr).toMatch(/[\u0600-\u06FF]/);
    expect(stock(byName("Crystal Tennis Bracelet"))).toBe(0);
    expect(byName("Classic Solitaire Ring").variants.length).toBe(3);
  });

  it("finds the test customer by phone in any spelling", async (ctx) => {
    if (!reachable) return ctx.skip();
    const a = await findPartnerByPhone(odoo, "+96890000001");
    expect(a?.name).toBe("Demo Tester");
    expect(a?.optIn).toBe(true);
    expect(await findPartnerByPhone(odoo, "+96899999990")).toBeNull();
  });

  it("lists the loyalty programs: bundle, free delivery, birthday coupons", async (ctx) => {
    if (!reachable) return ctx.skip();
    const names = (await fetchPrograms(odoo)).map((p) => p.name);
    expect(names).toContain("Bracelet + Ring 15% off");
    expect(names).toContain("Birthday 10%");
    expect(names.some((n) => /free delivery/i.test(n))).toBe(true);
  });

  it("lets Odoo price a cart: the bundle discount comes from Odoo, not from the assistant", async (ctx) => {
    if (!reachable) return ctx.skip();
    const partner = await findPartnerByPhone(odoo, "+96890000001");
    const bracelet = byName("Turquoise Stone Bracelet");
    const ring = byName("Infinity Crystal Ring");
    const quote = await quoteCart(odoo, {
      partnerId: partner!.id,
      items: [
        { variantId: bracelet.variants[0].id, qty: 1 },
        { variantId: ring.variants[0].id, qty: 1 },
      ],
      delivery: { fee: 1.5, label: "Delivery to Qurum" },
    });
    cleanup.push(quote.orderId);
    expect(quote.subtotal).toBeCloseTo(21.5, 3);
    expect(quote.discounts.length).toBe(1);
    expect(quote.discountTotal).toBeGreaterThan(1.5);
    expect(quote.discountTotal).toBeLessThan(1.6);
    expect(quote.deliveryFee).toBeCloseTo(1.5, 3);
    expect(quote.freeDelivery).toBe(false);
    expect(quote.total).toBeCloseTo(quote.subtotal - quote.discountTotal + quote.deliveryFee, 3);

    // Without the ring there is no bundle discount.
    const single = await quoteCart(odoo, { partnerId: partner!.id, items: [{ variantId: bracelet.variants[0].id, qty: 1 }], existingOrderId: quote.orderId });
    expect(single.orderId).toBe(quote.orderId);
    expect(single.discountTotal).toBe(0);
    expect(single.total).toBeCloseTo(11, 3);
  });

  it("gives free delivery from the threshold", async (ctx) => {
    if (!reachable) return ctx.skip();
    const partner = await findPartnerByPhone(odoo, "+96890000001");
    const box = byName("Luxury Rose Box with Chocolate");
    const quote = await quoteCart(odoo, { partnerId: partner!.id, items: [{ variantId: box.variants[0].id, qty: 1 }], delivery: { fee: 1.5, label: "Delivery to Qurum" } });
    cleanup.push(quote.orderId);
    expect(quote.freeDelivery).toBe(true);
    expect(quote.total).toBeCloseTo(35, 3);
  });

  it("creates a birthday coupon that Odoo accepts, and refuses unknown codes", async (ctx) => {
    if (!reachable) return ctx.skip();
    expect(await couponExists(odoo, "SUMMER50")).toBe(false);
    const partner = await findPartnerByPhone(odoo, "+96890000001");
    const coupon = await createCoupon(odoo, { programName: "Birthday 10%", partnerId: partner!.id, validDays: 14, prefix: "TEST" });
    expect(coupon.code).toMatch(/^TEST-/);
    expect(await couponExists(odoo, coupon.code)).toBe(true);
    const necklace = byName("Heart Pendant Necklace");
    const quote = await quoteCart(odoo, { partnerId: partner!.id, items: [{ variantId: necklace.variants[0].id, qty: 1 }], couponCode: coupon.code });
    cleanup.push(quote.orderId);
    expect(quote.couponError).toBeUndefined();
    expect(quote.discountTotal).toBeCloseTo(1.45, 2);
    const bad = await quoteCart(odoo, { partnerId: partner!.id, items: [{ variantId: necklace.variants[0].id, qty: 1 }], couponCode: "NOPE-0000", existingOrderId: quote.orderId });
    expect(bad.couponError).toBeTruthy();
  });

  it("sends a quotation and returns a portal payment link", async (ctx) => {
    if (!reachable) return ctx.skip();
    const partner = await findPartnerByPhone(odoo, "+96890000001");
    const roses = byName("Dozen Red Roses Bouquet");
    const quote = await quoteCart(odoo, { partnerId: partner!.id, items: [{ variantId: roses.variants[0].id, qty: 1 }] });
    cleanup.push(quote.orderId);
    const done = await finalizeOrder(odoo, quote.orderId, { mode: "quotation", publicUrl: cfg.odooPublicUrl });
    expect(done.name).toMatch(/^S\d+/);
    expect(done.state).toBe("sent");
    expect(done.paymentUrl).toContain("/my/orders/");
    expect(done.paymentUrl).toContain("access_token=");
    expect(done.total).toBeCloseTo(12, 3);
  });

  it("removes a draft order and finds open website carts", async (ctx) => {
    if (!reachable) return ctx.skip();
    const partner = await findPartnerByPhone(odoo, "+96890000001");
    const quote = await quoteCart(odoo, { partnerId: partner!.id, items: [{ variantId: byName("Evil Eye Necklace").variants[0].id, qty: 1 }] });
    await discardDraftOrder(odoo, quote.orderId);
    expect(await odoo.searchRead("sale.order", [["id", "=", quote.orderId]], ["id"])).toEqual([]);
    const carts = await findWebsiteCarts(odoo, { publicUrl: cfg.odooPublicUrl });
    for (const cart of carts) expect(cart.cartUrl).toContain("/shop/cart?access_token=");
  });
});
