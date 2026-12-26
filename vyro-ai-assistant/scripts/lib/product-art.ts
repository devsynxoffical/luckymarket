/**
 * Generates royalty-free placeholder product images as SVG (rendered to PNG by the seed script).
 * Everything is drawn by code: no third party photos or brand assets are used.
 */
import type { ArtKind, CatalogItem } from "../sample-catalog.js";

const METALS = {
  gold: { base: "#D4AF37", light: "#F6E3A1", dark: "#A8842A" },
  silver: { base: "#C3C8D1", light: "#F2F4F7", dark: "#8E95A3" },
  rose: { base: "#E3A99B", light: "#F8D9D0", dark: "#B97D6E" },
};

const BACKDROPS: Record<string, [string, string]> = {
  Bracelets: ["#FBF4EC", "#F1E2D0"],
  Rings: ["#F4F1FB", "#E2DAF3"],
  Necklaces: ["#F0F6F8", "#D9E8EC"],
  Flowers: ["#FBF1F3", "#F3DDE2"],
  "Gift Cards": ["#F5F0FF", "#E3D6FB"],
};

function shade(hex: string, amount: number): string {
  const n = parseInt(hex.replace("#", ""), 16);
  const ch = (shift: number) => {
    const v = (n >> shift) & 0xff;
    const out = amount >= 0 ? v + (255 - v) * amount : v * (1 + amount);
    return Math.max(0, Math.min(255, Math.round(out)));
  };
  return `#${[16, 8, 0].map((s) => ch(s).toString(16).padStart(2, "0")).join("")}`;
}

function metalGradient(id: string, metal: keyof typeof METALS): string {
  const m = METALS[metal];
  return `<linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="${m.light}"/><stop offset="0.45" stop-color="${m.base}"/>
    <stop offset="0.75" stop-color="${m.dark}"/><stop offset="1" stop-color="${m.base}"/></linearGradient>`;
}

function gem(cx: number, cy: number, r: number, color: string): string {
  const light = shade(color, 0.55);
  const dark = shade(color, -0.25);
  return `<g>
    <polygon points="${cx - r},${cy - r * 0.25} ${cx - r * 0.55},${cy - r * 0.8} ${cx + r * 0.55},${cy - r * 0.8} ${cx + r},${cy - r * 0.25} ${cx},${cy + r}" fill="${color}" stroke="${dark}" stroke-width="3" stroke-linejoin="round"/>
    <polygon points="${cx - r * 0.55},${cy - r * 0.8} ${cx + r * 0.55},${cy - r * 0.8} ${cx + r * 0.3},${cy - r * 0.25} ${cx - r * 0.3},${cy - r * 0.25}" fill="${light}" opacity="0.9"/>
    <line x1="${cx - r}" y1="${cy - r * 0.25}" x2="${cx + r}" y2="${cy - r * 0.25}" stroke="${dark}" stroke-width="2" opacity="0.6"/>
  </g>`;
}

function rose(cx: number, cy: number, r: number, color: string): string {
  const dark = shade(color, -0.22);
  const light = shade(color, 0.25);
  return `<g>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}"/>
    <circle cx="${cx - r * 0.12}" cy="${cy - r * 0.12}" r="${r * 0.72}" fill="${light}" opacity="0.55"/>
    <path d="M ${cx - r * 0.55} ${cy + r * 0.1} A ${r * 0.6} ${r * 0.6} 0 0 1 ${cx + r * 0.5} ${cy - r * 0.2}" fill="none" stroke="${dark}" stroke-width="${r * 0.11}" stroke-linecap="round" opacity="0.7"/>
    <path d="M ${cx - r * 0.25} ${cy + r * 0.3} A ${r * 0.38} ${r * 0.38} 0 1 1 ${cx + r * 0.3} ${cy + r * 0.12}" fill="none" stroke="${dark}" stroke-width="${r * 0.1}" stroke-linecap="round" opacity="0.75"/>
    <circle cx="${cx + r * 0.03}" cy="${cy + r * 0.03}" r="${r * 0.14}" fill="${dark}" opacity="0.8"/>
  </g>`;
}

function heart(cx: number, cy: number, s: number, fill: string, stroke = "none", sw = 0): string {
  return `<path d="M ${cx} ${cy + s * 0.9} C ${cx - s * 1.5} ${cy - s * 0.1}, ${cx - s * 0.7} ${cy - s * 1.2}, ${cx} ${cy - s * 0.35} C ${cx + s * 0.7} ${cy - s * 1.2}, ${cx + s * 1.5} ${cy - s * 0.1}, ${cx} ${cy + s * 0.9} Z" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" stroke-linejoin="round"/>`;
}

function beadsOnEllipse(cx: number, cy: number, rx: number, ry: number, count: number, r: number, color: string, accentEvery = 0, accent = ""): string {
  let out = "";
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    const x = cx + Math.cos(a) * rx;
    const y = cy + Math.sin(a) * ry;
    const isAccent = accentEvery > 0 && i % accentEvery === 0;
    const c = isAccent ? accent : color;
    out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="${c}" stroke="${shade(c, -0.25)}" stroke-width="2"/>
      <circle cx="${(x - r * 0.3).toFixed(1)}" cy="${(y - r * 0.3).toFixed(1)}" r="${r * 0.28}" fill="#FFFFFF" opacity="0.65"/>`;
  }
  return out;
}

function draw(kind: ArtKind, item: CatalogItem): string {
  const metal = (item.art.metal ?? "gold") as keyof typeof METALS;
  const accent = item.art.accent ?? METALS[metal].base;
  const m = METALS[metal];
  switch (kind) {
    case "bracelet-chain":
      return `<ellipse cx="400" cy="410" rx="215" ry="150" fill="none" stroke="url(#metal)" stroke-width="14" stroke-dasharray="4 13" stroke-linecap="round"/>
        <ellipse cx="400" cy="410" rx="215" ry="150" fill="none" stroke="${m.dark}" stroke-width="3" opacity="0.35"/>
        ${item.name.includes("Heart") ? heart(400, 555, 34, "none", "url(#metal)", 11) : `<rect x="335" y="540" width="130" height="40" rx="12" fill="url(#metal)" stroke="${m.dark}" stroke-width="3"/>`}`;
    case "bracelet-bangle":
      return `<ellipse cx="400" cy="410" rx="220" ry="155" fill="none" stroke="url(#metal)" stroke-width="34"/>
        <ellipse cx="400" cy="410" rx="220" ry="155" fill="none" stroke="${m.light}" stroke-width="7" opacity="0.8" stroke-dasharray="260 1200" stroke-dashoffset="-140"/>
        <ellipse cx="400" cy="410" rx="203" ry="139" fill="none" stroke="${m.dark}" stroke-width="3" opacity="0.45"/>`;
    case "bracelet-beads":
      return `<ellipse cx="400" cy="410" rx="210" ry="148" fill="none" stroke="${m.dark}" stroke-width="3" opacity="0.5"/>
        ${beadsOnEllipse(400, 410, 210, 148, 26, 23, accent, 13, m.base)}`;
    case "bracelet-charm": {
      const charms = [150, 120, 90, 60, 30].map((deg, i) => {
        const a = (deg * Math.PI) / 180;
        const x = 400 + Math.cos(a) * 215;
        const y = 410 + Math.sin(a) * 150;
        const shapes = [
          heart(x, y + 46, 20, "url(#metal)", m.dark, 2),
          `<polygon points="${x},${y + 22} ${x + 9},${y + 42} ${x + 30},${y + 44} ${x + 14},${y + 58} ${x + 19},${y + 80} ${x},${y + 68} ${x - 19},${y + 80} ${x - 14},${y + 58} ${x - 30},${y + 44} ${x - 9},${y + 42}" fill="url(#metal)" stroke="${m.dark}" stroke-width="2"/>`,
          `<path d="M ${x + 12} ${y + 24} A 28 28 0 1 0 ${x + 12} ${y + 78} A 21 21 0 1 1 ${x + 12} ${y + 24} Z" fill="url(#metal)" stroke="${m.dark}" stroke-width="2"/>`,
          `<circle cx="${x}" cy="${y + 50}" r="22" fill="url(#metal)" stroke="${m.dark}" stroke-width="2"/><circle cx="${x}" cy="${y + 50}" r="8" fill="#FBF4EC"/>`,
          gem(x, y + 50, 22, "#F2B6C6"),
        ];
        return `<line x1="${x}" y1="${y}" x2="${x}" y2="${y + 24}" stroke="${m.dark}" stroke-width="3"/>${shapes[i]}`;
      });
      return `<ellipse cx="400" cy="410" rx="215" ry="150" fill="none" stroke="url(#metal)" stroke-width="13" stroke-dasharray="4 12" stroke-linecap="round"/>${charms.join("")}`;
    }
    case "ring-solitaire":
      return `<ellipse cx="400" cy="470" rx="150" ry="165" fill="none" stroke="url(#metal)" stroke-width="30"/>
        <ellipse cx="400" cy="470" rx="150" ry="165" fill="none" stroke="${m.light}" stroke-width="6" opacity="0.8" stroke-dasharray="200 900" stroke-dashoffset="-560"/>
        <rect x="362" y="262" width="76" height="40" rx="8" fill="url(#metal)" stroke="${m.dark}" stroke-width="3"/>
        ${accent.toUpperCase() === "#F6F0E8" ? `<circle cx="400" cy="232" r="56" fill="#FBF7F0" stroke="#D9CDBB" stroke-width="3"/><circle cx="382" cy="214" r="17" fill="#FFFFFF" opacity="0.9"/>` : gem(400, 228, 70, accent)}`;
    case "ring-band":
      return `<ellipse cx="400" cy="420" rx="170" ry="185" fill="none" stroke="url(#metal)" stroke-width="44"/>
        <ellipse cx="400" cy="420" rx="170" ry="185" fill="none" stroke="${m.light}" stroke-width="8" opacity="0.85" stroke-dasharray="230 1100" stroke-dashoffset="-640"/>
        <ellipse cx="400" cy="420" rx="148" ry="163" fill="none" stroke="${m.dark}" stroke-width="3" opacity="0.45"/>
        ${item.name.includes("Heart") ? heart(400, 232, 30, m.light, m.dark, 3) : ""}`;
    case "ring-stack":
      return (["gold", "silver", "rose"] as const)
        .map((mm, i) => {
          const y = 330 + i * 78;
          const c = item.name.includes("Infinity") ? METALS[metal] : METALS[mm];
          return `<ellipse cx="400" cy="${y}" rx="205" ry="70" fill="none" stroke="${c.base}" stroke-width="20"/>
            <ellipse cx="400" cy="${y}" rx="205" ry="70" fill="none" stroke="${c.light}" stroke-width="5" opacity="0.85" stroke-dasharray="180 900" stroke-dashoffset="-520"/>
            ${item.name.includes("Infinity") && i === 1 ? beadsOnEllipse(400, y - 68, 46, 6, 7, 9, "#EAF3FC") : ""}`;
        })
        .join("");
    case "necklace-pendant":
      return `<path d="M 170 150 C 190 470, 610 470, 630 150" fill="none" stroke="url(#metal)" stroke-width="9" stroke-dasharray="3 10" stroke-linecap="round"/>
        <line x1="400" y1="390" x2="400" y2="430" stroke="${m.dark}" stroke-width="5"/>
        ${
          item.name.includes("Heart")
            ? heart(400, 500, 62, "url(#metal)", m.dark, 3)
            : item.name.includes("Crescent")
              ? `<path d="M 430 430 A 75 75 0 1 0 430 580 A 56 56 0 1 1 430 430 Z" fill="url(#metal)" stroke="${m.dark}" stroke-width="3"/>${gem(455, 500, 20, "#EAF3FC")}`
              : item.name.includes("Evil Eye")
                ? `<circle cx="400" cy="500" r="66" fill="${accent}" stroke="url(#metal)" stroke-width="10"/><circle cx="400" cy="500" r="40" fill="#FFFFFF"/><circle cx="400" cy="500" r="24" fill="#7EC3F2"/><circle cx="400" cy="500" r="11" fill="#14142B"/>`
                : item.name.includes("Drop")
                  ? `<path d="M 400 430 C 340 520, 352 590, 400 590 C 448 590, 460 520, 400 430 Z" fill="${accent}" stroke="${m.dark}" stroke-width="3"/><path d="M 385 480 C 368 520, 372 555, 388 566" fill="none" stroke="#FFFFFF" stroke-width="7" stroke-linecap="round" opacity="0.8"/>`
                  : `<circle cx="400" cy="500" r="66" fill="url(#metal)" stroke="${m.dark}" stroke-width="3"/><circle cx="400" cy="500" r="52" fill="none" stroke="${m.light}" stroke-width="3" opacity="0.8"/><path d="M 378 528 L 400 468 L 422 528 M 387 508 L 413 508" fill="none" stroke="${m.dark}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`
        }`;
    case "necklace-name":
      return `<path d="M 170 150 C 185 400, 285 470, 300 478" fill="none" stroke="url(#metal)" stroke-width="9" stroke-dasharray="3 10" stroke-linecap="round"/>
        <path d="M 630 150 C 615 400, 515 470, 500 478" fill="none" stroke="url(#metal)" stroke-width="9" stroke-dasharray="3 10" stroke-linecap="round"/>
        <path d="M 296 490 C 320 440, 350 440, 352 486 C 354 520, 380 520, 384 480 C 388 440, 410 440, 414 486 C 418 530, 452 524, 452 486 C 452 452, 478 452, 504 486" fill="none" stroke="url(#metal)" stroke-width="15" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="372" cy="545" r="9" fill="url(#metal)"/><circle cx="436" cy="430" r="9" fill="url(#metal)"/><circle cx="462" cy="430" r="9" fill="url(#metal)"/>`;
    case "necklace-layered":
      return [0, 1, 2]
        .map((i) => `<path d="M ${190 + i * 14} 150 C ${200 + i * 20} ${430 + i * 75}, ${600 - i * 20} ${430 + i * 75}, ${610 - i * 14} 150" fill="none" stroke="url(#metal)" stroke-width="${8 + i}" stroke-dasharray="${i === 1 ? "12 7" : "3 10"}" stroke-linecap="round"/>`)
        .join("") + `<circle cx="400" cy="612" r="20" fill="url(#metal)" stroke="${m.dark}" stroke-width="3"/>`;
    case "necklace-pearl": {
      let out = "";
      for (let i = 0; i <= 26; i++) {
        const t = i / 26;
        const x = 170 * (1 - t) ** 3 + 3 * 190 * (1 - t) ** 2 * t + 3 * 610 * (1 - t) * t ** 2 + 630 * t ** 3;
        const y = 150 * (1 - t) ** 3 + 3 * 640 * (1 - t) ** 2 * t + 3 * 640 * (1 - t) * t ** 2 + 150 * t ** 3;
        out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="19" fill="#FBF7F0" stroke="#D9CDBB" stroke-width="2"/><circle cx="${(x - 6).toFixed(1)}" cy="${(y - 6).toFixed(1)}" r="6" fill="#FFFFFF"/>`;
      }
      return out;
    }
    case "flowers-box": {
      const bg = item.art.bg ?? "#2B2B33";
      const positions: [number, number, number][] = [
        [400, 300, 62], [300, 330, 56], [500, 330, 56], [345, 240, 50], [455, 240, 50], [400, 395, 54],
        [240, 395, 48], [560, 395, 48], [310, 425, 50], [490, 425, 50], [400, 205, 40], [260, 290, 40], [540, 290, 40],
      ];
      const second = item.name.includes("Eid") ? "#FBF7F1" : accent;
      return `<ellipse cx="400" cy="400" rx="255" ry="205" fill="${shade(bg, -0.12)}"/>
        <path d="M 150 420 L 180 640 Q 400 700 620 640 L 650 420 Z" fill="${bg}"/>
        <path d="M 150 420 Q 400 520 650 420" fill="none" stroke="${shade(bg, 0.25)}" stroke-width="6"/>
        ${item.name.includes("Chocolate") ? `<rect x="330" y="560" width="140" height="62" rx="10" fill="#3B2418" stroke="#D4AF37" stroke-width="3"/><circle cx="365" cy="591" r="13" fill="#6B4226"/><circle cx="400" cy="591" r="13" fill="#8B5A2B"/><circle cx="435" cy="591" r="13" fill="#6B4226"/>` : `<rect x="350" y="575" width="100" height="30" rx="15" fill="${shade(bg, 0.35)}" opacity="0.55"/>`}
        ${positions.map(([x, y, r], i) => rose(x, y, r, i % 3 === 1 ? second : accent)).join("")}`;
    }
    case "flowers-bouquet": {
      const wrap = item.art.bg ?? "#D9B38C";
      const mix = item.name.includes("Mixed") || item.name.includes("Baby");
      const palette = mix ? [accent, "#F6D365", "#FFFFFF", "#C9A7EB", accent] : [accent];
      const heads: [number, number, number][] = [
        [400, 250, 58], [305, 285, 52], [495, 285, 52], [350, 195, 46], [450, 195, 46], [400, 335, 50], [270, 215, 38], [530, 215, 38],
      ];
      const sunflower = item.name.includes("Sunflower");
      return `<path d="M 400 700 L 240 330 Q 400 400 560 330 Z" fill="${wrap}"/>
        <path d="M 400 700 L 300 360 Q 400 420 500 360 Z" fill="${shade(wrap, -0.1)}"/>
        <path d="M 250 300 Q 220 250 250 205" stroke="#5E9C5A" stroke-width="16" fill="none" stroke-linecap="round"/>
        <path d="M 550 300 Q 580 250 550 205" stroke="#5E9C5A" stroke-width="16" fill="none" stroke-linecap="round"/>
        ${heads
          .map(([x, y, r], i) =>
            sunflower
              ? `<circle cx="${x}" cy="${y}" r="${r}" fill="${accent}" stroke="#E09B14" stroke-width="5" stroke-dasharray="14 8"/><circle cx="${x}" cy="${y}" r="${r * 0.48}" fill="#6B4226"/>`
              : rose(x, y, r, palette[i % palette.length]),
          )
          .join("")}
        <path d="M 350 560 Q 400 590 450 560 L 444 590 Q 400 616 356 590 Z" fill="#FFFFFF" opacity="0.85"/>`;
    }
    case "flowers-orchid": {
      const pot = item.art.bg ?? "#C9B8A6";
      const bloom = (x: number, y: number, s: number) =>
        `<g>${[0, 72, 144, 216, 288]
          .map((d) => `<ellipse cx="${x}" cy="${y - s * 0.62}" rx="${s * 0.42}" ry="${s * 0.68}" fill="#FFFFFF" stroke="#E7DDE8" stroke-width="2" transform="rotate(${d} ${x} ${y})"/>`)
          .join("")}<circle cx="${x}" cy="${y}" r="${s * 0.22}" fill="#E6A7C8"/><circle cx="${x}" cy="${y}" r="${s * 0.09}" fill="#F5C542"/></g>`;
      return `<path d="M 380 590 C 360 430, 300 300, 250 170" fill="none" stroke="#5E8C4A" stroke-width="9" stroke-linecap="round"/>
        <path d="M 420 590 C 440 430, 500 320, 560 200" fill="none" stroke="#5E8C4A" stroke-width="9" stroke-linecap="round"/>
        <path d="M 400 600 C 300 560, 220 580, 170 620 C 240 640, 330 640, 400 615 Z" fill="#4E7F45"/>
        <path d="M 400 600 C 500 560, 580 580, 630 620 C 560 640, 470 640, 400 615 Z" fill="#5E9454"/>
        <path d="M 300 600 L 325 720 Q 400 745 475 720 L 500 600 Z" fill="${pot}"/>
        <rect x="285" y="585" width="230" height="34" rx="12" fill="${shade(pot, 0.2)}"/>
        ${bloom(250, 180, 62)}${bloom(300, 290, 56)}${bloom(340, 400, 46)}${bloom(555, 210, 60)}${bloom(505, 320, 52)}${bloom(465, 425, 44)}`;
    }
    case "giftcard":
      return `<g transform="rotate(-8 400 400)">
        <rect x="150" y="235" width="500" height="320" rx="30" fill="url(#brand)"/>
        <rect x="150" y="235" width="500" height="320" rx="30" fill="none" stroke="#FFFFFF" stroke-width="3" opacity="0.5"/>
        <rect x="365" y="235" width="46" height="320" fill="#FFFFFF" opacity="0.28"/>
        <rect x="150" y="372" width="500" height="46" fill="#FFFFFF" opacity="0.28"/>
        <path d="M 388 395 C 330 330, 300 360, 340 395 M 388 395 C 446 330, 476 360, 436 395" fill="none" stroke="#FFFFFF" stroke-width="12" stroke-linecap="round"/>
        <text x="610" y="525" text-anchor="end" font-family="DejaVu Sans, Arial, sans-serif" font-size="86" font-weight="700" fill="#FFFFFF">${accent}</text>
        <text x="190" y="300" font-family="DejaVu Sans, Arial, sans-serif" font-size="30" font-weight="700" fill="#FFFFFF" opacity="0.92" letter-spacing="4">GIFT CARD</text>
      </g>`;
  }
}

export function productSvg(item: CatalogItem): string {
  const [bg1, bg2] = BACKDROPS[item.category] ?? ["#FAFAFA", "#EEEEEE"];
  const metal = (item.art.metal ?? "gold") as keyof typeof METALS;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800" viewBox="0 0 800 800">
  <defs>
    <radialGradient id="bg" cx="0.5" cy="0.42" r="0.75"><stop offset="0" stop-color="${bg1}"/><stop offset="1" stop-color="${bg2}"/></radialGradient>
    ${metalGradient("metal", metal)}
    <linearGradient id="brand" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#D946EF"/><stop offset="0.5" stop-color="#8B5CF6"/><stop offset="1" stop-color="#38BDF8"/></linearGradient>
    <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="10" stdDeviation="12" flood-color="#14142B" flood-opacity="0.16"/></filter>
  </defs>
  <rect width="800" height="800" fill="url(#bg)"/>
  <ellipse cx="400" cy="690" rx="250" ry="26" fill="#14142B" opacity="0.07"/>
  <g filter="url(#soft)">${draw(item.art.kind, item)}</g>
</svg>`;
}
