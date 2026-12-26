import type { Config } from "tailwindcss";
import animate from "tailwindcss-animate";

const withAlpha = (v: string) => `rgb(var(${v}) / <alpha-value>)`;

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        canvas: withAlpha("--canvas"),
        surface: withAlpha("--surface"),
        ink: withAlpha("--ink"),
        subtle: withAlpha("--subtle"),
        line: withAlpha("--line"),
        primary: withAlpha("--primary"),
        good: withAlpha("--good"),
        warn: withAlpha("--warn"),
        bad: withAlpha("--bad"),
      },
      fontFamily: {
        sans: ["var(--font-body)"],
        display: ["var(--font-display)"],
      },
      borderRadius: { xl: "0.875rem", "2xl": "1.125rem", "3xl": "1.5rem" },
      boxShadow: {
        card: "0 1px 2px rgb(20 20 43 / 0.04), 0 8px 24px -12px rgb(76 29 149 / 0.12)",
        pop: "0 12px 40px -12px rgb(76 29 149 / 0.28), 0 2px 6px rgb(20 20 43 / 0.06)",
      },
      backgroundImage: { brand: "var(--gradient)" },
      keyframes: {
        "fade-in": { from: { opacity: "0" }, to: { opacity: "1" } },
        "slide-up": { from: { opacity: "0", transform: "translateY(6px)" }, to: { opacity: "1", transform: "none" } },
      },
      animation: { "fade-in": "fade-in 160ms ease-out", "slide-up": "slide-up 200ms ease-out" },
    },
  },
  plugins: [animate],
};

export default config;
