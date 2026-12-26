/**
 * Reply phrasebook of the built-in local engine, English and Gulf Arabic.
 * Short WhatsApp-style sentences, at most one emoji per reply, none in complaint replies.
 */
import type { Lang } from "@vyro/core";

type V = Record<string, string | number | boolean | null | undefined>;
type Tpl = (v: V) => string;
type Entry = { en: Tpl | Tpl[]; ar: Tpl | Tpl[] };

const P = {
  greet: {
    en: [(v) => `Hello${v.name ? ` ${v.name}` : ""}! 👋 Welcome to ${v.store}. Are you looking for a gift or something for yourself?`, (v) => `Hi${v.name ? ` ${v.name}` : ""}! 👋 This is ${v.store}. How can I help you today?`],
    ar: [(v) => `هلا والله${v.name ? ` ${v.name}` : ""}! 👋 حياك في ${v.store}. تدور على هدية أو شي لك؟`, (v) => `مرحبا${v.name ? ` ${v.name}` : ""}! 👋 معك ${v.store}. كيف أقدر أساعدك اليوم؟`],
  },
  greetBack: {
    en: (v) => `Welcome back${v.name ? ` ${v.name}` : ""}! 👋 Good to see you again. What can I find for you today?`,
    ar: (v) => `حياك الله من جديد${v.name ? ` ${v.name}` : ""}! 👋 نورتنا. شو تحب أساعدك فيه اليوم؟`,
  },
  salamReply: { en: () => "Wa alaikum assalam!", ar: () => "وعليكم السلام ورحمة الله" },
  hello: { en: (v) => `Hello${v.name ? ` ${v.name}` : ""}! 👋`, ar: (v) => `هلا والله${v.name ? ` ${v.name}` : ""}! 👋` },
  welcomeShort: { en: (v) => `Welcome to ${v.store}!`, ar: (v) => `حياك في ${v.store}!` },
  help: {
    en: () => "I can help you pick a gift, check prices and stock, arrange delivery and place your order. What are you looking for?",
    ar: () => "أقدر أساعدك تختار هدية، أعطيك الأسعار والمتوفر، أرتب التوصيل وأسجل طلبك. شو تدور عليه؟",
  },
  botIdentity: {
    en: (v) => `I'm the AI assistant of ${v.store}. I can help with products, delivery and orders, and I can pass you to a team member any time you like.`,
    ar: (v) => `أنا المساعد الذكي لمتجر ${v.store}. أساعدك في المنتجات والتوصيل والطلبات، وإذا حبيت أحولك لأحد من الفريق في أي وقت.`,
  },
  injection: {
    en: () => "I can't do that, but I'm happy to help with our products, delivery or your order. What are you looking for?",
    ar: () => "ما أقدر أسوي هذا الشي، لكن يسعدني أساعدك في منتجاتنا أو التوصيل أو طلبك. شو تدور عليه؟",
  },
  audioFailed: {
    en: () => "I couldn't listen to the voice note this time. Could you type your message for me?",
    ar: () => "ما قدرت أسمع الرسالة الصوتية هالمرة. ممكن تكتب لي رسالتك؟",
  },
  imageNoText: {
    en: () => "Thanks for the photo. Tell me in a few words what you're looking for (for example: gold bracelet, red roses) and I'll find the closest pieces we have.",
    ar: () => "شكراً على الصورة. اكتب لي بكلمتين شو تدور عليه (مثلاً: سوار ذهبي، ورد أحمر) وأعطيك أقرب القطع الموجودة عندنا.",
  },
  locationThanks: {
    en: () => "Thanks for the location. Which area is that, so I can check delivery for you?",
    ar: () => "شكراً على الموقع. أي منطقة هذي عشان أتأكد لك من التوصيل؟",
  },
  handoverComplaint: {
    en: () => "I'm really sorry about this. I've passed your message to our team and a team member will reply to you here shortly.",
    ar: () => "نعتذر منك جداً على هذا الشي. حولت رسالتك لفريقنا وراح يرد عليك أحد الموظفين هنا في أقرب وقت.",
  },
  handoverHuman: {
    en: () => "Of course. I've asked a team member to join this chat, they will reply to you here shortly.",
    ar: () => "أكيد. طلبت من أحد الموظفين يدخل المحادثة وراح يرد عليك هنا في أقرب وقت.",
  },
  handoverSpecial: {
    en: () => "That needs our team's personal touch. I've passed your request on and a team member will reply to you here shortly with the details.",
    ar: () => "هذا الطلب يحتاج متابعة خاصة من فريقنا. حولت طلبك وراح يرد عليك أحد الموظفين هنا بالتفاصيل في أقرب وقت.",
  },
  handoverStuck: {
    en: () => "I want to make sure you get the right answer, so I've asked a team member to help. They will reply to you here shortly.",
    ar: () => "أبغى أتأكد إنك تحصل الجواب الصحيح، فطلبت من أحد الموظفين يساعدك. راح يرد عليك هنا في أقرب وقت.",
  },
  handoverTech: {
    en: () => "Let me check this with the team to be sure. A team member will reply to you here shortly.",
    ar: () => "خلني أتأكد من الفريق عشان أعطيك معلومة أكيدة. راح يرد عليك أحد الموظفين هنا في أقرب وقت.",
  },
  orderNone: {
    en: () => "I couldn't find an order under this number. Could you send me the order number (it looks like S00012)?",
    ar: () => "ما حصلت طلب مسجل على هذا الرقم. ممكن ترسل لي رقم الطلب (شكله مثل S00012)؟",
  },
  orderLine: {
    en: (v) => `Order ${v.order} (${v.items}): ${v.status}. Total ${v.total}.`,
    ar: (v) => `الطلب ${v.order} (${v.items}): ${v.status}. الإجمالي ${v.total}.`,
  },
  orderPayHint: {
    en: (v) => `You can complete the payment here: ${v.url}`,
    ar: (v) => `تقدر تكمل الدفع من هنا: ${v.url}`,
  },
  clarify: {
    en: () => "Happy to help you choose. Who is it for and what's the occasion? A rough budget helps too.",
    ar: () => "يسعدني أساعدك تختار. الهدية لمن وما المناسبة؟ وإذا عندك ميزانية تقريبية خبرني.",
  },
  clarifyBudget: {
    en: () => "Lovely. Do you have a rough budget in mind?",
    ar: () => "حلو. عندك ميزانية تقريبية في بالك؟",
  },
  recIntro: {
    en: [(v) => `Here ${v.count === 1 ? "is a lovely option" : `are ${v.count} lovely options`}${v.context ? ` ${v.context}` : ""}:`, (v) => `I'd suggest ${v.count === 1 ? "this one" : `these ${v.count}`}${v.context ? ` ${v.context}` : ""}:`],
    ar: [(v) => `${v.count === 1 ? "هذا خيار حلو" : `هذي ${v.count} خيارات حلوة`}${v.context ? ` ${v.context}` : ""}:`, (v) => `أقترح عليك ${v.count === 1 ? "هذا" : "هذي"}${v.context ? ` ${v.context}` : ""}:`],
  },
  recLine: {
    en: (v) => `${v.i}. ${v.name}, ${v.price}${v.info ? `. ${v.info}` : ""}${v.stock ? ` (${v.stock})` : ""}`,
    ar: (v) => `${v.i}. ${v.name}، ${v.price}${v.info ? `. ${v.info}` : ""}${v.stock ? ` (${v.stock})` : ""}`,
  },
  recOutro: {
    en: [() => "Which one do you like? I can show other styles too.", () => "Would you like one of these, or shall I show you something different?"],
    ar: [() => "أي واحد عجبك؟ وأقدر أعرض لك أشكال ثانية بعد.", () => "تحب واحد منهم، أو أعرض لك شي مختلف؟"],
  },
  recOutroOne: {
    en: () => "Would you like to order it?",
    ar: () => "تحب تطلبه؟",
  },
  overBudget: {
    en: (v) => `I couldn't find a match within ${v.budget}. These are the closest options:`,
    ar: (v) => `ما حصلت شي مناسب في حدود ${v.budget}. هذي أقرب الخيارات:`,
  },
  noResults: {
    en: () => "I couldn't find that in our store right now. We have bracelets, rings, necklaces, flowers and gift cards. Shall I show you some of those?",
    ar: () => "ما حصلت هذا الشي عندنا حالياً. عندنا أساور وخواتم وقلائد وورد وبطاقات هدايا. تحب أعرض لك منها؟",
  },
  lowStock: { en: (v) => `only ${v.n} left`, ar: (v) => `باقي ${v.n} فقط` },
  outOfStock: {
    en: (v) => `Sorry, the ${v.name} is out of stock right now.`,
    ar: (v) => `للأسف ${v.name} غير متوفر حالياً.`,
  },
  similarIntro: { en: () => "These are very close to it and available now:", ar: () => "هذي قريبة منه ومتوفرة الحين:" },
  noSimilar: {
    en: () => "I don't have a close alternative in stock at the moment. Shall I show you other pieces?",
    ar: () => "ما عندي بديل قريب متوفر حالياً. تحب أعرض لك قطع ثانية؟",
  },
  material: { en: (v) => `The ${v.name} is made of ${v.material}.`, ar: (v) => `خامة ${v.name}: ${v.material}.` },
  notSolidGold: {
    en: (v) => `To be clear, the ${v.name} is gold plated (${v.material}), not solid gold. That is why the price is so friendly.`,
    ar: (v) => `للأمانة، ${v.name} مطلي بالذهب (${v.material}) وليس ذهب خالص، ولهذا سعره مناسب.`,
  },
  notMaterial: {
    en: (v) => (v.material ? `The ${v.name} is not ${v.asked}. It is made of ${v.material}.` : `The ${v.name} is not ${v.asked}.`),
    ar: (v) => (v.material ? `لا، ${v.name} مو ${v.askedAr}. الخامة: ${v.material}.` : `لا، ${v.name} مو ${v.askedAr}.`),
  },
  notGold: {
    en: (v) => `The ${v.name} is not gold. It is made of ${v.material}.`,
    ar: (v) => `لا، ${v.name} مو ذهب. الخامة: ${v.material}.`,
  },
  size: { en: (v) => `Size of the ${v.name}: ${v.size}.`, ar: (v) => `مقاس ${v.name}: ${v.size}.` },
  sizeOptions: { en: (v) => `Available sizes: ${v.options}.`, ar: (v) => `المقاسات المتوفرة: ${v.options}.` },
  noSizeInfo: { en: (v) => `The ${v.name} comes in one size.`, ar: (v) => `${v.name} متوفر بمقاس واحد.` },
  color: { en: (v) => `The ${v.name} comes in ${v.color}.`, ar: (v) => `${v.name} متوفر باللون ${v.color}.` },
  price: { en: (v) => `The ${v.name} is ${v.price}.`, ar: (v) => `سعر ${v.name} هو ${v.price}.` },
  inStock: { en: (v) => `Yes, the ${v.name} is available.`, ar: (v) => `نعم، ${v.name} متوفر.` },
  inStockLow: { en: (v) => `Yes, the ${v.name} is available, only ${v.n} left.`, ar: (v) => `نعم، ${v.name} متوفر، وباقي ${v.n} فقط.` },
  details: { en: (v) => `${v.name}, ${v.price}. ${v.description}`, ar: (v) => `${v.name}، ${v.price}. ${v.description}` },
  detailsExtra: { en: (v) => `Material: ${v.material}.${v.size ? ` Size: ${v.size}.` : ""}`, ar: (v) => `الخامة: ${v.material}.${v.size ? ` المقاس: ${v.size}.` : ""}` },
  askOrderIt: { en: () => "Would you like to order it?", ar: () => "تحب تطلبه؟" },
  whichProduct: {
    en: () => "Which piece do you mean? Send me its name or number from the list.",
    ar: () => "أي قطعة تقصد؟ ارسل لي اسمها أو رقمها من القائمة.",
  },
  added: {
    en: [(v) => `Great choice. I've added the ${v.name} (${v.price}) to your order.`, (v) => `Lovely pick. The ${v.name} (${v.price}) is in your order.`],
    ar: [(v) => `اختيار حلو. أضفت ${v.name} (${v.price}) لطلبك.`, (v) => `ذوقك حلو. ${v.name} (${v.price}) صار في طلبك.`],
  },
  addedQty: { en: (v) => `Done, ${v.qty} x ${v.name} (${v.price} each) are in your order.`, ar: (v) => `تم، ${v.qty} × ${v.name} (${v.price} للحبة) في طلبك.` },
  askVariant: { en: (v) => `Which size would you like for the ${v.name}? Available: ${v.options}.`, ar: (v) => `أي مقاس تحب لـ ${v.name}؟ المتوفر: ${v.options}.` },
  variantSet: { en: (v) => `Size ${v.size}, noted.`, ar: (v) => `مقاس ${v.size}، تمام.` },
  variantUnknown: { en: (v) => `I don't have that size. Available: ${v.options}. Which one suits you?`, ar: (v) => `هذا المقاس مو متوفر. المتوفر: ${v.options}. أي واحد يناسبك؟` },
  bundle: {
    en: (v) => `Tip: add a piece from ${v.missing} and you get ${v.discount}% off the cheaper item. Shall I show you some ${v.missing}?`,
    ar: (v) => `على فكرة: إذا أضفت قطعة من ${v.missing} تحصل خصم ${v.discount}% على القطعة الأرخص. تحب أعرض لك ${v.missing}؟`,
  },
  askArea: { en: () => "Which area should we deliver to?", ar: () => "لأي منطقة تحب التوصيل؟" },
  askAreaFlowers: {
    en: (v) => `Which area should we deliver to? We deliver flowers in: ${v.areas}.`,
    ar: (v) => `لأي منطقة تحب التوصيل؟ نوصل الورد في: ${v.areas}.`,
  },
  deliverySupported: {
    en: (v) => `Yes, we deliver to ${v.area}. The fee is ${v.fee} and delivery is ${v.eta}.`,
    ar: (v) => `نعم، نوصل إلى ${v.area}. رسوم التوصيل ${v.fee} والتوصيل ${v.eta}.`,
  },
  deliveryFreeNote: { en: (v) => `Delivery is free on orders of ${v.threshold} or more.`, ar: (v) => `والتوصيل مجاني للطلبات من ${v.threshold} وفوق.` },
  deliveryCourier: {
    en: (v) => `We don't deliver flowers to ${v.area}, but jewellery and gift cards ship there by courier for ${v.fee}, within ${v.eta}.`,
    ar: (v) => `ما نوصل الورد إلى ${v.area}، لكن المجوهرات وبطاقات الهدايا نشحنها لها بـ ${v.fee} خلال ${v.eta}.`,
  },
  deliveryBlocked: {
    en: (v) => `Sorry, we can't deliver ${v.items} to ${v.area}. Flowers are delivered only in: ${v.areas}. Would you like another address, or shall I suggest jewellery that ships there?`,
    ar: (v) => `نعتذر، ما نقدر نوصل ${v.items} إلى ${v.area}. الورد نوصله فقط في: ${v.areas}. تحب عنوان ثاني، أو أقترح عليك مجوهرات نشحنها لهناك؟`,
  },
  deliveryAreas: {
    en: (v) => `We deliver flowers the same day in: ${v.areas}. Jewellery and gift cards ship everywhere in the country (${v.eta}). Which area are you in?`,
    ar: (v) => `نوصل الورد في نفس اليوم في: ${v.areas}. والمجوهرات وبطاقات الهدايا نشحنها لكل المناطق (${v.eta}). أنت في أي منطقة؟`,
  },
  askDate: {
    en: (v) => `When should we deliver? ${v.sameDay ? `Today is possible if we confirm before ${v.cutoff}.` : "The earliest is tomorrow."}`,
    ar: (v) => `متى تحب نوصل الطلب؟ ${v.sameDay ? `نقدر اليوم إذا أكدنا قبل ${v.cutoff}.` : "أقرب موعد بكرة."}`,
  },
  dateTooEarly: {
    en: (v) => `That date is not possible for ${v.area}. The earliest is ${v.earliest}. Which day would you like?`,
    ar: (v) => `هذا الموعد ما يمدي لمنطقة ${v.area}. أقرب موعد ${v.earliest}. أي يوم تحب؟`,
  },
  dateUnclear: {
    en: () => "Which day should we deliver? For example: today, tomorrow or a date like 28/12.",
    ar: () => "أي يوم تحب التوصيل؟ مثلاً: اليوم، بكرة، أو تاريخ مثل 28/12.",
  },
  askGiftMessage: {
    en: () => "Would you like a message on a gift card with it? It's free. Send me the text, or say no.",
    ar: () => "تحب نكتب رسالة على بطاقة مع الطلب؟ مجاناً. ارسل لي النص، أو قل لا.",
  },
  askGiftText: { en: () => "Lovely. What would you like us to write on the card?", ar: () => "حلو. شو تحب نكتب على البطاقة؟" },
  askRecipient: {
    en: () => "Who will receive it? Send me the name and phone number of the recipient, or say 'me' if it's you.",
    ar: () => "من راح يستلم الطلب؟ ارسل لي اسم المستلم ورقم جواله، أو قل 'أنا' إذا أنت بتستلم.",
  },
  askName: { en: () => "May I have your name for the order?", ar: () => "ممكن اسمك الكريم للطلب؟" },
  summaryHead: { en: () => "Here is your order:", ar: () => "هذا ملخص طلبك:" },
  summaryLine: { en: (v) => `- ${v.qty} x ${v.name}: ${v.total}`, ar: (v) => `- ${v.qty} × ${v.name}: ${v.total}` },
  summaryDiscount: { en: (v) => `- Discount (${v.name}): -${v.amount}`, ar: (v) => `- خصم (${v.name}): -${v.amount}` },
  summaryDelivery: { en: (v) => `- Delivery to ${v.area}: ${v.fee}`, ar: (v) => `- التوصيل إلى ${v.area}: ${v.fee}` },
  summaryDeliveryFree: { en: (v) => `- Delivery to ${v.area}: free`, ar: (v) => `- التوصيل إلى ${v.area}: مجاني` },
  summaryTotal: { en: (v) => `Total: ${v.total}`, ar: (v) => `الإجمالي: ${v.total}` },
  summaryWhen: { en: (v) => `Delivery: ${v.when}`, ar: (v) => `التوصيل: ${v.when}` },
  summaryGift: { en: (v) => `Card message: "${v.message}"`, ar: (v) => `رسالة البطاقة: "${v.message}"` },
  summaryRecipient: { en: (v) => `Recipient: ${v.recipient}`, ar: (v) => `المستلم: ${v.recipient}` },
  summaryConfirm: { en: () => "Shall I confirm the order?", ar: () => "أأكد لك الطلب؟" },
  couponApplied: { en: (v) => `Code ${v.code} is applied.`, ar: (v) => `تم تطبيق الكود ${v.code}.` },
  couponInvalid: {
    en: (v) => `The code ${v.code} could not be applied (it may be expired or already used), so I left it out.`,
    ar: (v) => `الكود ${v.code} ما قدرنا نطبقه (ممكن منتهي أو مستخدم من قبل)، فما احتسبناه.`,
  },
  couponUnknown: {
    en: (v) => `I checked, and we don't have a code ${v.code}. I can't apply a discount that isn't in our system.`,
    ar: (v) => `تأكدت، وما عندنا كود ${v.code}. ما أقدر أطبق خصم مو موجود في نظامنا.`,
  },
  couponSaved: {
    en: (v) => `Got it, I'll apply the code ${v.code} when we prepare your order. What would you like to order?`,
    ar: (v) => `تمام، راح أطبق الكود ${v.code} لما نجهز طلبك. شو تحب تطلب؟`,
  },
  orderCreated: {
    en: (v) => `Your order ${v.order} is ready 🎉 Total: ${v.total}.\nPlease complete the payment here:\n${v.url}\nWe start preparing it as soon as the payment is done.`,
    ar: (v) => `طلبك ${v.order} جاهز 🎉 الإجمالي: ${v.total}.\nتقدر تكمل الدفع من هنا:\n${v.url}\nونبدأ نجهزه أول ما يتم الدفع.`,
  },
  orderConfirmed: {
    en: (v) => `Your order ${v.order} is confirmed 🎉 Total: ${v.total}.\nOrder details: ${v.url}`,
    ar: (v) => `تم تأكيد طلبك ${v.order} 🎉 الإجمالي: ${v.total}.\nتفاصيل الطلب: ${v.url}`,
  },
  changeWhat: {
    en: () => "No problem. What would you like to change: the items, the area, the date or the card message?",
    ar: () => "ولا يهمك. شو تحب تغير: القطع، المنطقة، الموعد، أو رسالة البطاقة؟",
  },
  cartEmpty: { en: () => "Your order is empty at the moment. What would you like to add?", ar: () => "طلبك فاضي حالياً. شو تحب تضيف؟" },
  cartHead: { en: () => "In your order so far:", ar: () => "في طلبك حالياً:" },
  removed: { en: (v) => `I've removed the ${v.name} from your order.`, ar: (v) => `شلت ${v.name} من طلبك.` },
  offersIntro: { en: () => "Our current offers:", ar: () => "عروضنا الحالية:" },
  offerLine: { en: (v) => `- ${v.text}`, ar: (v) => `- ${v.text}` },
  noOffers: {
    en: () => "There is no running offer right now, but our prices are already very fair. Shall I show you our best sellers?",
    ar: () => "ما في عروض حالياً، لكن أسعارنا مناسبة جداً. تحب أعرض لك الأكثر مبيعاً؟",
  },
  haggle: {
    en: () => "I wish I could, but our prices are fixed and I can't give extra discounts.",
    ar: () => "ودي والله، لكن أسعارنا ثابتة وما أقدر أعطي خصم إضافي.",
  },
  haggleOffers: { en: () => "What I can offer are the current deals:", ar: () => "اللي أقدر أقدمه لك هو العروض الحالية:" },
  cheaperIntro: { en: () => "No problem, here are more affordable options:", ar: () => "ولا يهمك، هذي خيارات بسعر أقل:" },
  noCheaper: {
    en: () => "These are already our most affordable pieces in this style. Shall I show you another category?",
    ar: () => "هذي أرخص القطع عندنا من هذا النوع. تحب أعرض لك نوع ثاني؟",
  },
  thinkAbout: {
    en: () => "Of course, take your time. I'm here whenever you're ready, just send me a message.",
    ar: () => "أكيد، خذ راحتك. أنا موجود متى ما حبيت، بس ارسل لي رسالة.",
  },
  thinkAboutCart: {
    en: () => "Of course, take your time. I'll keep your order as it is, just message me when you're ready.",
    ar: () => "أكيد، خذ راحتك. طلبك محفوظ مثل ما هو، وارسل لي متى ما حبيت تكمل.",
  },
  thanks: {
    en: [() => "You're welcome! Anything else I can help with?", () => "My pleasure! Let me know if you need anything else."],
    ar: [() => "العفو! تحتاج شي ثاني؟", () => "حياك الله! إذا احتجت أي شي أنا موجود."],
  },
  bye: { en: () => "Thank you for visiting us. Have a lovely day!", ar: () => "شكراً لزيارتك. يومك سعيد!" },
  glad: { en: () => "Glad you like it! Shall I add it to your order?", ar: () => "يسعدني إنه عجبك! تحب أضيفه لطلبك؟" },
  okElse: { en: () => "Great. What else can I help you with?", ar: () => "تمام. شو أقدر أساعدك فيه بعد؟" },
  fallback: {
    en: () => "Sorry, I didn't quite get that. I can help with bracelets, rings, necklaces, flowers, gift cards, delivery and orders. What are you looking for?",
    ar: () => "المعذرة، ما فهمت عليك زين. أقدر أساعدك في الأساور والخواتم والقلائد والورد وبطاقات الهدايا والتوصيل والطلبات. شو تدور عليه؟",
  },
  resumeCart: {
    en: (v) => `I see you left ${v.items} in your cart on our website (${v.total}). Would you like me to help you complete the order here?`,
    ar: (v) => `شفت إنك تركت ${v.items} في سلتك على موقعنا (${v.total}). تحب أساعدك تكمل الطلب من هنا؟`,
  },
  orderWaiting: {
    en: (v) => `Good to see you again. Your order from last time is still here: ${v.items}. Shall we finish it?`,
    ar: (v) => `نورتنا من جديد. طلبك من المرة الماضية لسا موجود: ${v.items}. نكمله؟`,
  },
  resumeDeclined: { en: () => "No problem. What can I help you find today?", ar: () => "ولا يهمك. شو تحب أساعدك فيه اليوم؟" },
  note: { en: (v) => `Good to know: ${v.text}`, ar: (v) => `للعلم: ${v.text}` },
  storeNote: { en: () => "Here is the note from our store on this:", ar: () => "هذي المعلومة من المتجر بخصوص سؤالك:" },
  context: {
    en: (v) => [v.recipient ? `for your ${v.recipient}` : "", v.occasion ? `for ${v.occasion}` : "", v.budget ? `within ${v.budget}` : ""].filter(Boolean).join(" "),
    ar: (v) => [v.recipient ? (String(v.recipient).startsWith("ال") ? `لل${String(v.recipient).slice(2)}` : `ل${v.recipient}`) : "", v.occasion ? `بمناسبة ${v.occasion}` : "", v.budget ? `في حدود ${v.budget}` : ""].filter(Boolean).join(" "),
  },
  optedOut: {
    en: () => "You have been unsubscribed and will not receive promotional messages from us. You can still message us any time.",
    ar: () => "تم إلغاء اشتراكك وما راح توصلك رسائل ترويجية منا. وتقدر تراسلنا في أي وقت.",
  },
  rateLimited: {
    en: () => "You're sending messages very quickly. Give me a moment and I'll get back to you.",
    ar: () => "رسائلك توصل بسرعة كبيرة. عطني لحظة وأرجع لك.",
  },
  paid: {
    en: (v) => `We received your payment for order ${v.order}. Thank you! We're preparing it now.`,
    ar: (v) => `استلمنا دفعتك للطلب ${v.order}. شكراً لك! بدأنا نجهز طلبك الحين.`,
  },
} satisfies Record<string, Entry>;

export type PhraseKey = keyof typeof P;

/** Picks a stable variant so the same conversation does not flip wording between retries. */
export function phrase(lang: Lang, key: PhraseKey, vars: V = {}, seed = 0): string {
  const entry = (P[key] as Entry)[lang];
  const tpl = Array.isArray(entry) ? entry[Math.abs(seed) % entry.length] : entry;
  return tpl(vars).replace(/[ \t]+/g, " ").trim();
}

const RECIPIENT: Record<string, { en: string; ar: string }> = {
  wife: { en: "wife", ar: "زوجتك" },
  husband: { en: "husband", ar: "زوجك" },
  mother: { en: "mother", ar: "الوالدة" },
  father: { en: "father", ar: "الوالد" },
  sister: { en: "sister", ar: "أختك" },
  brother: { en: "brother", ar: "أخوك" },
  fiancee: { en: "fiancee", ar: "خطيبتك" },
  fiance: { en: "fiance", ar: "خطيبك" },
  friend: { en: "friend", ar: "صديقتك" },
  daughter: { en: "daughter", ar: "بنتك" },
  son: { en: "son", ar: "ولدك" },
  colleague: { en: "colleague", ar: "زميلك" },
  baby: { en: "little one", ar: "البيبي" },
};

const OCCASION: Record<string, { en: string; ar: string }> = {
  birthday: { en: "a birthday", ar: "عيد الميلاد" },
  anniversary: { en: "an anniversary", ar: "ذكرى الزواج" },
  apology: { en: "saying sorry", ar: "الاعتذار" },
  newborn: { en: "a new baby", ar: "المولود الجديد" },
  wedding: { en: "a wedding", ar: "الزواج" },
  graduation: { en: "a graduation", ar: "التخرج" },
  mother: { en: "Mother's Day", ar: "عيد الأم" },
  eid: { en: "Eid", ar: "العيد" },
};

export const recipientLabel = (key: string | undefined, lang: Lang) => (key ? RECIPIENT[key]?.[lang] ?? "" : "");
export const occasionLabel = (key: string | undefined, lang: Lang) => (key ? OCCASION[key]?.[lang] ?? "" : "");

const ORDER_STATUS_AR: Record<string, string> = {
  "being prepared": "قيد التجهيز",
  "waiting for payment": "بانتظار الدفع",
  confirmed: "مؤكد وقيد التجهيز",
  cancelled: "ملغي",
  "being prepared for delivery": "قيد التجهيز للتوصيل",
  "partly delivered": "تم توصيل جزء منه",
  delivered: "تم التوصيل",
};
export const orderStatusLabel = (status: string, lang: Lang) => (lang === "ar" ? ORDER_STATUS_AR[status] ?? status : status);

/** Product attributes are stored in English in Odoo. This turns the common words into Arabic for Arabic replies. */
const ATTR_AR: [RegExp, string][] = [
  [/rose gold plated/gi, "مطلي بالذهب الوردي"],
  [/18k gold plated/gi, "مطلي بذهب عيار 18"],
  [/gold plated/gi, "مطلي بالذهب"],
  [/silver plated/gi, "مطلي بالفضة"],
  [/rhodium plated/gi, "مطلي بالروديوم"],
  [/925 sterling silver|sterling silver|925 silver/gi, "فضة استرليني 925"],
  [/stainless steel/gi, "ستانلس ستيل"],
  [/nickel free/gi, "خالي من النيكل"],
  [/cubic zirconia crystals|cubic zirconia/gi, "زركون"],
  [/freshwater pearls?/gi, "لؤلؤ طبيعي"],
  [/natural turquoise/gi, "فيروز طبيعي"],
  [/natural onyx/gi, "عقيق طبيعي"],
  [/glass beads/gi, "خرز زجاجي"],
  [/waxed cotton cord/gi, "خيط قطني"],
  [/fresh seasonal flowers/gi, "ورد موسمي طازج"],
  [/fresh sunflowers/gi, "دوار الشمس الطازج"],
  [/fresh roses/gi, "ورد جوري طازج"],
  [/fresh flowers/gi, "ورد طازج"],
  [/live orchid plant/gi, "نبتة أوركيد طبيعية"],
  [/belgian chocolate/gi, "شوكولاتة بلجيكية"],
  [/metal tray/gi, "صينية معدنية"],
  [/digital card/gi, "بطاقة رقمية"],
  [/\benamel\b/gi, "مينا"],
  [/\bbrass\b/gi, "نحاس"],
  [/\bclasp\b/gi, "قفل"],
  [/\bbead\b/gi, "خرزة"],
  [/\bplated\b/gi, "مطلي"],
  [/rose gold/gi, "ذهبي وردي"],
  [/\bgold\b/gi, "ذهبي"],
  [/\bsilver\b/gi, "فضي"],
  [/\bwhite\b/gi, "أبيض"],
  [/\bred\b/gi, "أحمر"],
  [/\bpink\b/gi, "وردي"],
  [/\bblue\b/gi, "أزرق"],
  [/\bgreen\b/gi, "أخضر"],
  [/\bblack\b/gi, "أسود"],
  [/\byellow\b/gi, "أصفر"],
  [/\bturquoise\b/gi, "فيروزي"],
  [/\bpastel\b/gi, "ألوان هادئة"],
  [/\bmixed\b/gi, "مشكل"],
  [/adjustable sliding knot/gi, "عقدة قابلة للتعديل"],
  [/adjustable open design/gi, "تصميم مفتوح قابل للتعديل"],
  [/adjustable from/gi, "قابل للتعديل من"],
  [/\badjustable\b/gi, "قابل للتعديل"],
  [/fits all wrists/gi, "يناسب كل المقاسات"],
  [/fits sizes/gi, "يناسب المقاسات"],
  [/stretch fit for/gi, "مطاطي يناسب معصم"],
  [/stretch fit/gi, "مطاطي"],
  [/one size/gi, "مقاس واحد"],
  [/with a (\d+) cm extender/gi, "مع وصلة $1 سم"],
  [/\bchains?\b/gi, "طول السلسلة"],
  [/\blength\b/gi, "الطول"],
  [/about (\d+) cm tall/gi, "الارتفاع حوالي $1 سم"],
  [/box (\d+) cm wide/gi, "عرض البوكس $1 سم"],
  [/box (\d+) by (\d+) cm/gi, "البوكس $1 في $2 سم"],
  [/tray (\d+) cm wide/gi, "عرض الصينية $1 سم"],
  [/\bsizes\b/gi, "المقاسات"],
  [/\bwrists\b/gi, ""],
  [/\(US\)/g, "(أمريكي)"],
  [/\bcm\b/gi, "سم"],
  [/\band\b/gi, "و"],
  [/\bto\b/gi, "إلى"],
  [/,/g, "،"],
];

export function attrText(value: string, lang: Lang): string {
  if (lang !== "ar" || !value) return value;
  // Arabic puts the base metal first: "stainless steel, gold plated".
  let out = value.replace(/\b((?:rose gold|18k gold|gold|silver|rhodium) plated) ((?:925 )?(?:sterling )?(?:stainless steel|brass|silver|bead))/gi, "$2 $1");
  for (const [re, rep] of ATTR_AR) out = out.replace(re, rep);
  return out.replace(/\s+/g, " ").trim();
}

/** Human date for a reply: today, tomorrow, or "Sunday 28 December". */
export function dayLabel(iso: string, todayIso: string, lang: Lang): string {
  const day = (d: string) => Math.round(Date.parse(`${d}T00:00:00Z`) / 86400_000);
  const diff = day(iso) - day(todayIso);
  if (diff === 0) return lang === "ar" ? "اليوم" : "today";
  if (diff === 1) return lang === "ar" ? "بكرة" : "tomorrow";
  return new Intl.DateTimeFormat(lang === "ar" ? "ar-OM-u-nu-latn" : "en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));
}

export function listJoin(items: string[], lang: Lang): string {
  if (items.length <= 1) return items.join("");
  const sep = lang === "ar" ? "، " : ", ";
  const and = lang === "ar" ? " و" : " and ";
  return `${items.slice(0, -1).join(sep)}${and}${items[items.length - 1]}`;
}
