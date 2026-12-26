import type { Server as IoServer } from "socket.io";
import type { AdminSocketEvents, Config } from "@vyro/core";
import type { Db } from "@vyro/db";
import type { OdooClient } from "@vyro/odoo";
import type { ChannelAdapter } from "./channels/types.js";
import type { Logger } from "./logger.js";

/** Everything a service needs. Built once at start and passed around explicitly. */
export interface App {
  cfg: Config;
  db: Db;
  odoo: OdooClient;
  log: Logger;
  io: IoServer | null;
  channels: Map<string, ChannelAdapter>;
  /** Tunable behaviour. The eval runner and tests set the delays to zero. */
  runtime: {
    debounceMs: number;
    typingDelay: [number, number];
    automationGapMs: [number, number];
  };
  /** Draft instructions of "Test it" sessions, keyed by web chat session id. Never stored. */
  draftInstructions: Map<string, { text: string; language: "any" | "en" | "ar" }>;
}

export function emitAdmin<K extends keyof AdminSocketEvents>(app: App, event: K, payload: AdminSocketEvents[K]): void {
  app.io?.of("/admin").emit(event, payload);
}
