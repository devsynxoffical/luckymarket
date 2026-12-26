import { describe, expect, it } from "vitest";
import { allowed, extractProduct, parseRobots } from "../scripts/scrape-catalog.js";

describe("catalog scraper", () => {
  it("reads robots.txt rules for all robots and the sitemap lines", () => {
    const robots = parseRobots(["User-agent: Googlebot", "Disallow: /private", "", "User-agent: *", "Disallow: /cart", "Disallow: /*?sort=", "Disallow:", "Sitemap: https://shop.test/sitemap.xml"].join("\n"));
    expect(robots.disallow).toEqual(["/cart", "/*?sort="]);
    expect(robots.sitemaps).toEqual(["https://shop.test/sitemap.xml"]);
    expect(allowed("/products/ring", robots.disallow)).toBe(true);
    expect(allowed("/cart/add", robots.disallow)).toBe(false);
    expect(allowed("/products?sort=price", robots.disallow)).toBe(false);
  });

  it("extracts a product from schema.org data on the page", () => {
    const html = `<html><head><script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"BreadcrumbList"},{"@type":"Product","name":"Pearl Drop Necklace","description":"<p>Freshwater pearl on a fine chain.</p>","image":["/img/pearl.jpg"],"material":"925 silver","category":"Jewellery > Necklaces","offers":[{"@type":"Offer","price":"18.500","priceCurrency":"OMR","availability":"https://schema.org/InStock","size":"40 cm"},{"@type":"Offer","price":"19.500","priceCurrency":"OMR","availability":"https://schema.org/OutOfStock","size":"45 cm"}]}]}</script></head></html>`;
    const p = extractProduct(html, "https://shop.test/products/pearl-drop-necklace");
    expect(p).toMatchObject({
      name: "Pearl Drop Necklace",
      category: "Necklaces",
      price: 18.5,
      currency: "OMR",
      description: "Freshwater pearl on a fine chain.",
      material: "925 silver",
      stock: 10,
      imageUrl: "https://shop.test/img/pearl.jpg",
      variants: { attribute: "Size", values: ["40 cm", "45 cm"] },
    });
  });

  it("keeps Arabic names in the Arabic field and skips pages without a product or price", () => {
    const ar = extractProduct(`<script type="application/ld+json">{"@type":"Product","name":"سوار ذهبي","offers":{"price":12}}</script>`, "https://shop.test/p/1");
    expect(ar?.nameAr).toBe("سوار ذهبي");
    expect(ar?.name).toBe("");
    expect(ar?.category).toBe("Bracelets");
    expect(extractProduct("<html><body>About us</body></html>", "https://shop.test/about")).toBeNull();
    expect(extractProduct(`<script type="application/ld+json">{"@type":"Product","name":"No price"}</script>`, "https://shop.test/p/2")).toBeNull();
    expect(extractProduct(`<script type="application/ld+json">{broken</script>`, "https://shop.test/p/3")).toBeNull();
  });
});
