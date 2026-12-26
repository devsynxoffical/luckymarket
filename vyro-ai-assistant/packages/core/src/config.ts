import { existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";

/** Finds the monorepo root (the folder that holds pnpm-workspace.yaml). */
export function repoRoot(): string {
  let dir = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 8; i++) {
    if (existsSync(resolve(dir, "pnpm-workspace.yaml"))) return dir;
    dir = dirname(dir);
  }
  return process.cwd();
}

const bool = (def: boolean) =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined || v === "" ? def : ["1", "true", "yes", "on"].includes(v.toLowerCase())));

const DEV_AUTH_SECRET = "dev-only-secret-change-me-please";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  LOG_LEVEL: z.string().default("info"),

  APP_BASE_URL: z.string().default("http://localhost:3000"),
  WEBCHAT_BASE_URL: z.string().default("http://localhost:4000"),
  BOT_PORT: z.coerce.number().default(4000),
  /** Public URL of the bot service (web chat page, media files, websocket). */
  BOT_PUBLIC_URL: z.string().default("http://localhost:4000"),
  /** URL the dashboard server uses to reach the bot REST API. */
  BOT_INTERNAL_URL: z.string().default("http://localhost:4000"),

  STORE_NAME: z.string().default("Demo Store"),
  CURRENCY: z.string().default("OMR"),
  DEFAULT_PHONE_REGION: z.string().default("OM"),
  TIMEZONE: z.string().default("Asia/Muscat"),

  DATABASE_URL: z.string().default("postgres://vyro:vyro@localhost:5432/vyro_app"),
  AUTH_SECRET: z.string().min(16, "AUTH_SECRET must be at least 16 characters").default(DEV_AUTH_SECRET),

  ODOO_URL: z.string().default("http://localhost:8069"),
  /** Public base URL customers open for payment and cart links. Defaults to ODOO_URL. */
  ODOO_PUBLIC_URL: z.string().optional(),
  ODOO_DB: z.string().default("vyro"),
  ODOO_USER: z.string().default("admin"),
  ODOO_API_KEY: z.string().default("admin"),
  /** quotation: order waits for payment on the portal. confirm: order is confirmed at once. */
  ORDER_MODE: z.enum(["quotation", "confirm"]).default("quotation"),

  /**
   * auto: anthropic when ANTHROPIC_API_KEY is set, openai-compatible when AI_BASE_URL is set,
   * otherwise the built-in local engine that needs no key at all.
   */
  AI_PROVIDER: z.enum(["auto", "local", "anthropic", "openai-compatible"]).default("auto"),
  ANTHROPIC_API_KEY: z.string().optional(),
  AI_MODEL: z.string().default("claude-sonnet-5-5"),
  AI_MODEL_FAST: z.string().default("claude-haiku-5-5"),
  /** OpenAI-compatible endpoint, for example Groq free tier, OpenRouter free models or a local Ollama. */
  AI_BASE_URL: z.string().optional(),
  AI_API_KEY: z.string().optional(),
  AI_MAX_TOKENS: z.coerce.number().default(700),

  GROQ_API_KEY: z.string().optional(),
  WHISPER_MODEL: z.string().default("whisper-large-v3"),

  WHATSAPP_ENABLED: bool(false),
  WHATSAPP_AUTH_DIR: z.string().optional(),
  STAFF_ALERT_NUMBER: z.string().optional(),
  AUTOMATION_DAILY_LIMIT: z.coerce.number().default(50),
  /** Phone of the demo tester. Used by seed data (birthday today) and by "Run now for test customer". */
  DEMO_TEST_PHONE: z.string().optional(),

  ADMIN_EMAIL: z.string().default("admin@vyro.demo"),
  ADMIN_PASSWORD: z.string().default("vyro-demo-2026"),
  AGENT_EMAIL: z.string().default("agent@vyro.demo"),
  AGENT_PASSWORD: z.string().default("vyro-agent-2026"),

  DATA_DIR: z.string().optional(),
});

export type Config = z.infer<typeof envSchema> & {
  odooPublicUrl: string;
  dataDir: string;
  aiProvider: "local" | "anthropic" | "openai-compatible";
  isProd: boolean;
};

let cached: Config | undefined;

export function loadConfig(overrides: Record<string, string | undefined> = {}): Config {
  if (cached && Object.keys(overrides).length === 0) return cached;
  const root = repoRoot();
  const envFile = resolve(root, ".env");
  if (existsSync(envFile)) dotenv.config({ path: envFile, quiet: true } as dotenv.DotenvConfigOptions);
  const parsed = envSchema.safeParse({ ...process.env, ...overrides });
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid environment configuration:\n${lines}`);
  }
  const env = parsed.data;
  let aiProvider: Config["aiProvider"];
  if (env.AI_PROVIDER === "auto") {
    aiProvider = env.ANTHROPIC_API_KEY ? "anthropic" : env.AI_BASE_URL ? "openai-compatible" : "local";
  } else {
    aiProvider = env.AI_PROVIDER;
  }
  if (aiProvider === "anthropic" && !env.ANTHROPIC_API_KEY) {
    throw new Error("AI_PROVIDER=anthropic needs ANTHROPIC_API_KEY");
  }
  if (aiProvider === "openai-compatible" && !env.AI_BASE_URL) {
    throw new Error("AI_PROVIDER=openai-compatible needs AI_BASE_URL");
  }
  // The development secret is public knowledge. It is accepted on localhost only, never on a real address.
  if (env.NODE_ENV === "production" && env.AUTH_SECRET === DEV_AUTH_SECRET && !/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(env.APP_BASE_URL)) {
    throw new Error("AUTH_SECRET is still the development default. Set a long random value in .env before running on a public address.");
  }
  const cfg: Config = {
    ...env,
    odooPublicUrl: (env.ODOO_PUBLIC_URL || env.ODOO_URL).replace(/\/$/, ""),
    dataDir: env.DATA_DIR || resolve(root, "data"),
    aiProvider,
    isProd: env.NODE_ENV === "production",
  };
  if (Object.keys(overrides).length === 0) cached = cfg;
  return cfg;
}
