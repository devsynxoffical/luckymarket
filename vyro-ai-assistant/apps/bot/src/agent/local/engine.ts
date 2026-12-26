/**
 * The built-in local engine: a deterministic dialog manager that needs no API key.
 * It understands the customer with lexicons (nlu.ts), decides with the policy below,
 * gets every fact from the same tools the LLM providers use, and answers from the phrasebook (nlg.ts).
 * It never invents a price, a discount or a stock level: those always come from a tool result.
 */
import type { CatalogProduct, Lang } from "@vyro/core";
import { allProducts, getProducts, synonymGroups } from "../../services/catalog.js";
import { listZones } from "../../services/delivery.js";
import { retrieveKnowledge, type KnowledgeHit } from "../../services/knowledge.js";
import { bundleHint, freeDeliveryThreshold } from "../../services/offers.js";
import { getDeliverySettings, getStoreFacts, getStoreName } from "../../services/settings.js";
import { isPhoneKey } from "../../services/store.js";
import { couponExists } from "@vyro/odoo";
import { ALL_TOOLS, isToolError, ToolSession, type ProductBrief, type ToolError } from "../tools/index.js";
import type { AgentProvider, AgentResult, AgentTurn, ConvState } from "../types.js";
import { attrText, dayLabel, listJoin, occasionLabel, orderStatusLabel, phrase, recipientLabel, type PhraseKey } from "./nlg.js";
import { analyse, looseMention, MALE_RECIPIENTS, type Nlu, type NluContext } from "./nlu.js";

type Vars = Record<string, string | number | boolean | null | undefined>;

interface DeliveryOut {
  status: "supported" | "restricted" | "unknown_area";
  area: string;
  area_ar: string;
  fee: number;
  fee_text: string;
  earliest_date: string;
  same_day_possible: boolean;
  same_day_cutoff: string | null;
  requested_date_ok: boolean;
  eta: string;
  eta_ar: string;
  blocked_product_ids: number[];
  supported_areas: { en: string; ar: string }[];
  today: string;
}

interface QuoteOut {
  lines: { name: string; quantity: number; total: number; total_text: string; kind: string }[];
  subtotal: number;
  discounts: { name: string; amount: number; amount_text: string }[];
  delivery_fee: number;
  delivery_fee_text: string;
  free_delivery: boolean;
  total_text: string;
  coupon_error: string | null;
}

const REAL_GOLD = /real gold|solid gold|pure gold|genuine gold|is it gold|ذهب حقيقي|ذهب اصلي|ذهب خالص|هل هو ذهب|هل هي ذهب/;
const CATEGORY_AR: Record<string, string> = { Bracelets: "الأساور", Rings: "الخواتم", Necklaces: "القلائد", Flowers: "الورد", "Gift Cards": "بطاقات الهدايا" };

class Dialog {
  readonly out: string[] = [];
  intent = "other";
  private n!: Nlu;
  private products: CatalogProduct[] = [];
  private knowledge: KnowledgeHit | null | undefined;
  private first = false;
  private readonly seed: number;

  constructor(
    private readonly turn: AgentTurn,
    readonly s: ToolSession,
  ) {
    this.seed = turn.history.length + turn.conversation.id.charCodeAt(0);
  }

  get sentiment(): AgentResult["sentiment"] {
    return this.n?.sentiment ?? "neutral";
  }
  private get st(): ConvState {
    return this.turn.state;
  }
  private get lang(): Lang {
    return this.turn.lang;
  }
  private get app() {
    return this.turn.app;
  }

  private say(key: PhraseKey, vars: Vars = {}): void {
    this.out.push(phrase(this.lang, key, vars, this.seed));
  }

  private name(p: { name: string; nameAr: string }): string {
    return this.lang === "ar" && p.nameAr ? p.nameAr : p.name;
  }

  private briefName(b: ProductBrief): string {
    return this.lang === "ar" && b.name_ar ? b.name_ar : b.name;
  }

  private categoryLabel(category: string): string {
    return this.lang === "ar" ? CATEGORY_AR[category] ?? category : category.toLowerCase();
  }

  /** Odoo returns order and cart lines with English product names. In an Arabic reply they are shown in Arabic. */
  private localName(text: string): string {
    if (this.lang !== "ar") return text;
    let out = text;
    for (const p of [...this.products].sort((a, b) => b.name.length - a.name.length)) {
      if (p.nameAr && out.includes(p.name)) out = out.split(p.name).join(p.nameAr);
    }
    return out;
  }

  private byId(id: number | null | undefined): CatalogProduct | null {
    return id ? this.products.find((p) => p.id === id) ?? null : null;
  }

  /* ---------------------------------------------------------------- */
  /* Entry                                                             */
  /* ---------------------------------------------------------------- */

  async handle(): Promise<void> {
    const { turn, st } = this;
    const [products, zones, groups] = await Promise.all([allProducts(this.app), listZones(this.app), synonymGroups(this.app)]);
    this.products = products;
    const ctx: NluContext = { products, zones, synonymGroups: groups, timezone: this.app.cfg.TIMEZONE, region: this.app.cfg.DEFAULT_PHONE_REGION };
    const isLocation = /^\[location\]/.test(turn.input.text);
    const text = [turn.input.text.replace(/^\[location\]\s*/, ""), turn.input.imageDescription].filter(Boolean).join(" ").trim();
    this.n = analyse(text, ctx);
    const n = this.n;
    st.lang = this.lang;
    this.first = !st.greeted;
    if (st.resumed && !(n.is.greeting && n.wordCount <= 6)) st.resumed = false;

    // A reply to one of our product photos points at that product.
    if (turn.input.quotedText && !n.productMentions.length) {
      const quoted = analyse(turn.input.quotedText, ctx).productMentions[0];
      if (quoted) st.focus = quoted.id;
    }
    if (isLocation && !n.zone) return this.simple("location", "locationThanks");

    if (!n.text) {
      if (turn.input.hasAudio) return this.simple("voice_note", "audioFailed");
      if (turn.input.hasImage) return this.simple("image", "imageNoText");
      return this.simple("empty", "fallback");
    }
    if (n.is.injection) return this.simple("prompt_injection", "injection");
    // A photo the assistant cannot see, with words that do not say what it shows ("something like this?").
    if (turn.input.hasImage && !turn.input.imageDescription && !n.category && !n.productMentions.length && !n.color && !n.material && !n.orderRef && !this.handoverCategory() && !st.pending) {
      if (this.first) st.greeted = true;
      return this.simple("image", "imageNoText");
    }

    const category = this.handoverCategory();
    if (category) return this.handover(category);

    if (n.is.areYouBot) {
      this.intent = "bot_identity";
      this.say("botIdentity", { store: await getStoreName(this.app) });
      return;
    }
    if (n.orderRef || n.is.orderStatus) return this.orderStatus();

    if (st.pending) {
      const consumed = await this.handlePending();
      if (consumed) return;
    }
    const resume = await this.general();
    if (resume && st.stage === "ordering" && !this.s.handedOver) await this.advanceOrder();
  }

  private simple(intent: string, key: PhraseKey, vars: Vars = {}): void {
    this.intent = intent;
    this.say(key, vars);
  }

  /* ---------------------------------------------------------------- */
  /* Handover                                                          */
  /* ---------------------------------------------------------------- */

  private handoverCategory(): string | null {
    const n = this.n;
    if (n.is.damaged) return "damaged_or_wrong_order";
    if (n.is.refund) return "refund";
    if (n.is.paymentProblem) return "payment_problem";
    if (n.is.complaint) return "complaint";
    if (n.is.custom) return "custom_design";
    if (n.is.bulk || (n.quantity ?? 0) >= 10) return "bulk_order";
    if (n.is.human) return "asked_for_human";
    return null;
  }

  private async handover(category: string, reason?: string): Promise<void> {
    const { st, n } = this;
    const cart = st.cart.map((l) => `${l.qty} x ${this.byId(l.productId)?.name ?? l.productId}`).join(", ");
    const summary = [
      `Customer wrote: "${n.text.slice(0, 280)}"`,
      cart ? `Items in the order so far: ${cart}.` : null,
      st.lastOrder ? `Last order from this chat: ${st.lastOrder.name}.` : null,
      `Language: ${this.lang === "ar" ? "Arabic" : "English"}.`,
    ]
      .filter(Boolean)
      .join(" ");
    await this.s.run("handover_to_human", { reason: reason ?? category.replace(/_/g, " "), category, summary });
    this.intent = `handover_${category}`;
    const key: PhraseKey =
      category === "asked_for_human"
        ? "handoverHuman"
        : category === "custom_design" || category === "bulk_order"
          ? "handoverSpecial"
          : category === "could_not_help"
            ? "handoverStuck"
            : category === "technical"
              ? "handoverTech"
              : "handoverComplaint";
    this.out.length = 0;
    this.say(key);
  }

  /** A tool failed in a way the customer cannot fix: pass to staff instead of showing an error. */
  private async techFailure(err: ToolError): Promise<void> {
    await this.handover("technical", `Tool error: ${err.error.code}`);
  }

  /* ---------------------------------------------------------------- */
  /* Order status                                                      */
  /* ---------------------------------------------------------------- */

  private async orderStatus(): Promise<void> {
    this.intent = "order_status";
    const res = await this.s.run<{ found: boolean; orders: { order_number: string; status: string; paid: boolean; total_text: string; items: string[] }[] }>("get_order_status", {
      order_ref: this.n.orderRef,
    });
    if (isToolError(res)) return this.techFailure(res);
    if (!res.found) {
      this.say("orderNone");
      return;
    }
    for (const o of res.orders.slice(0, 2)) {
      this.say("orderLine", { order: o.order_number, items: o.items.slice(0, 3).map((i) => this.localName(i)).join(this.lang === "ar" ? "، " : ", "), status: orderStatusLabel(o.status, this.lang), total: o.total_text });
      if (!o.paid && this.st.lastOrder?.name === o.order_number) this.say("orderPayHint", { url: this.st.lastOrder.paymentUrl });
    }
  }

  /* ---------------------------------------------------------------- */
  /* Pending question                                                  */
  /* ---------------------------------------------------------------- */

  /** True when the message clearly is about something else than the question the assistant asked. */
  private otherIntent(): boolean {
    const n = this.n;
    return Boolean(
      n.question || n.is.offers || n.is.haggle || n.is.search || n.is.buy || n.category || n.productMentions.length || n.ordinal || n.is.hours || n.is.returnPolicy || n.is.paymentMethods || n.is.location || n.couponCode || n.is.cheaper || n.is.more || n.is.think || n.is.cartShow || n.is.remove,
    );
  }

  /** Questions that may interrupt a free-text answer (a card message or a recipient name). */
  private interrupts(): boolean {
    const n = this.n;
    return Boolean(n.question || n.is.offers || n.is.haggle || n.is.hours || n.is.returnPolicy || n.is.paymentMethods || n.is.location || n.couponCode || n.is.cartShow || n.is.remove || n.is.delivery || /[?؟]\s*$/.test(n.text));
  }

  /**
   * The customer changes the area or the day while being asked for free text ("ok Qurum then, tomorrow").
   * The new value is stored and confirmed in one line, then the order continues: delivery is checked again
   * and the open question is asked once more.
   */
  private async correctsDelivery(): Promise<boolean> {
    const { st, n } = this;
    if (!(n.zone || n.date) || n.wordCount > 6 || n.phone) return false;
    if (n.zone) st.slots.area = n.zone.nameEn;
    if (n.date) st.slots.date = n.date;
    this.intent = "order_change";
    const area = n.zone ? (this.lang === "ar" ? n.zone.nameAr || n.zone.nameEn : n.zone.nameEn) : null;
    if (this.lang === "ar") this.out.push(area ? `تمام، غيّرت التوصيل إلى ${area}.` : "تمام، غيّرت موعد التوصيل.");
    else this.out.push(area ? `Noted, delivery changed to ${area}.` : "Noted, I changed the delivery day.");
    st.pending = null;
    await this.advanceOrder();
    return true;
  }

  private async handlePending(): Promise<boolean> {
    const { st, n } = this;
    const pending = st.pending;
    switch (pending) {
      case "confirm": {
        const changes = Boolean(n.zone || n.date || n.couponCode || n.is.remove || n.productMentions.length || n.ordinal || n.category);
        if (n.is.yes && !n.is.no && !changes) {
          await this.createOrder();
          return true;
        }
        if (changes || this.otherIntent() || n.is.delivery) {
          st.pending = null;
          return false;
        }
        const named = n.name ?? (!st.slots.customerName && !n.is.yes && !n.is.no && !n.is.me && n.wordCount <= 3 && /^[\p{L}\s'.-]+$/u.test(n.text) ? n.text : null);
        if (named && !n.is.think && !n.is.noThanks && !n.is.thanks && !n.is.greeting) {
          st.slots.customerName = named.trim().slice(0, 80);
          await this.s.run("update_customer", { name: st.slots.customerName });
          this.intent = "order_customer_name";
          st.pending = null;
          await this.advanceOrder();
          return true;
        }
        if (n.is.no || n.is.noThanks) {
          st.pending = null;
          this.simple("order_change", "changeWhat");
          return true;
        }
        st.pending = null;
        return false;
      }
      case "area": {
        const inCart = (id: number) => st.cart.some((l) => l.productId === id);
        const asksAboutOther = /[?؟]\s*$/.test(n.text) && (n.productMentions.some((p) => !inCart(p.id)) || Boolean(n.category && !this.products.some((p) => p.category === n.category && inCart(p.id))));
        if (n.zone && (asksAboutOther || /[?؟]\s*$/.test(n.text))) {
          // A delivery question: answer it with fee and time. An area that fits the order is taken, otherwise the area is asked again.
          st.pending = null;
          await this.delivery();
          await this.advanceOrder();
          return true;
        }
        if (n.zone) {
          st.slots.area = n.zone.nameEn;
        } else if (!this.otherIntent() && !n.is.delivery && !n.is.yes && !n.is.no && !n.is.me && !n.name && !n.is.think && !n.is.noThanks && n.wordCount <= 5 && /\p{L}/u.test(n.text)) {
          st.slots.area = n.text.replace(/[.!?؟]+$/g, "").trim().slice(0, 60);
        } else {
          st.pending = null;
          return false;
        }
        if (n.date) st.slots.date = n.date;
        this.intent = "order_delivery_area";
        st.pending = null;
        await this.advanceOrder();
        return true;
      }
      case "date": {
        if (n.date) st.slots.date = n.date;
        else if (n.is.skip || n.is.yes || /asap|earliest|soon|اقرب|باسرع|اسرع/.test(n.norm)) st.slots.date = "earliest";
        else if (this.otherIntent() || n.zone) {
          st.pending = null;
          return false;
        } else {
          this.simple("order_delivery_date", "dateUnclear");
          return true;
        }
        this.intent = "order_delivery_date";
        st.pending = null;
        await this.advanceOrder();
        return true;
      }
      case "gift_message": {
        if (this.interrupts()) {
          st.pending = null;
          return false;
        }
        if (await this.correctsDelivery()) return true;
        if (n.is.yes && !n.is.no && n.wordCount <= 2) {
          this.simple("order_gift_message", "askGiftText");
          return true;
        }
        const declined = (n.is.no || n.is.skip || n.is.noThanks) && n.wordCount <= 4;
        st.slots.giftMessage = declined ? null : n.text.replace(/^(yes|ok|write|message|card|نعم|اكتب|اكتبوا|الرساله)\s*[:,،-]?\s*/i, "").replace(/^["'“”]+|["'“”]+$/g, "").slice(0, 300) || null;
        this.intent = "order_gift_message";
        st.pending = null;
        await this.advanceOrder();
        return true;
      }
      case "recipient": {
        if (this.interrupts()) {
          st.pending = null;
          return false;
        }
        if (await this.correctsDelivery()) return true;
        if ((n.is.me || n.is.no || n.is.skip) && n.wordCount <= 5 && !n.phone) {
          st.slots.recipientName = "";
        } else if (n.is.yes && n.wordCount <= 3 && !n.phone) {
          this.simple("order_recipient", "askRecipient");
          return true;
        } else {
          const name = n.text
            .replace(/(?:\+|00)?\d[\d\s-]{6,15}\d/g, " ")
            .replace(/\b(name|phone|number|mobile|her|his|is|the|recipient|and|it's|its)\b/gi, " ")
            .replace(/(اسمها|اسمه|الاسم|رقمها|رقمه|الرقم|جوالها|جواله|المستلم|و )/g, " ")
            .replace(/[:,،.;-]+/g, " ")
            .replace(/\s+/g, " ")
            .trim();
          if (!name && !n.phone) {
            this.simple("order_recipient", "askRecipient");
            return true;
          }
          st.slots.recipientName = name.slice(0, 80) || (this.lang === "ar" ? "المستلم" : "Recipient");
          if (n.phone) st.slots.recipientPhone = n.phone;
        }
        this.intent = "order_recipient";
        st.pending = null;
        await this.advanceOrder();
        return true;
      }
      case "name": {
        const candidate = n.name ?? (n.wordCount <= 4 && /^[\p{L}\s'.-]+$/u.test(n.text) && !this.otherIntent() && !n.is.yes && !n.is.no ? n.text : null);
        if (!candidate) {
          st.pending = null;
          return false;
        }
        st.slots.customerName = candidate.trim().slice(0, 80);
        await this.s.run("update_customer", { name: st.slots.customerName });
        this.intent = "order_customer_name";
        st.pending = null;
        await this.advanceOrder();
        return true;
      }
      case "clarify": {
        if (n.is.buy && this.resolveProduct()) {
          st.pending = null;
          return false;
        }
        if (n.question || n.is.offers || n.is.haggle || n.is.hours || n.is.returnPolicy || n.is.paymentMethods || n.is.location || n.is.think || n.is.noThanks || (n.is.delivery && !n.category)) {
          st.pending = null;
          return false;
        }
        st.pending = null;
        if (n.bareNumber !== undefined && n.budgetMax === undefined) st.slots.budget = n.bareNumber;
        await this.search();
        return true;
      }
      case "resume_order": {
        st.pending = null;
        if (n.is.yes && !n.is.no) {
          st.stage = "ordering";
          this.intent = "order_resume";
          await this.advanceOrder();
          return true;
        }
        if ((n.is.no || n.is.noThanks) && n.wordCount <= 4) {
          st.cart = [];
          st.slots = {};
          this.simple("cart_declined", "resumeDeclined");
          return true;
        }
        return false;
      }
      case "resume_cart": {
        if (n.is.yes && !n.is.no) {
          await this.resumeWebsiteCart();
          return true;
        }
        st.pending = null;
        if ((n.is.no || n.is.noThanks) && n.wordCount <= 4) {
          this.simple("cart_declined", "resumeDeclined");
          return true;
        }
        return false;
      }
      case "variant": {
        const line = st.cart.find((l) => l.chosen === false);
        const p = this.byId(line?.productId);
        if (!line || !p) {
          st.pending = null;
          return false;
        }
        const wanted = [n.sizeMention, n.bareNumber !== undefined ? String(n.bareNumber) : undefined, ...n.tokens].filter(Boolean).map((x) => String(x).toLowerCase());
        const options = p.variants.filter((v) => v.stock > 0);
        let variant = options.find((v) => Object.values(v.attributes).some((a) => wanted.includes(a.toLowerCase())));
        if (!variant && n.ordinal) variant = n.ordinal === -1 ? options[options.length - 1] : options[n.ordinal - 1];
        if (!variant) {
          if (this.otherIntent() && !n.question) {
            st.pending = null;
            return false;
          }
          this.simple("order_size", "variantUnknown", { options: this.variantOptions(p) });
          return true;
        }
        line.variantId = variant.id;
        line.chosen = true;
        st.pending = null;
        this.intent = "order_size";
        this.say("variantSet", { size: Object.values(variant.attributes).join(" ") });
        await this.afterAdd(p);
        return true;
      }
      case "add_focus": {
        st.pending = null;
        const p = this.byId(st.focus);
        if (p && n.is.yes && !n.is.no && !this.otherIntent()) {
          await this.addToCart(p);
          return true;
        }
        // "Qurum" or "tomorrow" as the answer to "shall I order it?" means yes, to that place or day.
        if (p && (n.zone?.supported || n.date) && !this.otherIntent() && !n.is.no && !n.is.delivery && n.wordCount <= 4) {
          if (n.zone) st.slots.area = n.zone.nameEn;
          if (n.date) st.slots.date = n.date;
          await this.addToCart(p);
          return true;
        }
        if ((n.is.no || n.is.noThanks) && n.wordCount <= 3) {
          this.simple("declined", "okElse");
          return true;
        }
        return false;
      }
      case "bundle": {
        st.pending = null;
        const hint = await bundleHint(this.app, await getProducts(this.app, st.cart.map((l) => l.productId)));
        if (hint && n.is.yes && !n.is.no && !this.otherIntent()) {
          st.slots.category = hint.missingCategory;
          st.slots.color = undefined;
          st.slots.material = undefined;
          await this.search({ ignoreMessage: true });
          return true;
        }
        if ((n.is.no || n.is.noThanks || n.is.skip) && !this.otherIntent() && !n.zone) {
          this.intent = "bundle_declined";
          await this.advanceOrder();
          return true;
        }
        return false;
      }
      default:
        st.pending = null;
        return false;
    }
  }

  /* ---------------------------------------------------------------- */
  /* General policy                                                    */
  /* ---------------------------------------------------------------- */

  /** Returns true when the order flow should re-ask its next open question after this reply. */
  private async general(): Promise<boolean> {
    const { st, n } = this;
    const ordering = st.stage === "ordering";
    // "Is delivery to Qurum cheaper?" is about the delivery fee, not a request for cheaper products.
    if (n.is.delivery && n.zone) {
      n.is.cheaper = false;
      n.is.tooExpensive = false;
    }

    const pureGreeting = n.is.greeting && n.wordCount <= 5 && !this.otherIntent() && !n.recipient && !n.occasion && !n.is.delivery;
    if (this.first && !pureGreeting) {
      st.greeted = true;
      if (this.turn.history.filter((m) => m.direction === "out").length === 0) this.say("welcomeShort", { store: await getStoreName(this.app) });
    }

    if (n.couponCode && (n.couponCode.includes("-") || /code|coupon|promo|كود|كوبون/i.test(n.text))) {
      this.intent = "coupon";
      // A code that Odoo does not know is never promised. The real offers are shown instead.
      const known = await couponExists(this.app.odoo, n.couponCode).catch(() => true);
      if (!known) {
        this.say("couponUnknown", { code: n.couponCode });
        await this.offers();
        this.intent = "coupon_unknown";
        return true;
      }
      st.coupon = n.couponCode;
      if (st.cart.length) {
        if (!ordering) st.stage = "ordering";
        return true;
      }
      if (!n.category && !n.productMentions.length) {
        this.say("couponSaved", { code: n.couponCode });
        return false;
      }
    }

    if (n.is.remove && st.cart.length) {
      const target = this.resolveProduct({ inCart: true });
      if (target) {
        st.cart = st.cart.filter((l) => l.productId !== target.id);
        st.draftOrderId = st.cart.length ? st.draftOrderId : null;
        this.simple("cart_remove", "removed", { name: this.name(target) });
        if (!st.cart.length) {
          st.stage = "idle";
          this.say("cartEmpty");
          return false;
        }
        return true;
      }
    }

    if (n.is.cartShow) {
      this.intent = "cart_show";
      if (!st.cart.length) {
        this.say("cartEmpty");
        return false;
      }
      this.say("cartHead");
      for (const l of st.cart) {
        const p = this.byId(l.productId);
        if (p) this.say("summaryLine", { qty: l.qty, name: this.name(p), total: this.s.money(p.price * l.qty) });
      }
      st.stage = "ordering";
      return true;
    }

    const product = this.resolveProduct();

    if (n.is.buy && product) {
      await this.addToCart(product, n.quantity ?? 1);
      return false;
    }

    // A bare pick from the list ("the first one", "number 2"): it joins an open order, otherwise its details are shown.
    if (product && n.ordinal && !n.question && !n.productMentions.length && !n.category && n.wordCount <= 5 && !n.is.no && !n.is.remove) {
      if (ordering || st.cart.length) await this.addToCart(product, n.quantity ?? 1);
      else await this.answerQuestion(product);
      return false;
    }

    // "Qurum, tomorrow" changes the order. "Do you deliver to Qurum?" is a question and is answered further down.
    const asksSomething = /[?؟]\s*$/.test(n.text) || /^(do|does|can|could|is|are|how|what|which|هل|كم|توصلون|تقدرون)\s/.test(n.norm);
    if (ordering && (n.zone || n.date) && !n.question && !n.is.search && !asksSomething) {
      if (n.zone) st.slots.area = n.zone.nameEn;
      if (n.date) st.slots.date = n.date;
      this.intent = "order_update";
      return true;
    }

    if (n.is.tooExpensive || n.is.cheaper) {
      await this.cheaper();
      return false;
    }
    if (n.is.more && (st.lastShown.length || st.slots.category)) {
      await this.search({ exclude: st.lastShown, ignoreMessage: !n.category && !n.color && !n.material });
      return false;
    }

    if (product && !n.is.delivery && !n.is.offers && !n.is.haggle && (n.question || n.productMentions.length)) {
      await this.answerQuestion(product);
      return false;
    }
    if (n.question && !product && !n.category && !n.is.delivery && st.lastShown.length > 1) {
      this.simple("which_product", "whichProduct");
      return false;
    }

    if (n.is.haggle) {
      await this.haggle();
      return ordering;
    }

    const hit = await this.findKnowledge();
    const strongSearch = Boolean(n.category || n.productMentions.length || (n.occasion && !n.is.delivery) || (n.is.search && (n.recipient || n.color || n.material || n.budgetMax !== undefined)));

    // A question that matches an instruction on several words is about that instruction, not a product search.
    const aboutInstruction = Boolean(hit && hit.kind === "instruction" && hit.score >= 1.6 && !n.category && !n.productMentions.length && n.budgetMax === undefined && !n.is.buy);
    if (hit && hit.kind === "instruction" && ((hit.score >= 1 && !strongSearch) || aboutInstruction)) {
      this.answerKnowledge(hit);
      return ordering;
    }
    if (n.is.offers && !strongSearch) {
      await this.offers();
      return ordering;
    }
    const shopAndDeliver = Boolean(n.zone && (n.category || n.occasion) && (n.is.search || n.is.buy || n.occasion || n.recipient) && !/^(do|can|could|هل|توصلون|تقدرون)\s/.test(n.norm));
    if (shopAndDeliver) {
      await this.search();
      if (!this.s.handedOver) {
        const intent = this.intent;
        await this.delivery();
        this.intent = intent;
      }
      return false;
    }
    if ((n.is.delivery && (n.zone || !(n.is.search || n.is.buy) || !n.category)) || (n.zone && !strongSearch)) {
      await this.delivery();
      return ordering;
    }
    if (n.is.hours || n.is.location || n.is.paymentMethods || n.is.returnPolicy) {
      if (hit && hit.score >= 1.2) this.answerKnowledge(hit);
      else await this.storeInfo();
      return ordering;
    }
    if (hit && !strongSearch) {
      this.answerKnowledge(hit);
      return ordering;
    }

    if (strongSearch || n.recipient || n.budgetMax !== undefined || n.color || n.material || (n.is.search && n.wordCount > 2 && !n.is.greeting)) {
      await this.search();
      return false;
    }

    if (n.is.think || n.is.noThanks) {
      this.intent = "not_now";
      const reason = n.is.think ? "wants_to_think" : "not_interested";
      if (st.lastShown.length || st.cart.length) await this.s.run("record_purchase_obstacle", { reason, confirmed: true, product_ids: st.cart.length ? st.cart.map((l) => l.productId) : st.lastShown });
      this.say(st.cart.length ? "thinkAboutCart" : "thinkAbout");
      return false;
    }
    if (n.is.thanks) {
      this.simple("thanks", "thanks");
      return false;
    }
    if (n.is.bye) {
      this.simple("goodbye", "bye");
      return false;
    }
    if (n.is.positive && st.focus && !ordering) {
      this.simple("compliment", "glad");
      st.pending = "add_focus";
      return false;
    }
    if (n.is.greeting) {
      await this.greet();
      return ordering;
    }
    if ((n.is.yes || n.is.no) && n.wordCount <= 3) {
      this.intent = "acknowledge";
      if (!ordering) this.say("okElse");
      return ordering;
    }
    if (n.is.search) {
      await this.search();
      return false;
    }

    // Nothing matched. Try the customer's words as a catalog search before giving up.
    if (n.wordCount <= 6) {
      const res = await this.s.run<{ products: ProductBrief[] }>("search_products", { query: n.text, limit: 3 });
      if (!isToolError(res) && res.products.length) {
        await this.present(res.products, {});
        return false;
      }
    }
    st.failures += 1;
    if (st.failures >= 2) {
      await this.handover("could_not_help", "The assistant could not understand the customer twice in a row");
      return false;
    }
    this.simple("unknown", "fallback");
    return ordering;
  }

  /* ---------------------------------------------------------------- */
  /* Products                                                          */
  /* ---------------------------------------------------------------- */

  /** Works out which product the customer means: by name, by number in the list, by "it", or by a loose hint. */
  private resolveProduct(opts: { inCart?: boolean } = {}): CatalogProduct | null {
    const { n, st } = this;
    const pool = opts.inCart ? st.cart.map((l) => l.productId) : null;
    const ok = (p: CatalogProduct | null | undefined) => (p && (!pool || pool.includes(p.id)) ? p : null);
    if (n.productMentions.length) {
      const preferred = n.productMentions.find((p) => st.lastShown.includes(p.id) || p.id === st.focus) ?? n.productMentions[0];
      const hit = ok(preferred) ?? n.productMentions.map(ok).find(Boolean);
      if (hit) return hit;
    }
    const listIds = opts.inCart ? pool! : st.lastShown;
    if (n.ordinal && listIds.length) {
      const hit = ok(this.byId(n.ordinal === -1 ? listIds[listIds.length - 1] : listIds[n.ordinal - 1]));
      if (hit) return hit;
    }
    const candidates = listIds.map((id) => this.byId(id)).filter((p): p is CatalogProduct => Boolean(p));
    if (candidates.length > 1) {
      const loose = looseMention(n, candidates);
      if (loose) return loose;
      if (n.category) {
        const same = candidates.filter((p) => p.category === n.category);
        if (same.length === 1 && (n.is.buy || n.question || opts.inCart)) return same[0];
      }
    }
    if (opts.inCart) return st.cart.length === 1 ? this.byId(st.cart[0].productId) : null;
    // "it" or a bare "I'll take it" points at the product in focus. A new search request does not.
    const searching = Boolean(n.category || n.recipient || n.occasion || n.budgetMax !== undefined || n.color || n.material);
    if (searching && !n.pronoun) return null;
    if (st.focus) return this.byId(st.focus);
    if (st.lastShown.length === 1) return this.byId(st.lastShown[0]);
    return null;
  }

  private variantOptions(p: CatalogProduct): string {
    return listJoin(
      p.variants.filter((v) => v.stock > 0).map((v) => Object.values(v.attributes).join(" ")),
      this.lang,
    );
  }

  private stockNote(b: ProductBrief): string {
    const m = b.stock_note?.match(/only (\d+) left/);
    return m ? phrase(this.lang, "lowStock", { n: m[1] }) : "";
  }

  /** Lists products in the reply and queues their photos. */
  private async present(briefs: ProductBrief[], opts: { introKey?: PhraseKey; introVars?: Vars; outro?: boolean }): Promise<void> {
    const { st } = this;
    const list = briefs.slice(0, 3);
    if (opts.introKey) this.say(opts.introKey, opts.introVars);
    else {
      const context = phrase(this.lang, "context", {
        recipient: recipientLabel(st.slots.recipient, this.lang),
        occasion: occasionLabel(st.slots.occasion, this.lang),
        budget: st.slots.budget ? this.s.money(st.slots.budget) : "",
      });
      this.say("recIntro", { count: list.length, context });
    }
    list.forEach((b, i) => {
      const info = b.short_info.length > 95 ? `${b.short_info.slice(0, 92).replace(/\s+\S*$/, "")}...` : b.short_info.replace(/[.。]$/, "");
      this.say("recLine", { i: i + 1, name: this.briefName(b), price: b.price_text, info, stock: this.stockNote(b) });
    });
    await this.s.run("send_product_images", { product_ids: list.map((b) => b.id) });
    st.lastShown = list.map((b) => b.id);
    st.focus = list.length === 1 ? list[0].id : null;
    st.failures = 0;
    if (opts.outro !== false) {
      if (list.length === 1) {
        this.say("recOutroOne");
        st.pending = "add_focus";
      } else this.say("recOutro");
    }
  }

  private async search(opts: { exclude?: number[]; ignoreMessage?: boolean } = {}): Promise<void> {
    const { st, n } = this;
    this.intent = "product_search";
    st.pending = null;
    if (!opts.ignoreMessage) {
      if (n.category && n.category !== st.slots.category) {
        st.slots.category = n.category;
        st.slots.color = n.color;
        st.slots.material = n.material;
      } else {
        if (n.color) st.slots.color = n.color;
        if (n.material) st.slots.material = n.material;
      }
      if (n.occasion) st.slots.occasion = n.occasion;
      if (n.recipient) st.slots.recipient = n.recipient;
      if (n.budgetMax !== undefined) st.slots.budget = n.budgetMax;
    }
    const slots = st.slots;

    // One clarifying question at most, and only when there is nothing to search with.
    const nothing = !slots.category && !slots.occasion && !slots.recipient && !slots.color && !slots.material && !n.productMentions.length;
    if (nothing && !st.askedClarify) {
      st.askedClarify = true;
      st.pending = "clarify";
      this.intent = "clarify";
      this.say("clarify");
      return;
    }

    const male = slots.recipient ? MALE_RECIPIENTS.has(slots.recipient) : false;
    const query = opts.ignoreMessage ? "" : `${male ? "men " : ""}${n.text}`;
    const base = { category: slots.category, occasion: slots.category ? undefined : slots.occasion, limit: 10 };
    const attempts: Record<string, unknown>[] = [
      { ...base, query, max_price: slots.budget, min_price: n.budgetMin, color: slots.color, material: slots.material },
      { ...base, query: male ? "men" : "", max_price: slots.budget, color: slots.color, material: slots.material },
      { ...base, query: male ? "men" : "", max_price: slots.budget },
      { category: slots.category, query: "", max_price: slots.budget, limit: 10 },
    ];
    let found: ProductBrief[] = [];
    let overBudget = false;
    for (const input of attempts) {
      const res = await this.s.run<{ products: ProductBrief[] }>("search_products", input);
      if (isToolError(res)) return this.techFailure(res);
      found = res.products.filter((p) => !opts.exclude?.includes(p.id));
      if (found.length) break;
    }
    if (!found.length && slots.budget) {
      const res = await this.s.run<{ products: ProductBrief[] }>("search_products", { category: slots.category, occasion: slots.category ? undefined : slots.occasion, query: "", limit: 10 });
      if (!isToolError(res)) found = res.products.filter((p) => !opts.exclude?.includes(p.id)).sort((a, b) => a.price - b.price);
      overBudget = found.length > 0;
    }
    if (!found.length) {
      await this.s.run("record_purchase_obstacle", { reason: "product_not_found", confirmed: false, product_ids: [] });
      this.say("noResults");
      return;
    }

    const forMen = (b: ProductBrief) => /\bmen\b|رجالي/i.test(`${b.name} ${b.name_ar ?? ""}`);
    if (slots.recipient && !male && !/\bmen\b|رجالي|رجال/i.test(n.norm)) {
      const rest = found.filter((b) => !forMen(b));
      if (rest.length) found = rest;
    }
    const picks = this.pick(found, Boolean(slots.category), slots.budget);
    if (overBudget) {
      await this.s.run("record_purchase_obstacle", { reason: "price", confirmed: false, product_ids: picks.map((p) => p.id) });
      await this.present(picks, { introKey: "overBudget", introVars: { budget: this.s.money(slots.budget!) } });
    } else await this.present(picks, {});

    const hit = await this.findKnowledge();
    if (hit?.kind === "instruction" && /(\d+\s?%|discount|offer|free|خصم|عرض|مجان)/i.test(hit.text)) this.say("note", { text: hit.text });
  }

  /** Chooses up to three products: relevance order inside one category, a mix of categories otherwise. */
  private pick(found: ProductBrief[], singleCategory: boolean, budget?: number): ProductBrief[] {
    if (singleCategory) return found.slice(0, 3);
    const pool = budget ? [...found].sort((a, b) => b.price - a.price) : found;
    const groups = new Map<string, ProductBrief[]>();
    for (const p of pool) groups.set(p.category, [...(groups.get(p.category) ?? []), p]);
    const out: ProductBrief[] = [];
    const lists = [...groups.entries()].filter(([c]) => c !== "Gift Cards" || groups.size === 1).map(([, l]) => l);
    for (let i = 0; out.length < 3 && lists.some((l) => l[i]); i++) for (const l of lists) if (l[i] && out.length < 3) out.push(l[i]);
    return out.length ? out : found.slice(0, 3);
  }

  private async cheaper(): Promise<void> {
    const { st, n } = this;
    this.intent = "price_objection";
    const ref = this.byId(st.focus) ?? this.byId(st.lastShown[0]);
    const shown = st.lastShown.map((id) => this.byId(id)).filter((p): p is CatalogProduct => Boolean(p));
    const ceiling = shown.length ? Math.min(...shown.map((p) => p.price)) : st.slots.budget;
    if (st.lastShown.length) await this.s.run("record_purchase_obstacle", { reason: "price", confirmed: n.is.tooExpensive, product_ids: st.lastShown });
    const category = n.category ?? ref?.category ?? st.slots.category;
    const res = await this.s.run<{ products: ProductBrief[] }>("search_products", { category, occasion: category ? undefined : st.slots.occasion, query: "", max_price: ceiling ? ceiling * 0.95 : undefined, limit: 10 });
    if (isToolError(res)) return this.techFailure(res);
    const found = res.products.filter((p) => !st.lastShown.includes(p.id)).sort((a, b) => b.price - a.price);
    if (!found.length) {
      this.say("noCheaper");
      return;
    }
    if (ceiling) st.slots.budget = Math.floor(ceiling * 0.95 * 100) / 100;
    await this.present(found, { introKey: "cheaperIntro" });
  }

  private async outOfStock(p: CatalogProduct): Promise<void> {
    this.intent = "out_of_stock";
    this.say("outOfStock", { name: this.name(p) });
    await this.s.run("record_purchase_obstacle", { reason: "out_of_stock", confirmed: false, product_ids: [p.id] });
    const res = await this.s.run<{ products: ProductBrief[] }>("get_similar_products", { product_id: p.id, limit: 3 });
    if (isToolError(res) || !res.products.length) {
      this.say("noSimilar");
      return;
    }
    await this.present(res.products, { introKey: "similarIntro" });
  }

  private async answerQuestion(p: CatalogProduct): Promise<void> {
    const { n, st } = this;
    const res = await this.s.run<{ in_stock: boolean; total_stock: number; variants: unknown[] }>("get_product", { product_id: p.id });
    if (isToolError(res)) return this.techFailure(res);
    if (!res.in_stock) return this.outOfStock(p);
    const name = this.name(p);
    // Mid-sentence the material reads better in lower case ("made of natural turquoise"). Codes such as 18k stay.
    const lower = (v: string) => (this.lang === "en" && /^[A-Z][a-z]/.test(v) ? v[0].toLowerCase() + v.slice(1) : v);
    const material = lower(attrText(p.material, this.lang));
    const size = lower(attrText(p.sizeInfo, this.lang));
    this.intent = `product_${n.question ?? "details"}`;
    st.failures = 0;
    const kinds = n.questions.length ? n.questions.slice(0, 3) : (["details"] as const);
    for (const kind of kinds) {
      switch (kind) {
        case "material": {
          const asked = n.askedMaterial;
          const has = (word: string) => p.material.toLowerCase().includes(word);
          if (REAL_GOLD.test(n.norm)) this.say(/plated/i.test(p.material) && /gold/i.test(p.material) ? "notSolidGold" : /gold/i.test(p.material) ? "material" : "notGold", { name, material });
          else if (asked && asked !== "gold" && !has(asked.split(" ").pop()!)) this.say("notMaterial", { name, material, asked, askedAr: asked === "silver" ? "فضة" : asked === "rose gold" ? "روز جولد" : asked === "gold" ? "ذهب" : attrText(asked, "ar") });
          else if (asked === "gold" && !has("gold")) this.say("notGold", { name, material });
          else if (asked === "gold" && /plated/i.test(p.material)) this.say("notSolidGold", { name, material });
          else this.say("material", { name, material });
          break;
        }
        case "size":
          this.say(size ? "size" : "noSizeInfo", { name, size });
          if (p.variants.length > 1) this.say("sizeOptions", { options: this.variantOptions(p) });
          break;
        case "color":
          this.say("color", { name, color: attrText(p.color, this.lang) || material });
          break;
        case "price":
          this.say("price", { name, price: this.s.money(p.price) });
          break;
        case "stock":
          this.say(p.lowStock ? "inStockLow" : "inStock", { name, n: p.stock });
          break;
        default:
          this.say("details", { name, price: this.s.money(p.price), description: this.lang === "ar" && p.descriptionAr ? p.descriptionAr : p.description });
          this.say("detailsExtra", { material, size });
      }
    }
    if (!st.lastShown.includes(p.id)) {
      await this.s.run("send_product_images", { product_ids: [p.id] });
    }
    st.focus = p.id;
    if (!st.cart.some((l) => l.productId === p.id)) {
      this.say("askOrderIt");
      st.pending = "add_focus";
    }
  }

  /* ---------------------------------------------------------------- */
  /* Cart and order                                                    */
  /* ---------------------------------------------------------------- */

  private async addToCart(p: CatalogProduct, qty = 1): Promise<void> {
    const { st, n } = this;
    const fresh = await this.s.run<{ in_stock: boolean }>("get_product", { product_id: p.id });
    if (isToolError(fresh)) return this.techFailure(fresh);
    if (!fresh.in_stock) return this.outOfStock(p);
    this.intent = "add_to_cart";
    st.failures = 0;
    const options = p.variants.filter((v) => v.stock > 0);
    const wanted = n.sizeMention?.toLowerCase();
    const sized = wanted ? options.find((v) => Object.values(v.attributes).some((a) => a.toLowerCase() === wanted)) : undefined;
    const needsChoice = p.variants.length > 1 && !sized;
    const existing = st.cart.find((l) => l.productId === p.id);
    if (existing) existing.qty = Math.min(existing.qty + qty, 9);
    else st.cart.push({ productId: p.id, variantId: sized?.id ?? p.defaultVariantId, qty: Math.min(qty, 9), chosen: !needsChoice });
    st.stage = "ordering";
    st.focus = p.id;
    st.pending = null;
    this.say(qty > 1 ? "addedQty" : "added", { name: this.name(p), price: this.s.money(p.price), qty });
    if (needsChoice && !existing) {
      st.pending = "variant";
      this.say("askVariant", { name: this.name(p), options: this.variantOptions(p) });
      return;
    }
    await this.afterAdd(p);
  }

  /** After an item is in the cart: mention a matching bundle offer once, then continue with the order questions. */
  private async afterAdd(_p: CatalogProduct): Promise<void> {
    const { st } = this;
    const cartProducts = await getProducts(this.app, st.cart.map((l) => l.productId));
    const hint = await bundleHint(this.app, cartProducts);
    if (hint && !st.mentionedOffers.includes(hint.name)) {
      st.mentionedOffers.push(hint.name);
      st.pending = "bundle";
      this.say("bundle", { missing: this.categoryLabel(hint.missingCategory), discount: hint.discount });
      return;
    }
    await this.advanceOrder();
  }

  private cartItems() {
    return this.st.cart.map((l) => ({ product_id: l.productId, variant_id: l.variantId, quantity: l.qty }));
  }

  private areaLabel(d: { area: string; area_ar: string }): string {
    return this.lang === "ar" ? d.area_ar : d.area;
  }

  /** Asks the next missing detail of the order, or shows the summary when everything is known. */
  private async advanceOrder(): Promise<void> {
    const { st } = this;
    if (!st.cart.length) {
      st.stage = "idle";
      st.pending = null;
      return;
    }
    st.stage = "ordering";
    const products = await getProducts(this.app, st.cart.map((l) => l.productId));
    const open = st.cart.find((l) => l.chosen === false);
    if (open) {
      const p = products.find((x) => x.id === open.productId);
      if (p) {
        st.pending = "variant";
        this.say("askVariant", { name: this.name(p), options: this.variantOptions(p) });
        return;
      }
      open.chosen = true;
    }
    const hasFlowers = products.some((p) => p.isFlower);
    const zones = (await listZones(this.app)).filter((z) => z.supported);
    const areas = listJoin(zones.map((z) => (this.lang === "ar" ? z.nameAr : z.nameEn)), this.lang);
    if (!st.slots.area) {
      st.pending = "area";
      this.say(hasFlowers ? "askAreaFlowers" : "askArea", { areas });
      return;
    }

    const wantsEarliest = st.slots.date === "earliest";
    const check = await this.s.run<DeliveryOut>("check_delivery", { area: st.slots.area, product_ids: products.map((p) => p.id), date: wantsEarliest ? undefined : st.slots.date });
    if (isToolError(check)) return this.techFailure(check);
    if (check.blocked_product_ids.length) {
      const blocked = products.filter((p) => check.blocked_product_ids.includes(p.id));
      await this.s.run("record_purchase_obstacle", { reason: "delivery_not_available", confirmed: false, product_ids: blocked.map((p) => p.id) });
      this.say("deliveryBlocked", { items: listJoin(blocked.map((p) => this.name(p)), this.lang), area: this.areaLabel(check), areas });
      st.slots.area = undefined;
      st.pending = "area";
      return;
    }
    if (wantsEarliest) st.slots.date = check.earliest_date;
    if (hasFlowers && !st.slots.date) {
      st.pending = "date";
      this.say("askDate", { sameDay: check.same_day_possible, cutoff: check.same_day_cutoff ?? "" });
      return;
    }
    if (st.slots.date && !check.requested_date_ok) {
      st.slots.date = undefined;
      st.pending = "date";
      this.say("dateTooEarly", { area: this.areaLabel(check), earliest: dayLabel(check.earliest_date, check.today, this.lang) });
      return;
    }
    if (st.slots.giftMessage === undefined) {
      st.pending = "gift_message";
      this.say("askGiftMessage");
      return;
    }
    const isGift = Boolean(st.slots.giftMessage || st.slots.recipient || hasFlowers);
    if (isGift && st.slots.recipientName === undefined) {
      st.pending = "recipient";
      this.say("askRecipient");
      return;
    }
    if (!this.s.customer.name && !st.slots.customerName) {
      st.pending = "name";
      this.say("askName");
      return;
    }
    await this.summary(check);
  }

  private async summary(check: DeliveryOut): Promise<void> {
    const { st } = this;
    const coupon = st.coupon;
    const quote = await this.s.run<QuoteOut>("calculate_cart", { items: this.cartItems(), delivery_area: st.slots.area, coupon_code: coupon ?? undefined });
    if (isToolError(quote)) return this.cartError(quote);
    this.intent = this.intent === "other" || this.intent === "acknowledge" ? "order_summary" : this.intent;
    if (quote.coupon_error && coupon) this.say("couponInvalid", { code: coupon });
    this.say("summaryHead");
    const lines: string[] = [];
    for (const l of st.cart) {
      const p = this.byId(l.productId);
      const variant = p?.variants.find((v) => v.id === l.variantId);
      const size = p && p.variants.length > 1 && variant ? ` (${Object.values(variant.attributes).join(" ")})` : "";
      if (p) lines.push(phrase(this.lang, "summaryLine", { qty: l.qty, name: `${this.name(p)}${size}`, total: this.s.money(p.price * l.qty) }));
    }
    for (const d of quote.discounts) lines.push(phrase(this.lang, "summaryDiscount", { name: this.discountLabel(d.name), amount: d.amount_text }));
    const area = this.areaLabel(check);
    lines.push(phrase(this.lang, quote.free_delivery || quote.delivery_fee === 0 ? "summaryDeliveryFree" : "summaryDelivery", { area, fee: quote.delivery_fee_text }));
    lines.push(phrase(this.lang, "summaryTotal", { total: quote.total_text }));
    const when = st.slots.date ? dayLabel(st.slots.date, check.today, this.lang) : this.lang === "ar" ? check.eta_ar : check.eta;
    lines.push(phrase(this.lang, "summaryWhen", { when }));
    if (st.slots.giftMessage) lines.push(phrase(this.lang, "summaryGift", { message: st.slots.giftMessage }));
    if (st.slots.recipientName) lines.push(phrase(this.lang, "summaryRecipient", { recipient: [st.slots.recipientName, st.slots.recipientPhone].filter(Boolean).join(" ") }));
    this.out.push(lines.join("\n"));
    if (coupon && !quote.coupon_error && this.n.couponCode) this.say("couponApplied", { code: coupon });
    this.say("summaryConfirm");
    st.pending = "confirm";
  }

  private discountLabel(name: string): string {
    const clean = name.replace(/^Discount:?\s*/i, "").trim() || name;
    if (this.lang !== "ar") return clean;
    const pct = clean.match(/(\d+)\s?%/)?.[1];
    return pct ? `${pct}%` : clean;
  }

  private async cartError(err: ToolError): Promise<void> {
    const { st } = this;
    if (err.error.code === "out_of_stock") {
      const ids = ((err as unknown as { out_of_stock_product_ids?: number[] }).out_of_stock_product_ids ?? []).filter(Boolean);
      const gone = ids.map((id) => this.byId(id)).filter((p): p is CatalogProduct => Boolean(p));
      st.cart = st.cart.filter((l) => !ids.includes(l.productId));
      st.pending = null;
      if (!st.cart.length) st.stage = "idle";
      if (gone[0]) return this.outOfStock(gone[0]);
    }
    if (err.error.code === "delivery_not_available") {
      st.slots.area = undefined;
      return this.advanceOrder();
    }
    return this.techFailure(err);
  }

  private async createOrder(): Promise<void> {
    const { st } = this;
    const res = await this.s.run<{ order_number: string; total_text: string; payment_url: string; status: string }>("create_order", {
      items: this.cartItems(),
      delivery_area: st.slots.area,
      delivery_date: st.slots.date,
      gift_message: st.slots.giftMessage ?? undefined,
      recipient_name: st.slots.recipientName || undefined,
      recipient_phone: st.slots.recipientPhone,
      coupon_code: st.coupon ?? undefined,
    });
    if (isToolError(res)) {
      if (res.error.code === "date_not_available" || res.error.code === "invalid_date") {
        st.slots.date = undefined;
        return this.advanceOrder();
      }
      return this.cartError(res);
    }
    this.intent = "order_created";
    this.say(res.status === "confirmed" ? "orderConfirmed" : "orderCreated", { order: res.order_number, total: res.total_text, url: res.payment_url });
    st.slots = { customerName: st.slots.customerName };
    st.lastShown = [];
    st.focus = null;
    st.askedClarify = false;
    st.failures = 0;
  }

  private async resumeWebsiteCart(): Promise<void> {
    const { st } = this;
    st.pending = null;
    const res = await this.s.run<{ open_website_cart: { items: { product_id: number | null; variant_id: number; quantity: number }[] } | null }>("get_customer", {});
    if (isToolError(res) || !res.open_website_cart) {
      this.simple("cart_resume", "cartEmpty");
      return;
    }
    st.cart = res.open_website_cart.items.filter((i) => i.product_id && this.byId(i.product_id)).map((i) => ({ productId: i.product_id!, variantId: i.variant_id, qty: i.quantity, chosen: true }));
    this.intent = "cart_resume";
    await this.advanceOrder();
  }

  /* ---------------------------------------------------------------- */
  /* Information                                                       */
  /* ---------------------------------------------------------------- */

  private async findKnowledge(): Promise<KnowledgeHit | null> {
    if (this.knowledge === undefined) this.knowledge = await retrieveKnowledge(this.app, this.n.text, this.s.conversation.address).catch(() => null);
    return this.knowledge;
  }

  private answerKnowledge(hit: KnowledgeHit): void {
    this.intent = hit.kind === "faq" ? "faq" : "staff_instruction";
    this.st.failures = 0;
    if (hit.kind === "faq") this.out.push((this.lang === "ar" ? hit.answerAr || hit.answerEn : hit.answerEn || hit.answerAr) ?? hit.text);
    else {
      // The built-in engine quotes instructions word for word. One written in the other language gets a short lead-in.
      const textIsArabic = /[\u0600-\u06FF]/.test(hit.text);
      if (textIsArabic !== (this.lang === "ar")) this.say("storeNote");
      this.out.push(hit.text);
    }
  }

  private async storeInfo(): Promise<void> {
    const n = this.n;
    const f = await getStoreFacts(this.app);
    const ar = this.lang === "ar";
    this.intent = "store_info";
    this.st.failures = 0;
    if (n.is.hours) this.out.push(ar ? `أوقات العمل: ${f.workingHoursAr}` : `Our working hours: ${f.workingHours}`);
    if (n.is.returnPolicy) this.out.push(ar ? f.returnPolicyAr : f.returnPolicy);
    if (n.is.paymentMethods) this.out.push(ar ? f.paymentMethodsAr : f.paymentMethods);
    if (n.is.location) this.out.push(ar ? `${f.aboutAr} ${f.deliveryPolicyAr}` : `${f.about} ${f.deliveryPolicy}`);
  }

  private async offers(): Promise<void> {
    this.intent = "offers";
    this.st.failures = 0;
    const res = await this.s.run<{ offers: { name: string; description: string; source: string; needs_code: boolean }[] }>("get_active_offers", {});
    if (isToolError(res)) return this.techFailure(res);
    const list = res.offers.filter((o) => !o.needs_code).slice(0, 4);
    if (!list.length) {
      this.say("noOffers");
      return;
    }
    this.say("offersIntro");
    this.out.push(list.map((o) => phrase(this.lang, "offerLine", { text: this.offerText(o) })).join("\n"));
  }

  /** Odoo offers are described in English. Arabic customers get a fixed Arabic sentence for the known shapes. */
  private offerText(o: { name: string; description: string; source: string }): string {
    if (this.lang !== "ar" || o.source === "staff") return o.description;
    const pct = o.description.match(/(\d+)%/)?.[1];
    const amount = o.description.match(/orders of ([\d.]+)/)?.[1];
    const cats = o.description.match(/one item from (.+?) and one from (.+?) in the same order/);
    if (/free delivery/i.test(o.description)) return amount ? `توصيل مجاني للطلبات من ${this.s.money(Number(amount))} وفوق.` : "توصيل مجاني.";
    if (cats && pct) return `اشتر قطعة من ${CATEGORY_AR[cats[1]] ?? cats[1]} وقطعة من ${CATEGORY_AR[cats[2]] ?? cats[2]} في نفس الطلب واحصل على خصم ${pct}% على القطعة الأرخص.`;
    if (pct) return `خصم ${pct}%${amount ? ` للطلبات من ${this.s.money(Number(amount))} وفوق` : ""}.`;
    return o.description;
  }

  private async haggle(): Promise<void> {
    this.intent = "haggle";
    this.st.failures = 0;
    const ids = this.st.cart.length ? this.st.cart.map((l) => l.productId) : this.st.lastShown;
    await this.s.run("record_purchase_obstacle", { reason: "price", confirmed: false, product_ids: ids });
    this.say("haggle");
    const res = await this.s.run<{ offers: { name: string; description: string; source: string; needs_code: boolean }[] }>("get_active_offers", {});
    if (isToolError(res)) return;
    const list = res.offers.filter((o) => !o.needs_code).slice(0, 3);
    if (!list.length) return;
    this.say("haggleOffers");
    this.out.push(list.map((o) => phrase(this.lang, "offerLine", { text: this.offerText(o) })).join("\n"));
  }

  private async delivery(): Promise<void> {
    const { n, st } = this;
    this.intent = "delivery_question";
    st.failures = 0;
    if (!n.zone) {
      const zones = (await listZones(this.app)).filter((z) => z.supported);
      const settings = await getDeliverySettings(this.app);
      this.say("deliveryAreas", { areas: listJoin(zones.map((z) => (this.lang === "ar" ? z.nameAr : z.nameEn)), this.lang), eta: this.lang === "ar" ? settings.nationwideEtaAr : settings.nationwideEta });
      return;
    }
    const cartIds = st.cart.map((l) => l.productId);
    const focus = this.byId(st.focus);
    // "Can you deliver a roses box to Nizwa?" is about the product named in the question, not about the open order.
    const asked = n.productMentions.length ? n.productMentions : n.category ? this.products.filter((p) => p.category === n.category).slice(0, 1) : [];
    const askedOther = asked.length > 0 && !asked.every((p) => cartIds.includes(p.id));
    const ids = asked.length ? asked.map((p) => p.id) : cartIds.length ? cartIds : focus ? [focus.id] : [];
    const res = await this.s.run<DeliveryOut>("check_delivery", { area: n.zone.nameEn, product_ids: ids, date: n.date });
    if (isToolError(res)) return this.techFailure(res);
    const area = this.areaLabel(res);
    if (res.status === "supported") {
      this.say("deliverySupported", { area, fee: res.fee_text, eta: this.lang === "ar" ? res.eta_ar : res.eta });
      const threshold = await freeDeliveryThreshold(this.app);
      if (threshold) this.say("deliveryFreeNote", { threshold: this.s.money(threshold) });
      // The area the customer asked about is where the order goes, unless they say otherwise later.
      // A question about a second area while the order already has one does not move the order.
      if ((!askedOther || !cartIds.length) && (!st.slots.area || st.stage !== "ordering")) {
        st.slots.area = res.area;
        if (n.date && res.requested_date_ok) st.slots.date = n.date;
      }
    } else {
      this.say("deliveryCourier", { area, fee: res.fee_text, eta: this.lang === "ar" ? res.eta_ar : res.eta });
      if (res.blocked_product_ids.length || n.category === "Flowers") {
        await this.s.run("record_purchase_obstacle", { reason: "delivery_not_available", confirmed: false, product_ids: res.blocked_product_ids });
      }
    }
  }

  private async greet(): Promise<void> {
    const { st } = this;
    this.intent = "greeting";
    const store = await getStoreName(this.app);
    const first = this.first;
    st.greeted = true;
    let name = this.s.customer.name?.split(" ")[0] ?? "";
    let returning = false;
    // The Islamic greeting is always returned first.
    if (/(السلام عليكم|سلام عليكم|assalamu? ?alaikum|salam alaikum)/.test(this.n.norm)) this.say("salamReply");
    if (st.resumed) {
      // Back after a long silence: a warm welcome, and the unfinished order is offered again.
      st.resumed = false;
      this.intent = "greeting_return";
      const waiting = st.cart.map((l) => this.byId(l.productId)).filter((p): p is CatalogProduct => Boolean(p));
      if (waiting.length) {
        this.say("hello", { name });
        this.say("orderWaiting", { items: listJoin(waiting.map((p) => this.name(p)), this.lang) });
        st.pending = "resume_order";
      } else {
        st.cart = [];
        this.say("greetBack", { store, name });
      }
      return;
    }
    if (first && (this.s.customer.odooPartnerId || isPhoneKey(this.s.customer.phoneE164))) {
      const res = await this.s.run<{ name: string | null; returning_customer: boolean; open_website_cart: { items: { name: string }[]; total_text: string } | null }>("get_customer", {});
      if (!isToolError(res)) {
        name = res.name?.split(" ")[0] ?? name;
        returning = res.returning_customer;
        if (res.open_website_cart && !st.cart.length) {
          this.say("hello", { name });
          this.say("resumeCart", { items: listJoin(res.open_website_cart.items.map((i) => this.localName(i.name)).slice(0, 3), this.lang), total: res.open_website_cart.total_text });
          st.pending = "resume_cart";
          return;
        }
      }
    }
    if (!first && st.stage !== "ordering") {
      this.say("help");
      return;
    }
    if (st.stage === "ordering") return;
    this.say(returning ? "greetBack" : "greet", { store, name });
  }
}

export class LocalEngine implements AgentProvider {
  readonly name = "local";

  async run(turn: AgentTurn): Promise<AgentResult> {
    const session = new ToolSession(turn.app, turn.conversation, turn.customer, turn.state, turn.lang, ALL_TOOLS);
    const dialog = new Dialog(turn, session);
    let sentiment: AgentResult["sentiment"] = "neutral";
    try {
      await dialog.handle();
      sentiment = dialog.sentiment;
    } catch (err) {
      turn.app.log.error({ err: (err as Error).message, stack: (err as Error).stack }, "Local engine failed");
      dialog.out.length = 0;
      if (!session.handedOver) {
        await session.run("handover_to_human", { reason: "The assistant hit an internal error", category: "technical", summary: `Customer wrote: "${turn.input.text.slice(0, 280)}"` });
      }
      dialog.out.push(phrase(turn.lang, "handoverTech"));
      dialog.intent = "handover_technical";
    }
    // A currency symbol that ends with a dot ("ر.ع.") must not double the full stop of the sentence.
    const text = dialog.out.filter(Boolean).join("\n").replace(/([^.\s])\.\.(?=\s|$)/g, "$1.").trim();
    return {
      replies: [...(text ? [{ type: "text" as const, text }] : []), ...session.images],
      intent: dialog.intent,
      sentiment,
      tokensIn: 0,
      tokensOut: 0,
      handedOver: session.handedOver,
      toolCalls: session.calls,
    };
  }
}
