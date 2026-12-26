/**
 * Chart colours. The categorical set (violet, orange, sky) and the sentiment set were checked
 * with a colour-vision-deficiency validator on a white surface: adjacent pairs stay distinguishable.
 * Sky and orange sit under 3:1 contrast, so every chart also ships a legend and a tooltip.
 */
export const CHART = {
  series: ["#7B3FF2", "#F47230", "#0EA5E9"],
  whatsapp: "#7B3FF2",
  webchat: "#F47230",
  instagram: "#0EA5E9",
  positive: "#12A150",
  neutral: "#A3A8B8",
  negative: "#E5484D",
  primary: "#7B3FF2",
  secondary: "#0EA5E9",
  grid: "#ECE9F6",
  axis: "#68688A",
} as const;
