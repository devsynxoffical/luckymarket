import { eq } from "drizzle-orm";
import type { z } from "zod";
import { formatMoney, type CatalogProduct, type Lang } from "@vyro/core";
import { customers } from "@vyro/db";
import { createPartner, findPartnerByPhone, OdooError } from "@vyro/odoo";
import type { OutboundImage } from "../../channels/types.js";
import type { App } from "../../context.js";
import { absoluteMedia, productImagePath } from "../../services/catalog.js";
import { isPhoneKey, type ConversationRow, type CustomerRow } from "../../services/store.js";
import type { ConvState, ToolCallRecord } from "../types.js";

export interface ToolError {
  error: { code: string; message: string };
}

export const toolError = (code: string, message: string): ToolError => ({ error: { code, message } });
export const isToolError = (v: unknown): v is ToolError => Boolean(v && typeof v === "object" && "error" in (v as object));

export interface ToolDef<I = unknown, O = unknown> {
  name: string;
  description: string;
  schema: z.ZodType<I>;
  /** JSON schema sent to LLM providers. Mirrors the zod schema. */
  jsonSchema: Record<string, unknown>;
  run(session: ToolSession, input: I): Promise<O | ToolError>;
}

/** One agent turn's access to tools. Records every call and collects side effects such as images to send. */
export class ToolSession {
  readonly calls: ToolCallRecord[] = [];
  readonly images: OutboundImage[] = [];
  handedOver = false;
  private tools = new Map<string, ToolDef>();

  constructor(
    readonly app: App,
    public conversation: ConversationRow,
    public customer: CustomerRow,
    readonly state: ConvState,
    readonly lang: Lang,
    tools: ToolDef[],
  ) {
    for (const t of tools) this.tools.set(t.name, t);
  }

  get definitions(): ToolDef[] {
    return [...this.tools.values()];
  }

  money(amount: number, lang: Lang = this.lang): string {
    return formatMoney(amount, this.app.cfg.CURRENCY, lang);
  }

  /** Validates the input, runs the tool and never throws: failures come back as structured errors. */
  async run<O = unknown>(name: string, input: unknown): Promise<O | ToolError> {
    const tool = this.tools.get(name);
    const started = Date.now();
    let output: unknown;
    let ok = true;
    if (!tool) {
      output = toolError("unknown_tool", `No tool named ${name}`);
      ok = false;
    } else {
      const parsed = tool.schema.safeParse(input ?? {});
      if (!parsed.success) {
        output = toolError("invalid_input", parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; "));
        ok = false;
      } else {
        try {
          output = await tool.run(this, parsed.data);
          if (isToolError(output)) ok = false;
        } catch (err) {
          ok = false;
          const kind = err instanceof OdooError ? `odoo_${err.kind}` : "tool_failed";
          this.app.log.error({ tool: name, err: (err as Error).message }, "Tool failed");
          output = toolError(kind, err instanceof OdooError ? "The store system did not answer. Tell the customer you will check with the team." : "The tool failed. Tell the customer you will check with the team.");
        }
      }
    }
    this.calls.push({ tool: name, input, output, ok, ms: Date.now() - started });
    return output as O | ToolError;
  }

  /** Makes sure the customer exists in Odoo. Creates the partner on first need. */
  async ensurePartner(): Promise<number> {
    if (this.customer.odooPartnerId) return this.customer.odooPartnerId;
    const { app } = this;
    const key = this.customer.phoneE164;
    let partnerId: number | null = null;
    if (isPhoneKey(key)) {
      const found = await findPartnerByPhone(app.odoo, key, app.cfg.DEFAULT_PHONE_REGION);
      partnerId = found?.id ?? null;
    }
    if (!partnerId) {
      const name = this.customer.name || this.state.slots.customerName || (isPhoneKey(key) ? `WhatsApp ${key}` : "Web chat customer");
      partnerId = await createPartner(app.odoo, { name, phone: isPhoneKey(key) ? key : "", lang: this.lang, optIn: isPhoneKey(key) });
    }
    const [row] = await app.db.update(customers).set({ odooPartnerId: partnerId }).where(eq(customers.id, this.customer.id)).returning();
    this.customer = row;
    return partnerId;
  }

  queueImage(p: CatalogProduct, index?: number): void {
    if (!p.imageUrl) return;
    const name = this.lang === "ar" && p.nameAr ? p.nameAr : p.name;
    const prefix = index !== undefined ? `${index}. ` : "";
    this.images.push({
      type: "image",
      filePath: productImagePath(this.app, p.id),
      url: absoluteMedia(this.app, p.imageUrl)!,
      caption: `${prefix}${name}\n${this.money(p.price)}${p.url ? `\n${p.url}` : ""}`,
      product: { id: p.id, name: p.name, nameAr: p.nameAr, price: p.price, imageUrl: p.imageUrl, url: p.url },
    });
  }
}

export interface ProductBrief {
  id: number;
  name: string;
  name_ar: string;
  category: string;
  price: number;
  price_text: string;
  in_stock: boolean;
  stock_note: string | null;
  color: string;
  material: string;
  short_info: string;
  has_image: boolean;
  url: string | null;
}

export function firstSentence(text: string): string {
  const s = text.split(/(?<=[.!؟?])\s/)[0] ?? text;
  return s.trim();
}

export function productBrief(session: ToolSession, p: CatalogProduct): ProductBrief {
  return {
    id: p.id,
    name: p.name,
    name_ar: p.nameAr,
    category: p.category,
    price: p.price,
    price_text: session.money(p.price),
    in_stock: p.inStock,
    stock_note: !p.inStock ? "out of stock" : p.lowStock ? `only ${p.stock} left` : null,
    color: p.color,
    material: p.material,
    short_info: firstSentence(session.lang === "ar" && p.descriptionAr ? p.descriptionAr : p.description),
    has_image: Boolean(p.imageUrl),
    url: p.url,
  };
}
