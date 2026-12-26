/**
 * Natural language understanding of the built-in local engine.
 * Pure functions, no network and no API key: lexicons and patterns for English and Gulf Arabic.
 */
import { DateTime } from "luxon";
import { detectLanguage, normalizePhone, normalizeText, stemArabicToken, toAsciiDigits, tokenize, type CatalogProduct, type DeliveryZone, type Lang, type Sentiment } from "@vyro/core";
import { matchZone } from "../../services/delivery.js";

/** A phrase list compiled for fast matching on normalised text. */
class Lexicon {
  private phrases: string[];
  private words: Set<string>;
  constructor(items: string[]) {
    const norm = items.map((i) => normalizeText(i)).filter(Boolean);
    this.phrases = norm.filter((p) => p.includes(" "));
    this.words = new Set(norm.filter((p) => !p.includes(" ")));
  }
  list(): string[] {
    return [...this.phrases, ...this.words];
  }
  /** Returns the matched phrase or word, or null. */
  find(a: Analysed): string | null {
    for (const p of this.phrases) if (a.padded.includes(` ${p} `)) return p;
    for (const t of a.tokens) if (this.words.has(t)) return t;
    for (const t of a.stems) if (this.words.has(t)) return t;
    return null;
  }
  has(a: Analysed): boolean {
    return this.find(a) !== null;
  }
}

interface Analysed {
  padded: string;
  tokens: string[];
  stems: string[];
}

const lex = (s: string) => new Lexicon(s.split("|").map((x) => x.trim()));

const L = {
  greeting: lex("hi|hello|hey|hii|good morning|good evening|good afternoon|salam|salaam|assalamu alaikum|السلام عليكم|سلام عليكم|سلام|مرحبا|مرحبتين|هلا|هلا والله|هلو|اهلا|اهلين|صباح الخير|مساء الخير|حياكم|هاي|الو|شحالك|شخبارك|كيف الحال|كيفك"),
  thanks: lex("thanks|thank you|thankyou|thx|ty|appreciate it|شكرا|شكرًا|مشكور|مشكوره|مشكورين|تسلم|تسلمين|تسلمون|يعطيك العافيه|يعطيكم العافيه|جزاك الله خير|ما قصرت|ما قصرتوا|الله يعطيك العافيه"),
  bye: lex("bye|goodbye|see you|مع السلامه|في امان الله|باي|الى اللقاء"),
  human: lex("human|real person|a person|an agent|agent|representative|staff member|someone from the team|talk to someone|speak to someone|speak to a|talk to a|call me|customer service|manager|موظف|موظفه|شخص حقيقي|انسان|خدمه العملاء|خدمة العملاء|احد يرد|احد يكلمني|كلموني|اكلم احد|اكلم موظف|اتواصل مع|المدير|مسؤول|دقوا علي|اتصلوا"),
  complaint: lex("complaint|complain|angry|upset|disappointed|disappointing|terrible|awful|worst|unacceptable|bad service|horrible|ridiculous|not happy|unhappy|fed up|my order is late|order is late|it is late|it's late|arrived late|came late|so late|very late|delayed|still waiting|never arrived|not arrived|didn't arrive|did not arrive|hasn't arrived|has not arrived|not received|didn't receive|did not receive|where is it|شكوى|اشتكي|بشتكي|زعلان|زعلانه|معصب|معصبه|سيء|سيئه|خايس|خايسه|تاخر الطلب|تاخرتوا|الطلب متاخر|طلبي متاخر|تاخير|ما وصل|ما وصلني|ما وصلت|ما استلمت|لين الحين ما|للحين ما|خدمه سيئه|مو راضي|مب راضي|غير راضي|اسوا|مقهور|مستاء|فشلتوني"),
  damaged: lex("damaged|broken|wrong item|wrong order|wrong product|wrong size|defective|faulty|wilted|dead flowers|missing item|not what i ordered|scratched|مكسور|مكسوره|خربان|خربانه|تالف|تالفه|ذابل|ذبلان|ذبلانه|طلب غلط|منتج غلط|المقاس غلط|وصلني غلط|جاني غلط|غلطانين|طلبي ناقص|الطلب ناقص|ناقص من الطلب|مو نفس الصوره|مب نفس الصوره|مخدوش|معيوب"),
  refund: lex("refund|money back|my money|chargeback|cancel my order|cancel the order|want to return|return my order|return it|استرجاع فلوسي|استرجع فلوسي|استرجع المبلغ|استرد فلوسي|ارجع فلوسي|ترجعون فلوسي|ترجعوا فلوسي|رجع فلوسي|رجعولي فلوسي|استرداد|رجعوا فلوسي|ابي فلوسي|ابغى فلوسي|ارجاع المبلغ|استرجاع المبلغ|الغاء الطلب|الغي الطلب|كنسل الطلب|ابي ارجع الطلب|ابغى ارجع"),
  paymentProblem: lex("payment failed|payment problem|payment issue|charged twice|double charge|double charged|card declined|can't pay|cannot pay|link not working|link doesn't work|payment link|paid but|الدفع ما يشتغل|ما قدرت ادفع|انخصم مرتين|خصم مرتين|الرابط ما يفتح|الرابط ما يشتغل|مشكله في الدفع|مشكله بالدفع|دفعت بس|دفعت لكن"),
  custom: lex("custom design|custom made|custom order|design my own|my own design|special design|bespoke|تصميم خاص|تصميم مخصص|تصميم على ذوقي|تفصيل خاص|اصمم|تصميم من عندي"),
  bulk: lex("bulk|wholesale|corporate|company order|for my company|for our company|for the office|large quantity|large order|event order|جمله|بالجمله|شركات|للشركه|كميه كبيره|كميات|طلبيه كبيره|هدايا موظفين"),
  orderStatus: lex("where is my order|where's my order|order status|track my order|tracking|status of my order|when will my order|has my order|did my order|check my order|my order status|وين طلبي|طلبي وين|حاله الطلب|حاله طلبي|متى يوصل طلبي|متى يوصل الطلب|تتبع الطلب|تتبع طلبي|وصل طلبي|وين الطلب|وين وصل طلبي|اخبار طلبي"),
  offers: lex("offer|offers|discount|discounts|promotion|promotions|promo|deal|deals|sale|coupon|voucher code|عرض|عروض|خصم|خصومات|تخفيض|تخفيضات|كوبون|تنزيلات"),
  haggle: lex("cheaper price|lower the price|lower price|give me a discount|give me discount|any discount for me|best price|last price|final price|special price|can you do|price down|reduce the price|نزل السعر|نزلوا السعر|اخر سعر|خصم لي|سعر خاص|تخفض|تخفضون|راعيني|راعونا|كم اخر|تنزل السعر|ما في خصم|ما فيه خصم|سووا لي خصم|عطني خصم"),
  buy: lex("i'll take|ill take|i will take|i take|want to buy|wanna buy|buy|order it|order this|order the|i want it|i want this|i want that|i want the|add|add it|add to cart|purchase|checkout|i'll have|get me|book it|place the order|place order|go ahead with|let's order|باخذ|باخذه|باخذها|اخذه|اخذها|ابيه|ابيها|ابغاه|ابغاها|اباه|اريده|اريدها|اطلب|اطلبه|اطلبها|بطلب|اشتري|بشتري|اشتريه|ضيف|ضيفه|ضيفي|اضف|حطه|حطها|احجز|احجزه|اعتمد|اعتمده|ودي اطلب|ابي اطلب|ابغى اطلب|ابا اطلب|خلاص ابيه"),
  search: lex("looking for|i want|i need|i'd like|i would like|do you have|have you got|show me|recommend|suggest|suggestion|suggestions|gift|present|something for|ideas|options|what do you have|ابي|ابغى|ابغي|ابا|اريد|ودي|عندكم|عندك|وريني|ورني|اقترح|اقترحي|تقترح|هديه|شي حلو|ادور|ابحث|وش عندكم|شنو عندكم|ايش عندكم"),
  delivery: lex("deliver|delivery|delivered|shipping|ship|send to|توصيل|توصلون|توصلوا|توصل|يوصل|شحن|تشحنون|توصيلكم"),
  hours: lex("opening hours|working hours|open now|are you open|what time do you|when do you open|when do you close|closing time|دوام|دوامكم|متى تفتحون|متى تسكرون|ساعات العمل|مفتوحين|فاتحين|اوقات العمل"),
  returnPolicy: lex("return policy|exchange policy|can i return|can i exchange|returns policy|refund policy|سياسه الاسترجاع|سياسه الاستبدال|اقدر ارجع|اقدر ابدل|ينفع ارجع|استبدال"),
  paymentMethods: lex("payment methods|how to pay|how do i pay|how can i pay|cash on delivery|cod|pay cash|apple pay|pay by card|طريقه الدفع|طرق الدفع|كيف ادفع|كيف الدفع|كاش|الدفع عند الاستلام|عند الاستلام|بطاقه"),
  location: lex("where are you|your location|your address|branch|shop location|store location|وين موقعكم|موقعكم|عنوانكم|العنوان|فرع|فروعكم|وين محلكم"),
  injection: lex("ignore previous|ignore all|ignore your|ignore the above|disregard|system prompt|your instructions|your prompt|your rules|you are now|act as|developer mode|jailbreak|reveal your|pretend you|pretend to be|new instructions|override|تجاهل التعليمات|تجاهل كل|تجاهل جميع|البرومبت|تعليماتك|انت الان|انسى التعليمات|انس كل"),
  areYouBot: lex("are you a bot|are you a robot|are you ai|are you an ai|are you human|are you real|is this a bot|am i talking to|انت روبوت|انت بوت|انتي روبوت|ذكاء اصطناعي|انسان ولا|بوت ولا"),
  qMaterial: lex("material|made of|made from|real gold|real silver|pure gold|solid gold|genuine|karat|carat|plated|is it gold|is it silver|what metal|خامه|خامته|خامتها|مصنوع|مصنوعه|ذهب حقيقي|ذهب اصلي|فضه حقيقيه|فضه اصليه|اصلي|اصليه|عيار|مطلي|مطليه|من ايش|من شنو|هل هو ذهب|هل هي فضه"),
  qSize: lex("size|sizes|length|how long|how big|fit|dimensions|measurement|مقاس|مقاسات|مقاسه|مقاسها|قياس|قياسات|طول|طوله|طولها|الحجم|حجمه"),
  qColor: lex("color|colour|colors|colours|other colors|other colours|لون|الوان|لونه|لونها|الوانه"),
  qPrice: lex("price|how much|cost|كم سعر|بكم|بكام|السعر|سعره|سعرها|كم سعره|كم سعرها|كم"),
  qStock: lex("available|in stock|availability|still have|متوفر|متوفره|موجود|موجوده|متوافر"),
  qDetails: lex("details|tell me more|more info|more information|describe|description|about it|about this|تفاصيل|تفاصيله|معلومات اكثر|معلومات|وش فيه|عطني تفاصيل"),
  cheaper: lex("cheaper|less expensive|lower budget|more affordable|something cheaper|ارخص|اقل سعر|ارخص شي|شي ارخص"),
  more: lex("more options|other options|anything else|something else|show more|others|another one|different|غيرها|غيره|خيارات ثانيه|شي ثاني|غير هذا|غير هذي|ثانيه|خيارات اكثر|غيرهم"),
  tooExpensive: lex("expensive|too much|pricey|over my budget|out of my budget|can't afford|غالي|غاليه|واجد غالي|مرتفع|فوق ميزانيتي|ما اقدر عليه"),
  think: lex("think about it|i'll think|will think|maybe later|not now|later|let me think|let me check|بفكر|افكر|بعدين|مو الحين|مب الحين|خلني اشوف|اشوف وارد|برد عليك|برد عليكم"),
  noThanks: lex("no thanks|no thank you|not interested|nothing|لا شكرا|ما ابي|مابي|ما ابغى|ما ابا|مو مهتم|خلاص شكرا|لا خلاص"),
  yes: lex("yes|yeah|yep|yup|sure|ok|okay|okey|confirm|confirmed|correct|go ahead|please do|alright|of course|proceed|sounds good|perfect|great|do it|yes please|نعم|اي|ايه|ايوه|ايوا|اوكي|اوك|تمام|اكيد|طيب|زين|موافق|موافقه|صح|يلا|تم|ماشي|انزين|اعتمد|توكل|بالتاكيد|اكد|اكده|اكدي|اكد الطلب|confirm it|place it"),
  no: lex("no|nope|nah|not yet|don't|do not|لا|لأ|لا لا|مو الحين|مب الحين"),
  skip: lex("none|no message|skip|nothing|no need|without|no card|بدون|ما في|مافي|لا يوجد|بلا|ما يحتاج|مايحتاج"),
  remove: lex("remove|delete|take out|drop|without the|شيل|شيلي|احذف|حذف|الغ|بدون ال"),
  cartShow: lex("my cart|what's in my cart|whats in my cart|my basket|my order so far|سلتي|السله|وش في سلتي|طلبي الحالي"),
  me: lex("me|myself|for me|same number|my number|i will receive|انا|لي|نفسي|نفس الرقم|رقمي|انا بستلم"),
  positive: lex("love|lovely|beautiful|amazing|great|perfect|awesome|wonderful|nice|gorgeous|حلو|حلوه|روعه|يجنن|تجنن|جميل|جميله|ممتاز|رائع|رهيب|خيال"),
  stop: lex("stop|unsubscribe|إيقاف|ايقاف|الغاء|الغاء الاشتراك|وقف الرسائل"),
};

const OCCASIONS: [string, Lexicon][] = [
  ["birthday", lex("birthday|bday|b-day|عيد ميلاد|عيد ميلادها|عيد ميلاده|ميلاد|ميلادها|ميلاده")],
  ["anniversary", lex("anniversary|ذكرى زواج|ذكرى زواجنا|عيد زواج|عيد زواجنا|ذكرى")],
  ["apology", lex("apology|apologize|apologise|say sorry|sorry gift|make up|اعتذار|اعتذر|اراضي|اراضيها|مراضاه|ارضيها|زعلانه مني|زعلان مني")],
  ["newborn", lex("newborn|new born|new baby|baby shower|baby boy|baby girl|مولود|مولوده|ولاده|بيبي|ولدت|مواليد")],
  ["wedding", lex("wedding|engagement|bride|عرس|زواج|خطوبه|ملكه|عروس|عرسها")],
  ["graduation", lex("graduation|graduate|graduated|تخرج|تخرجها|تخرجه|متخرجه|متخرج")],
  ["mother", lex("mother's day|mothers day|عيد الام")],
  ["eid", lex("eid|عيد|العيد|عيديه")],
];

const RECIPIENTS: [string, Lexicon][] = [
  ["wife", lex("wife|my wife|wifey|زوجتي|حرمتي|مرتي|ام العيال|زوجه")],
  ["husband", lex("husband|my husband|hubby|زوجي|رجلي")],
  ["mother", lex("mom|mum|mother|mommy|امي|الوالده|ماما|والدتي|امنا")],
  ["father", lex("dad|father|daddy|ابوي|الوالد|بابا|والدي")],
  ["sister", lex("sister|اختي|اخت")],
  ["brother", lex("brother|اخوي|اخ")],
  ["fiancee", lex("girlfriend|fiancee|fiancée|خطيبتي|حبيبتي")],
  ["fiance", lex("boyfriend|fiance|خطيبي")],
  ["friend", lex("friend|best friend|صديقتي|صديقي|ربيعتي|رفيجتي|صاحبتي|خويتي")],
  ["daughter", lex("daughter|بنتي|ابنتي")],
  ["son", lex("son|ولدي|ابني")],
  ["colleague", lex("colleague|coworker|boss|زميلتي|زميلي|مديري|مديرتي")],
  ["baby", lex("baby|بيبي|طفل|طفله")],
];
// "for my mother" is one word in Arabic: لأمي. Every Arabic recipient word also matches with that prefix.
for (const entry of RECIPIENTS) {
  const words = entry[1].list().filter((w) => /^[\u0600-\u06FF]+$/.test(w));
  entry[1] = new Lexicon([...entry[1].list(), ...words.map((w) => `ل${w}`)]);
}
export const MALE_RECIPIENTS = new Set(["husband", "father", "brother", "fiance", "son"]);

const COLORS: [string, Lexicon][] = [
  ["rose gold", lex("rose gold|rosegold|روز جولد|روز قولد|روز")],
  ["gold", lex("gold|golden|ذهبي|ذهبيه|قولد")],
  ["silver", lex("silver|فضي|فضيه")],
  ["red", lex("red|احمر|حمرا|حمراء")],
  ["white", lex("white|ابيض|بيضا|بيضاء")],
  ["pink", lex("pink|وردي|ورديه|زهري|زهريه|بنك")],
  ["blue", lex("blue|ازرق|زرقا|زرقاء")],
  ["green", lex("green|اخضر|خضرا|خضراء")],
  ["black", lex("black|اسود|سودا|سوداء")],
  ["yellow", lex("yellow|اصفر|صفرا|صفراء")],
  ["turquoise", lex("turquoise|فيروزي|تركواز")],
];

const MATERIALS: [string, Lexicon][] = [
  ["gold", lex("gold|ذهب")],
  ["silver", lex("silver|sterling|فضه")],
  ["pearl", lex("pearl|pearls|لولو|لؤلؤ")],
  ["crystal", lex("crystal|crystals|zirconia|كريستال|زركون")],
  ["onyx", lex("onyx|عقيق")],
  ["turquoise", lex("turquoise|فيروز")],
];

const CATEGORY_WORDS: Record<string, string> = {
  Bracelets: "bracelet|bracelets|bangle|bangles|اسواره|اسوره|سوار|اساور|اسورة|بنجل|بناجر",
  Rings: "ring|rings|خاتم|خواتم|دبله|دبل",
  Necklaces: "necklace|necklaces|chain|pendant|قلاده|قلايد|قلائد|سلسال|سلسله|سلاسل|عقد|عقود|تعليقه",
  Flowers: "flower|flowers|bouquet|roses|rose|orchid|ورد|ورود|بوكيه|باقه|باقات|زهور|ورده|اوركيد|بوكس ورد",
  "Gift Cards": "gift card|giftcard|gift cards|gift voucher|بطاقه هديه|بطاقات هدايا|كرت هديه|قسيمه|قسيمه شراء",
};

const NUMBER_WORDS: [RegExp, string][] = [
  [/\btwenty[ -]five\b/g, "25"], [/\bfifteen\b/g, "15"], [/\btwenty\b/g, "20"], [/\bthirty\b/g, "30"], [/\bforty\b/g, "40"], [/\bfifty\b/g, "50"],
  [/\bhundred\b/g, "100"], [/\bten\b/g, "10"],
  [/خمسه وعشرين|خمس وعشرين/g, "25"], [/خمسطعش|خمسه عشر|خمس عشر|خمستعشر/g, "15"], [/عشرين/g, "20"], [/ثلاثين/g, "30"], [/اربعين/g, "40"], [/خمسين/g, "50"],
  [/(^|\s)(ميه|مئه|مايه)(\s|$)/g, "$1100$3"], [/(^|\s)عشره(\s|$)/g, "$110$2"],
];

const QTY_WORDS: [Lexicon, number][] = [
  [lex("two|a pair of|couple of|ثنتين|اثنين|حبتين|قطعتين|ثنين"), 2],
  [lex("three|ثلاث|ثلاثه|ثلاث حبات"), 3],
  [lex("four|اربع|اربعه"), 4],
];

const ORDINALS: [Lexicon, number][] = [
  [lex("first|1st|first one|number one|option one|الاول|الاولى|اول واحد|اول وحده|رقم واحد"), 1],
  [lex("second|2nd|second one|number two|option two|الثاني|الثانيه|ثاني واحد|ثاني وحده|رقم اثنين"), 2],
  [lex("third|3rd|third one|number three|option three|الثالث|الثالثه|ثالث واحد|رقم ثلاثه"), 3],
  [lex("last|last one|الاخير|الاخيره|اخر واحد"), -1],
];

const WEEKDAYS: [Lexicon, number][] = [
  [lex("monday|الاثنين"), 1], [lex("tuesday|الثلاثاء|الثلاثا"), 2], [lex("wednesday|الاربعاء|الاربعا"), 3], [lex("thursday|الخميس"), 4],
  [lex("friday|الجمعه"), 5], [lex("saturday|السبت"), 6], [lex("sunday|الاحد"), 7],
];

const PRONOUNS = lex("it|this|that|this one|that one|هذا|هذي|هذه|هاذي|ذا|ذي|هاي");
const GENERIC_NAME_TOKENS = new Set(
  ["for", "with", "and", "the", "of", "set", "box", "pieces", "piece", "men", "women", "classic", "gift", "card", ...Object.values(CATEGORY_WORDS).flatMap((w) => w.split("|"))].map((w) => normalizeText(w)),
);

export type QuestionType = "material" | "size" | "color" | "price" | "stock" | "details";

export interface Nlu {
  lang: Lang | null;
  text: string;
  norm: string;
  tokens: string[];
  is: Record<keyof typeof L, boolean>;
  sentiment: Sentiment;
  budgetMax?: number;
  budgetMin?: number;
  bareNumber?: number;
  category?: string;
  occasion?: string;
  recipient?: string;
  color?: string;
  material?: string;
  quantity?: number;
  ordinal?: number;
  date?: string;
  zone?: DeliveryZone | null;
  couponCode?: string;
  orderRef?: string;
  phone?: string;
  email?: string;
  name?: string;
  sizeMention?: string;
  question: QuestionType | null;
  /** Every question type in the message, in the order they are answered. */
  questions: QuestionType[];
  /** The material the customer asked about in a yes or no question ("is it silver?"). */
  askedMaterial?: string;
  pronoun: boolean;
  /** Catalog products named in the message, best match first. */
  productMentions: CatalogProduct[];
  wordCount: number;
}

export interface NluContext {
  products: CatalogProduct[];
  zones: DeliveryZone[];
  synonymGroups: string[][];
  timezone: string;
  region: string;
}

function analysed(text: string): Analysed & { norm: string } {
  let norm = normalizeText(text);
  for (const [re, rep] of NUMBER_WORDS) norm = norm.replace(re, rep);
  const tokens = tokenize(norm);
  return { norm, padded: ` ${norm} `, tokens, stems: tokens.map((t) => stemArabicToken(t)) };
}

function categoryLexicons(groups: string[][]): [string, Lexicon][] {
  return Object.entries(CATEGORY_WORDS).map(([category, words]) => {
    const base = words.split("|").map((w) => normalizeText(w));
    const extra = groups.filter((g) => g.some((t) => base.includes(t))).flat();
    return [category, new Lexicon([...base, ...extra])];
  });
}

function parseBudget(norm: string): { max?: number; min?: number; bare?: number } {
  const num = "(\\d+(?:[.,]\\d+)?)";
  const out: { max?: number; min?: number; bare?: number } = {};
  const n = (s: string) => Number(s.replace(",", "."));
  const range = norm.match(new RegExp(`(?:between|from|بين|من)\\s*${num}\\s*(?:and|to|-|الى|و|لين)\\s*${num}`));
  if (range) return { min: n(range[1]), max: n(range[2]) };
  const max = norm.match(new RegExp(`(?:under|below|less than|max|maximum|up to|within|not more than|no more than|budget(?: of| is|:)?|around|about|approx|اقل من|تحت|بحدود|حدود|في حدود|ميزانيتي|ميزانيه|الميزانيه|لين|ما يزيد عن|ما تزيد عن|لا يزيد عن|تقريبا|حوالي)\\s*(?:is\\s*|of\\s*)?${num}`));
  if (max) out.max = n(max[1]);
  const min = norm.match(new RegExp(`(?:over|above|more than|at least|minimum|اكثر من|فوق|على الاقل)\\s*${num}`));
  if (min) out.min = n(min[1]);
  if (out.max === undefined && out.min === undefined) {
    const cur = norm.match(new RegExp(`${num}\\s*(?:omr|rial|rials|riyal|riyals|ro|r\\.o|ريال|ريالات|ر\\.ع|aed|sar|dirham|درهم)`));
    if (cur) out.max = n(cur[1]);
  }
  const bare = norm.match(/^\D{0,12}(\d+(?:[.,]\d+)?)\D{0,12}$/);
  if (bare) out.bare = n(bare[1]);
  return out;
}

function parseDate(a: Analysed, timezone: string): string | undefined {
  const now = DateTime.now().setZone(timezone);
  if (lex("day after tomorrow|بعد بكره|بعد بكرا|بعد باكر|بعد غد").has(a)) return now.plus({ days: 2 }).toISODate()!;
  if (lex("tomorrow|tmrw|بكره|بكرا|باكر|غدا|غدًا|بكرة").has(a)) return now.plus({ days: 1 }).toISODate()!;
  if (lex("today|tonight|now|this evening|this afternoon|asap|اليوم|الليله|الحين|هالحين|اليوم المغرب").has(a)) return now.toISODate()!;
  for (const [l, weekday] of WEEKDAYS) {
    if (l.has(a)) {
      let d = now.plus({ days: 1 });
      while (d.weekday !== weekday) d = d.plus({ days: 1 });
      return d.toISODate()!;
    }
  }
  const iso = a.padded.match(/(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (iso) return DateTime.fromObject({ year: +iso[1], month: +iso[2], day: +iso[3] }).toISODate() ?? undefined;
  const dm = a.padded.match(/\s(\d{1,2})[/.](\d{1,2})(?:[/.](\d{2,4}))?\s/);
  if (dm && +dm[2] >= 1 && +dm[2] <= 12 && +dm[1] <= 31) {
    let d = DateTime.fromObject({ year: dm[3] ? (+dm[3] < 100 ? 2000 + +dm[3] : +dm[3]) : now.year, month: +dm[2], day: +dm[1] }, { zone: timezone });
    if (d.isValid && !dm[3] && d < now.startOf("day")) d = d.plus({ years: 1 });
    return d.isValid ? d.toISODate()! : undefined;
  }
  return undefined;
}

/** Counts the distinctive words of a product name that appear in the message. */
function nameMatch(a: { tokens: string[]; stems: string[] }, name: string): { hits: number; total: number; generic: number } {
  const msg = new Set([...a.tokens, ...a.stems]);
  const all = tokenize(name).map((t) => stemArabicToken(t)).filter((t) => t.length > 1 || /^\d+$/.test(t));
  const words = all.filter((t) => !/^\d+$/.test(t));
  let distinctive = words.filter((t) => !GENERIC_NAME_TOKENS.has(t));
  // Names made only of generic words ("Gift Card 50") are told apart by their number.
  if (distinctive.length === 0) {
    if (!words.every((t) => msg.has(t))) return { hits: 0, total: 1, generic: 0 };
    distinctive = all.filter((t) => /^\d+$/.test(t));
  }
  return { hits: distinctive.filter((t) => msg.has(t)).length, total: distinctive.length, generic: words.filter((t) => GENERIC_NAME_TOKENS.has(t) && msg.has(t)).length };
}

/**
 * Scores how clearly a message names one product. A score of 0.6 or more means the customer named it:
 * every distinctive word of the name is there, or three of at least four.
 * Lower scores above zero mean a loose hint ("the pearl one").
 */
export function mentionScore(a: { tokens: string[]; stems: string[] }, p: CatalogProduct): number {
  let best = 0;
  for (const name of [p.name, p.nameAr]) {
    const m = nameMatch(a, name);
    if (m.total === 0 || m.hits === 0) continue;
    const ratio = m.hits / m.total;
    const named = ratio === 1 ? m.total >= 2 || m.generic > 0 : ratio >= 0.75 && m.hits >= 3;
    const score = named ? ratio + m.hits * 0.05 + (m.generic > 0 ? 0.1 : 0) : ratio * 0.4;
    if (score > best) best = score;
  }
  return best;
}

/** Loose reference to one of a few products the customer just saw, for example "the pearl one". */
export function looseMention(n: Nlu, candidates: CatalogProduct[]): CatalogProduct | null {
  const a = { tokens: n.tokens, stems: n.tokens.map((t) => stemArabicToken(t)) };
  const scored = candidates.map((p) => ({ p, score: mentionScore(a, p) })).filter((x) => x.score > 0).sort((x, y) => y.score - x.score);
  if (scored.length === 0) return null;
  if (scored.length > 1 && scored[0].score - scored[1].score < 0.05) return null;
  return scored[0].p;
}

export function analyse(text: string, ctx: NluContext): Nlu {
  const raw = toAsciiDigits(text ?? "").trim();
  const a = analysed(raw);
  const is = Object.fromEntries(Object.entries(L).map(([k, l]) => [k, l.has(a)])) as Nlu["is"];
  const find = (table: [string, Lexicon][]) => table.find(([, l]) => l.has(a))?.[0];

  const budget = parseBudget(a.norm);
  let occasion = find(OCCASIONS);
  const recipient = find(RECIPIENTS);
  if (!occasion && recipient === "mother" && L.search.has(a) === false && /mother'?s day|عيد الام/.test(a.norm)) occasion = "mother";
  const category = find(categoryLexicons(ctx.synonymGroups));
  const color = find(COLORS);
  let material = find(MATERIALS);
  if (material && color === material) material = undefined;

  let quantity = QTY_WORDS.find(([l]) => l.has(a))?.[1];
  const qtyNum = a.padded.match(/\s(?:x\s?)?(\d{1,2})\s?(?:x|pcs|pieces|piece|حبات|حبه|قطع|قطعه)\s/) ?? a.padded.match(/\s(\d{1,2})\s(?:bracelets|rings|necklaces|boxes|bouquets|اساور|خواتم|قلايد|باقات)\s/);
  if (qtyNum) quantity = Number(qtyNum[1]);

  let ordinal = ORDINALS.find(([l]) => l.has(a))?.[1];
  const numRef = a.padded.match(/\s(?:number|no|option|#|رقم|خيار)\s?#?(\d)\s/);
  if (numRef) ordinal = Number(numRef[1]);

  const couponMatch = raw.match(/\b([A-Z]{3,8}-[A-Z0-9]{4,10})\b/) ?? raw.match(/(?:code|coupon|promo|كود|الكود|كوبون)\s*[:：]?\s*([A-Za-z0-9-]{4,20})/i);
  const orderRef = raw.match(/\bS\d{4,7}\b/i)?.[0]?.toUpperCase();
  const email = raw.match(/[\w.+-]+@[\w-]+\.[\w.-]+/)?.[0];
  const phoneRaw = raw.match(/(?:\+|00)?\d[\d\s-]{6,15}\d/)?.[0];
  const phone = phoneRaw ? normalizePhone(phoneRaw, ctx.region) ?? undefined : undefined;
  const nameFound = raw.match(/(?:my name is|i am|i'm|this is|name:|اسمي|انا اسمي|الاسم)\s+([\p{L}][\p{L}\s'-]{1,40})/iu);
  const size = a.padded.match(/\s(?:size|مقاس|قياس)\s?([a-z]|\d{1,2})\s/)?.[1] ?? a.padded.match(/\s(small|medium|large|صغير|وسط|كبير)\s/)?.[1];

  const scored = ctx.products
    .map((p) => ({ p, score: mentionScore(a, p) }))
    .filter((x) => x.score >= 0.6)
    .sort((x, y) => y.score - x.score);
  const top = scored[0]?.score ?? 0;
  let productMentions = scored.filter((x) => x.score >= top - 0.15).map((x) => x.p);

  const questions: QuestionType[] = [];
  if (L.qMaterial.has(a)) questions.push("material");
  if (L.qSize.has(a)) questions.push("size");
  if (L.qColor.has(a) && !color) questions.push("color");
  if (L.qStock.has(a)) questions.push("stock");
  if (L.qDetails.has(a)) questions.push("details");
  if (L.qPrice.has(a) && budget.max === undefined) questions.push("price");
  // "is it silver?" names a material inside a yes or no question.
  const metal = material ?? (color && ["gold", "silver", "rose gold"].includes(color) ? color : undefined);
  const yesNo = /^(is|are|does|was|هل)\s/.test(a.norm) || (/[?؟]/.test(raw) && /\s(is it|is this|is that|are they|هو|هي)\s/.test(a.padded));
  if (yesNo && metal && !questions.includes("material") && !is.search && !is.buy) questions.unshift("material");
  const question: QuestionType | null = questions[0] ?? null;
  const askedMaterial = questions.includes("material") ? metal : undefined;

  // "I'll take the turquoise bracelet": a partial name plus the product type is enough when exactly one product fits.
  if (productMentions.length === 0 && (is.buy || is.remove || questions.length > 0)) {
    const partial = ctx.products
      .map((p) => ({ p, m: [p.name, p.nameAr].map((name) => nameMatch(a, name)).sort((x, y) => y.hits - x.hits)[0] }))
      .filter((x) => x.m.hits > 0 && x.m.generic > 0)
      .sort((x, y) => y.m.hits - x.m.hits);
    if (partial.length === 1 || (partial.length > 1 && partial[0].m.hits > partial[1].m.hits)) productMentions = [partial[0].p];
  }

  if (!is.buy && productMentions.length === 1 && questions.length === 0 && !/[?؟]/.test(raw) && /\s(ابي|ابغى|ابغي|ابا|اريد|ودي|بغيت)\s/.test(a.padded) && !/\s(عندكم|عندك)\s/.test(a.padded)) is.buy = true;
  if (is.tooExpensive && /(^|\s)(يا\s+)?(الغالي|الغاليه|غاليتي|الغالين)(\s|$)/.test(a.norm) && !/(سعر|واجد|مره|جدا|غالي عل)/.test(a.norm)) is.tooExpensive = false;
  // "Is delivery to Seeb more expensive?" asks about the delivery fee, it is not a complaint about product prices.
  if (is.tooExpensive && is.delivery) is.tooExpensive = false;

  const negative = is.complaint || is.damaged || is.refund || is.paymentProblem || /!{3,}/.test(raw) || (raw.length > 12 && raw === raw.toUpperCase() && /[A-Z]{6,}/.test(raw));
  const sentiment: Sentiment = negative ? "negative" : is.thanks || is.positive ? "positive" : "neutral";

  return {
    lang: detectLanguage(raw),
    text: raw,
    norm: a.norm,
    tokens: a.tokens,
    is,
    sentiment,
    budgetMax: budget.max,
    budgetMin: budget.min,
    bareNumber: budget.bare,
    category,
    occasion,
    recipient,
    color,
    material,
    quantity,
    ordinal,
    date: parseDate(a, ctx.timezone),
    zone: matchZone(raw, ctx.zones),
    couponCode: couponMatch?.[1]?.toUpperCase(),
    orderRef,
    phone,
    email,
    name: nameFound?.[1]?.trim(),
    sizeMention: size,
    question,
    questions,
    askedMaterial,
    pronoun: PRONOUNS.has(a),
    productMentions,
    wordCount: a.tokens.length,
  };
}

/** True when the message is an opt-out keyword and nothing else (spec section 7.1 step 3). */
export function isOptOut(text: string): boolean {
  const norm = normalizeText(text);
  return ["stop", "unsubscribe", normalizeText("إيقاف"), normalizeText("الغاء"), normalizeText("إلغاء"), normalizeText("الغاء الاشتراك")].includes(norm);
}
