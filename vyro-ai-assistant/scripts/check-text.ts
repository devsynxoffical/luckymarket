/**
 * Text rules of the project that a linter cannot see (spec section 2):
 *   1. No em dash anywhere: code, comments, UI text, docs.
 *   2. English and Arabic UI strings of the dashboard have exactly the same keys.
 *   3. No secret values in files that are committed.
 * Run by `pnpm lint`.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join, relative, resolve } from "node:path";
import { repoRoot } from "@vyro/core";

const root = repoRoot();
const SKIP_DIRS = new Set(["node_modules", ".next", "dist", ".git", "data", "backups", "baileys_auth", "playwright-report", "test-results"]);
const TEXT = new Set([".ts", ".tsx", ".js", ".mjs", ".cjs", ".json", ".md", ".css", ".html", ".yml", ".yaml", ".sh", ".sql", ".example", ""]);
const SKIP_FILES = new Set(["pnpm-lock.yaml", "eval-report.html", "catalog.json", ".env"]);
const problems: string[] = [];

function walk(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIRS.has(name) || SKIP_FILES.has(name)) continue;
    const full = join(dir, name);
    if (statSync(full).isDirectory()) walk(full, out);
    else if (TEXT.has(extname(name)) || name === "Caddyfile" || name === "Dockerfile") out.push(full);
  }
  return out;
}

const EM_DASH = String.fromCharCode(0x2014);
const SECRET = /(sk-ant-[A-Za-z0-9_-]{20,}|gsk_[A-Za-z0-9]{30,}|sk-[A-Za-z0-9]{32,}|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/;

for (const file of walk(root)) {
  const rel = relative(root, file);
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, i) => {
    if (line.includes(EM_DASH)) problems.push(`${rel}:${i + 1} contains an em dash`);
    if (SECRET.test(line)) problems.push(`${rel}:${i + 1} looks like a secret value`);
  });
}

function keys(obj: unknown, prefix = ""): string[] {
  if (!obj || typeof obj !== "object") return [prefix];
  return Object.entries(obj as Record<string, unknown>).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k));
}
const en = new Set(keys(JSON.parse(readFileSync(resolve(root, "apps/dashboard/messages/en.json"), "utf8"))));
const ar = new Set(keys(JSON.parse(readFileSync(resolve(root, "apps/dashboard/messages/ar.json"), "utf8"))));
for (const k of en) if (!ar.has(k)) problems.push(`apps/dashboard/messages/ar.json misses "${k}"`);
for (const k of ar) if (!en.has(k)) problems.push(`apps/dashboard/messages/en.json misses "${k}"`);

if (problems.length) {
  console.error(problems.slice(0, 60).join("\n"));
  console.error(`\n${problems.length} text problem(s).`);
  process.exit(1);
}
console.log(`Text rules OK: no em dashes, no secrets, ${en.size} UI strings in both languages.`);
