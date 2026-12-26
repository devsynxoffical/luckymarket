import { createHash } from "node:crypto";
import pino from "pino";
import type { Config } from "@vyro/core";

export type Logger = pino.Logger;

export function createLogger(cfg: Config): Logger {
  return pino({
    level: cfg.NODE_ENV === "test" ? "silent" : cfg.LOG_LEVEL,
    base: { service: "bot" },
    transport: cfg.isProd || cfg.NODE_ENV === "test" ? undefined : { target: "pino-pretty", options: { colorize: true, translateTime: "HH:MM:ss", ignore: "pid,hostname,service" } },
  });
}

/** In production, logs never carry full message text: a short hash and the length only. */
export function safeText(text: string | null | undefined, isProd: boolean): string {
  if (!text) return "";
  if (!isProd) return text.length > 200 ? `${text.slice(0, 200)}...` : text;
  return `[${text.length} chars #${createHash("sha256").update(text).digest("hex").slice(0, 8)}]`;
}
