import { z } from "zod";
import { getProduct, getProducts, searchProducts, similarProducts } from "../../services/catalog.js";
import { listOffers } from "../../services/offers.js";
import { recordEvent } from "../../services/store.js";
import { productBrief, toolError, type ToolDef } from "./session.js";

const int = z.coerce.number().int().positive();

export const searchProductsTool: ToolDef = {
  name: "search_products",
  description:
    "Search the store catalog. Use the customer's own words as the query. Filters are optional. Returns products with id, names in English and Arabic, price, stock and short info. Only recommend products that this tool returned.",
  schema: z.object({
    query: z.string().max(200).optional().default(""),
    category: z.string().optional(),
    max_price: z.coerce.number().positive().optional(),
    min_price: z.coerce.number().nonnegative().optional(),
    color: z.string().optional(),
    material: z.string().optional(),
    occasion: z.string().optional(),
    in_stock_only: z.boolean().optional().default(true),
    limit: z.coerce.number().int().min(1).max(10).optional().default(6),
  }),
  jsonSchema: {
    type: "object",
    properties: {
      query: { type: "string", description: "Free text, English or Arabic" },
      category: { type: "string", description: "Bracelets, Rings, Necklaces, Flowers or Gift Cards" },
      max_price: { type: "number" },
      min_price: { type: "number" },
      color: { type: "string" },
      material: { type: "string" },
      occasion: { type: "string", description: "birthday, anniversary, apology, newborn, eid, wedding, graduation, mother" },
      in_stock_only: { type: "boolean" },
      limit: { type: "integer" },
    },
  },
  async run(session, input: any) {
    const products = await searchProducts(session.app, {
      query: input.query,
      category: input.category,
      maxPrice: input.max_price,
      minPrice: input.min_price,
      color: input.color,
      material: input.material,
      occasion: input.occasion,
      inStockOnly: input.in_stock_only,
      limit: input.limit,
    });
    await recordEvent(session.app, session.conversation.id, "product_asked", { query: input.query, category: input.category ?? null, productIds: products.map((p) => p.id) });
    return { count: products.length, products: products.map((p) => productBrief(session, p)) };
  },
};

export const getProductTool: ToolDef = {
  name: "get_product",
  description: "Full detail of one product: variants and sizes, material, colour, stock per variant, description in both languages.",
  schema: z.object({ product_id: int }),
  jsonSchema: { type: "object", properties: { product_id: { type: "integer" } }, required: ["product_id"] },
  async run(session, input: any) {
    const p = await getProduct(session.app, input.product_id);
    if (!p) return toolError("not_found", "No product with this id");
    session.state.focus = p.id;
    if (!p.inStock) await recordEvent(session.app, session.conversation.id, "out_of_stock_asked", { productId: p.id });
    return {
      ...productBrief(session, p),
      description: p.description,
      description_ar: p.descriptionAr,
      size_info: p.sizeInfo,
      occasions: p.occasions,
      total_stock: p.stock,
      variants: p.variants.map((v) => ({ variant_id: v.id, attributes: v.attributes, price: v.price, stock: v.stock })),
    };
  },
};

export const getSimilarProductsTool: ToolDef = {
  name: "get_similar_products",
  description: "In-stock products of the same category and price band. Use it when a product is out of stock.",
  schema: z.object({ product_id: int, limit: z.coerce.number().int().min(1).max(5).optional().default(3) }),
  jsonSchema: { type: "object", properties: { product_id: { type: "integer" }, limit: { type: "integer" } }, required: ["product_id"] },
  async run(session, input: any) {
    const products = await similarProducts(session.app, input.product_id, input.limit);
    return { count: products.length, products: products.map((p) => productBrief(session, p)) };
  },
};

export const getActiveOffersTool: ToolDef = {
  name: "get_active_offers",
  description: "Active offers: Odoo promotions plus offers staff typed in the instructions panel. Never promise a discount that is not in this list.",
  schema: z.object({ product_ids: z.array(int).optional() }),
  jsonSchema: { type: "object", properties: { product_ids: { type: "array", items: { type: "integer" } } } },
  async run(session) {
    const offers = await listOffers(session.app, session.customer.phoneE164);
    return { offers: offers.filter((o) => o.programType !== "gift_card").map((o) => ({ id: o.id, source: o.source, name: o.name, description: o.description, needs_code: o.programType === "coupons" })) };
  },
};

export const sendProductImagesTool: ToolDef = {
  name: "send_product_images",
  description: "Sends up to 4 product photos with a caption (name, price, link) after your text reply.",
  schema: z.object({ product_ids: z.array(int).min(1).max(4) }),
  jsonSchema: { type: "object", properties: { product_ids: { type: "array", items: { type: "integer" }, maxItems: 4 } }, required: ["product_ids"] },
  async run(session, input: any) {
    const products = await getProducts(session.app, input.product_ids);
    products.forEach((p, i) => session.queueImage(p, products.length > 1 ? i + 1 : undefined));
    session.state.lastShown = products.map((p) => p.id);
    if (products.length === 1) session.state.focus = products[0].id;
    await recordEvent(session.app, session.conversation.id, "product_recommended", { productIds: products.map((p) => p.id) });
    return { sent: products.filter((p) => p.imageUrl).length };
  },
};
