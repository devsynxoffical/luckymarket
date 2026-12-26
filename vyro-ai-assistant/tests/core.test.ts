import { describe, expect, it } from "vitest";
import { detectLanguage, formatMoney, internalApiToken, maskPhone, normalizePhone, normalizeText, phoneToJid, roundMoney, signToken, stemArabicToken, toAsciiDigits, tokenize, verifyToken } from "@vyro/core";

describe("phone", () => {
  it("normalises Omani numbers to E.164", () => {
    expect(normalizePhone("91234567")).toBe("+96891234567");
    expect(normalizePhone("9123 4567")).toBe("+96891234567");
    expect(normalizePhone("+968 9123-4567")).toBe("+96891234567");
    expect(normalizePhone("0096891234567")).toBe("+96891234567");
    expect(normalizePhone("96891234567")).toBe("+96891234567");
  });
  it("reads Arabic digits", () => {
    expect(normalizePhone("٩١٢٣٤٥٦٧")).toBe("+96891234567");
  });
  it("keeps other countries when the code is given", () => {
    expect(normalizePhone("+971501234567")).toBe("+971501234567");
  });
  it("rejects what is not a phone number", () => {
    expect(normalizePhone("")).toBeNull();
    expect(normalizePhone(null)).toBeNull();
    expect(normalizePhone("hello")).toBeNull();
    expect(normalizePhone("123")).toBeNull();
  });
  it("builds a WhatsApp address and a masked form", () => {
    expect(phoneToJid("+96891234567")).toBe("96891234567@s.whatsapp.net");
    expect(maskPhone("+96891234567")).not.toContain("1234");
  });
});

describe("Arabic normalisation", () => {
  it("turns Arabic and Persian digits into ASCII digits", () => {
    expect(toAsciiDigits("١٥ ريال")).toBe("15 ريال");
    expect(toAsciiDigits("۲۵")).toBe("25");
  });
  it("unifies alef, ta marbuta and removes diacritics and tatweel", () => {
    expect(normalizeText("أسْوِرَة")).toBe(normalizeText("اسوره"));
    expect(normalizeText("إسوارة")).toBe("اسواره");
    expect(normalizeText("هديـــة")).toBe("هديه");
    expect(normalizeText("لأمي")).toBe("لامي");
  });
  it("lower-cases and strips punctuation in English", () => {
    expect(normalizeText("  Hello,  WORLD!! ")).toBe("hello world");
  });
  it("tokenises mixed text", () => {
    expect(tokenize("ابي ring ذهبي")).toEqual(["ابي", "ring", "ذهبي"]);
  });
  it("strips the article and plural endings", () => {
    expect(stemArabicToken("الخاتم")).toBe("خاتم");
    expect(stemArabicToken("والورد")).toBe("ورد");
  });
  it("detects the language of a message", () => {
    expect(detectLanguage("السلام عليكم")).toBe("ar");
    expect(detectLanguage("Hello there")).toBe("en");
    expect(detectLanguage("ابي iPhone cover")).toBe("en");
    expect(detectLanguage("ابي خاتم silver")).toBe("ar");
    expect(detectLanguage("123 ??")).toBeNull();
  });
});

describe("money", () => {
  it("uses three decimals for OMR", () => {
    expect(formatMoney(12, "OMR")).toBe("12.000 OMR");
    expect(formatMoney(8.5, "OMR")).toBe("8.500 OMR");
  });
  it("uses two decimals for most other currencies", () => {
    expect(formatMoney(12, "AED")).toBe("12.00 AED");
  });
  it("writes the Arabic currency name", () => {
    expect(formatMoney(18.5, "OMR", "ar")).toBe("18.500 ر.ع.");
  });
  it("rounds without floating point noise", () => {
    expect(roundMoney(0.1 + 0.2, "OMR")).toBe(0.3);
    expect(roundMoney(10.5 * 0.15, "OMR")).toBe(1.575);
    expect(roundMoney(1.005, "AED")).toBe(1.01);
  });
});

describe("tokens between dashboard and bot", () => {
  const secret = "test-secret-with-enough-length-1234567890";
  it("derives a stable internal token that does not reveal the secret", () => {
    expect(internalApiToken(secret)).toBe(internalApiToken(secret));
    expect(internalApiToken(secret)).not.toContain(secret);
    expect(internalApiToken(secret)).not.toBe(internalApiToken(`${secret}x`));
  });
  it("accepts its own signed tokens and rejects changed or expired ones", () => {
    const token = signToken({ sub: "u1", role: "admin" }, secret, 60);
    expect(verifyToken(token, secret)?.sub).toBe("u1");
    expect(verifyToken(token, `${secret}x`)).toBeNull();
    expect(verifyToken(`${token}a`, secret)).toBeNull();
    expect(verifyToken(signToken({ sub: "u1", role: "admin" }, secret, -5), secret)).toBeNull();
    expect(verifyToken(undefined, secret)).toBeNull();
  });
});
