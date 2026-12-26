import type { Config } from "@vyro/core";
import { OdooClient } from "./client.js";

export * from "./client.js";
export * from "./models.js";

let shared: OdooClient | undefined;

/** One shared client per process, built from the validated env config. */
export function getOdoo(cfg: Config): OdooClient {
  if (!shared) shared = new OdooClient({ url: cfg.ODOO_URL, db: cfg.ODOO_DB, user: cfg.ODOO_USER, apiKey: cfg.ODOO_API_KEY });
  return shared;
}
