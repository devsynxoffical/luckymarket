import type { AutomationConfig, Branding, StoreFacts } from "@vyro/core";

export const SETTINGS_KEYS = {
  branding: "branding",
  storeFacts: "store_facts",
  staffAlertNumber: "staff_alert_number",
  languages: "languages",
  delivery: "delivery",
  automationBirthday: "automation_birthday",
  automationAbandonedCart: "automation_abandoned_cart",
  whatsappCounters: "whatsapp_counters",
} as const;

export interface DeliverySettings {
  /** Flat courier fee for jewellery and gifts outside the local delivery zones. */
  nationwideFee: number;
  nationwideEta: string;
  nationwideEtaAr: string;
}

export function defaultBranding(storeName: string): Branding {
  return { storeName, logoUrl: null, primaryColor: "#7B3FF2" };
}

export const DEFAULT_STORE_FACTS: StoreFacts = {
  workingHours: "Saturday to Thursday 9:00 to 21:00, Friday 16:00 to 21:00",
  workingHoursAr: "من السبت إلى الخميس 9:00 صباحاً إلى 9:00 مساءً، والجمعة من 4:00 عصراً إلى 9:00 مساءً",
  deliveryPolicy:
    "Flowers are delivered the same day inside our delivery areas when ordered before the cutoff time. Jewellery and gift cards ship everywhere in the country within 1 to 3 working days.",
  deliveryPolicyAr:
    "نوصل الورد في نفس اليوم داخل مناطق التوصيل إذا تم الطلب قبل وقت الإغلاق. المجوهرات وبطاقات الهدايا نوصلها لكل مناطق السلطنة خلال 1 إلى 3 أيام عمل.",
  returnPolicy:
    "Jewellery can be returned or exchanged within 7 days if unworn and in its original box. Flowers and personalised items cannot be returned.",
  returnPolicyAr:
    "يمكن استرجاع أو استبدال المجوهرات خلال 7 أيام إذا لم تستخدم وكانت في علبتها الأصلية. الورد والمنتجات المخصصة بالاسم لا تسترجع.",
  paymentMethods: "Payment is by card through the secure payment link we send in the chat.",
  paymentMethodsAr: "الدفع بالبطاقة عن طريق رابط الدفع الآمن الذي نرسله في المحادثة.",
  about: "A jewellery, flowers and gifts store.",
  aboutAr: "متجر مجوهرات وورد وهدايا.",
};

export const DEFAULT_DELIVERY: DeliverySettings = {
  nationwideFee: 2,
  nationwideEta: "1 to 3 working days",
  nationwideEtaAr: "من 1 إلى 3 أيام عمل",
};

export const DEFAULT_AUTOMATIONS: Record<"birthday" | "abandoned_cart", AutomationConfig> = {
  birthday: {
    job: "birthday",
    enabled: true,
    templateEn:
      "Happy birthday {name}! 🎂 A little gift from {store}: 10% off your next order with the code {code}, valid for 14 days. Wishing you a wonderful day.",
    templateAr:
      "كل عام وأنت بخير يا {name}! 🎂 هدية بسيطة من {store}: خصم 10% على طلبك القادم بالكود {code}، صالح لمدة 14 يوماً. نتمنى لك يوماً سعيداً.",
    sendTime: "10:00",
    delayHours: 0,
    maxAgeHours: 0,
    dailyLimit: 50,
  },
  abandoned_cart: {
    job: "abandoned_cart",
    enabled: true,
    templateEn:
      "Hi {name}, you left something lovely in your cart: {products}. Would you like me to help you complete the order? You can also continue here: {cart_link}",
    templateAr:
      "مرحباً {name}، تركت في سلتك: {products}. تحب أساعدك في إكمال الطلب؟ وتقدر تكمل من هنا: {cart_link}",
    sendTime: "",
    delayHours: 1,
    maxAgeHours: 24,
    dailyLimit: 50,
  },
};

export const DEFAULT_ZONES = [
  { nameEn: "Qurum", nameAr: "القرم", fee: 1.5, sameDayCutoff: "16:00", supported: true, aliases: ["qurm", "al qurum", "القرم"] },
  { nameEn: "Al Khuwair", nameAr: "الخوير", fee: 1.5, sameDayCutoff: "16:00", supported: true, aliases: ["khuwair", "alkhuwair", "khuwayr", "الخوير"] },
  { nameEn: "Bawshar", nameAr: "بوشر", fee: 2, sameDayCutoff: "15:00", supported: true, aliases: ["bausher", "bowsher", "bosher", "بوشر", "الغبرة", "ghubra", "ghubrah"] },
  { nameEn: "Muttrah", nameAr: "مطرح", fee: 2, sameDayCutoff: "15:00", supported: true, aliases: ["mutrah", "matrah", "مطرح", "ruwi", "روي"] },
  { nameEn: "Seeb", nameAr: "السيب", fee: 2.5, sameDayCutoff: "14:00", supported: true, aliases: ["al seeb", "as seeb", "sib", "السيب", "الموالح", "mawaleh", "al mouj", "الموج", "الحيل", "al hail"] },
  { nameEn: "Al Amerat", nameAr: "العامرات", fee: 3, sameDayCutoff: "13:00", supported: true, aliases: ["amerat", "amarat", "al amarat", "العامرات"] },
  { nameEn: "Salalah", nameAr: "صلالة", fee: 0, sameDayCutoff: "00:00", supported: false, aliases: ["salala", "صلاله", "ظفار", "dhofar"] },
  { nameEn: "Sohar", nameAr: "صحار", fee: 0, sameDayCutoff: "00:00", supported: false, aliases: ["suhar", "صحار"] },
  { nameEn: "Nizwa", nameAr: "نزوى", fee: 0, sameDayCutoff: "00:00", supported: false, aliases: ["nizwah", "nazwa", "نزوى", "نزوي"] },
];

export const DEFAULT_SYNONYMS: string[][] = [
  ["اسواره", "اسوارة", "سوار", "اساور", "أساور", "bracelet", "bracelets", "bangle", "bangles"],
  ["خاتم", "خواتم", "دبله", "دبلة", "ring", "rings"],
  ["قلادة", "قلاده", "سلسال", "سلسله", "سلسلة", "عقد", "عقود", "necklace", "necklaces", "chain", "pendant"],
  ["ورد", "ورود", "بوكيه", "باقة", "باقه", "زهور", "flowers", "flower", "bouquet", "roses", "rose"],
  ["بطاقة هدية", "بطاقه هديه", "قسيمة", "قسيمه", "كرت هدية", "gift card", "giftcard", "voucher"],
  ["ذهب", "ذهبي", "مطلي ذهب", "gold", "golden", "gold plated"],
  ["فضة", "فضه", "فضي", "silver"],
  ["لؤلؤ", "لولو", "pearl", "pearls"],
  ["كريستال", "crystal", "crystals"],
  ["احمر", "أحمر", "حمراء", "red"],
  ["ابيض", "أبيض", "بيضاء", "white"],
  ["وردي", "زهري", "pink"],
];

export const DEFAULT_FAQ = [
  {
    question: "Do you deliver on the same day?",
    answerEn: "Yes, flowers are delivered the same day inside our delivery areas when you order before the cutoff time of your area.",
    answerAr: "نعم، نوصل الورد في نفس اليوم داخل مناطق التوصيل إذا تم الطلب قبل وقت الإغلاق لمنطقتك.",
  },
  {
    question: "Can I pay cash on delivery?",
    answerEn: "Payment is by card through the secure payment link we send in this chat. We do not take cash on delivery at the moment.",
    answerAr: "الدفع يكون بالبطاقة عن طريق رابط الدفع الآمن اللي نرسله لك هنا. حالياً ما عندنا دفع عند الاستلام.",
  },
  {
    question: "Can I add a gift message or card?",
    answerEn: "Of course. Tell me the message and we will write it on a card and send it with your order, free of charge.",
    answerAr: "أكيد. اكتب لي الرسالة ونكتبها على بطاقة ونرسلها مع طلبك مجاناً.",
  },
  {
    question: "Is the jewellery covered by a warranty?",
    answerEn: "All our jewellery comes with a 6 month warranty against manufacturing defects.",
    answerAr: "كل مجوهراتنا عليها ضمان 6 أشهر ضد عيوب التصنيع.",
  },
];
