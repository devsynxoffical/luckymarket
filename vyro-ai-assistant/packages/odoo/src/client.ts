/** Typed Odoo JSON-RPC client (`/jsonrpc`, `execute_kw`). Works with a password or an API key. */

export interface OdooClientOptions {
  url: string;
  db: string;
  user: string;
  apiKey: string;
  timeoutMs?: number;
  retries?: number;
}

export class OdooError extends Error {
  constructor(
    message: string,
    public readonly kind: "network" | "timeout" | "auth" | "odoo",
    public readonly detail?: unknown,
  ) {
    super(message);
    this.name = "OdooError";
  }
}

export type Domain = (string | [string, string, unknown])[];
type Kw = Record<string, unknown>;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export class OdooClient {
  private uid: number | null = null;
  private readonly timeoutMs: number;
  private readonly retries: number;
  readonly url: string;

  constructor(private readonly opts: OdooClientOptions) {
    this.url = opts.url.replace(/\/$/, "");
    this.timeoutMs = opts.timeoutMs ?? 8000;
    this.retries = opts.retries ?? 2;
  }

  private async rpc<T>(service: string, method: string, args: unknown[], timeoutMs = this.timeoutMs): Promise<T> {
    let lastError: OdooError | undefined;
    for (let attempt = 0; attempt <= this.retries; attempt++) {
      if (attempt > 0) await sleep(250 * 2 ** (attempt - 1));
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      try {
        const res = await fetch(`${this.url}/jsonrpc`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ jsonrpc: "2.0", method: "call", params: { service, method, args }, id: Date.now() }),
          signal: ctrl.signal,
        });
        if (!res.ok) {
          lastError = new OdooError(`Odoo HTTP ${res.status}`, "network");
          continue;
        }
        const json = (await res.json()) as { result?: T; error?: { message?: string; data?: { name?: string; message?: string } } };
        if (json.error) {
          const msg = json.error.data?.message || json.error.message || "Odoo error";
          const name = json.error.data?.name || "";
          // Serialisation failures and lock errors are safe to retry. Business errors are not.
          if (/could not serialize|could not obtain lock|current transaction is aborted|deadlock/i.test(msg)) {
            lastError = new OdooError(msg, "odoo", json.error);
            continue;
          }
          throw new OdooError(msg, /AccessDenied/.test(name) ? "auth" : "odoo", json.error);
        }
        return json.result as T;
      } catch (err) {
        if (err instanceof OdooError) throw err;
        const aborted = (err as Error).name === "AbortError";
        lastError = new OdooError(aborted ? `Odoo timeout after ${timeoutMs} ms` : `Odoo unreachable: ${(err as Error).message}`, aborted ? "timeout" : "network");
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError ?? new OdooError("Odoo request failed", "network");
  }

  async authenticate(): Promise<number> {
    if (this.uid) return this.uid;
    const uid = await this.rpc<number | false>("common", "authenticate", [this.opts.db, this.opts.user, this.opts.apiKey, {}]);
    if (!uid) throw new OdooError("Odoo login failed: check ODOO_DB, ODOO_USER and ODOO_API_KEY", "auth");
    this.uid = uid;
    return uid;
  }

  async version(): Promise<{ server_version: string }> {
    return this.rpc("common", "version", []);
  }

  /** Low level call: `model.method(*args, **kwargs)`. */
  async call<T = unknown>(model: string, method: string, args: unknown[] = [], kwargs: Kw = {}, timeoutMs?: number): Promise<T> {
    const uid = await this.authenticate();
    return this.rpc<T>("object", "execute_kw", [this.opts.db, uid, this.opts.apiKey, model, method, args, kwargs], timeoutMs);
  }

  searchRead<T = Record<string, unknown>>(
    model: string,
    domain: Domain,
    fields: string[],
    opts: { limit?: number; offset?: number; order?: string; context?: Kw } = {},
  ): Promise<T[]> {
    return this.call<T[]>(model, "search_read", [domain], { fields, ...opts });
  }

  search(model: string, domain: Domain, opts: { limit?: number; order?: string; context?: Kw } = {}): Promise<number[]> {
    return this.call<number[]>(model, "search", [domain], opts);
  }

  searchCount(model: string, domain: Domain): Promise<number> {
    return this.call<number>(model, "search_count", [domain]);
  }

  read<T = Record<string, unknown>>(model: string, ids: number[], fields: string[], context?: Kw): Promise<T[]> {
    if (ids.length === 0) return Promise.resolve([]);
    return this.call<T[]>(model, "read", [ids], context ? { fields, context } : { fields });
  }

  async create(model: string, values: Kw, context?: Kw): Promise<number> {
    const res = await this.call<number | number[]>(model, "create", [values], context ? { context } : {});
    return Array.isArray(res) ? res[0] : res;
  }

  createMany(model: string, values: Kw[], context?: Kw): Promise<number[]> {
    return this.call<number[]>(model, "create", [values], context ? { context } : {});
  }

  write(model: string, ids: number[], values: Kw, context?: Kw): Promise<boolean> {
    return this.call<boolean>(model, "write", [ids, values], context ? { context } : {});
  }

  unlink(model: string, ids: number[]): Promise<boolean> {
    if (ids.length === 0) return Promise.resolve(true);
    return this.call<boolean>(model, "unlink", [ids]);
  }
}

/** Odoo returns many2one values as [id, "Name"] or false. */
export function m2oId(value: unknown): number | null {
  return Array.isArray(value) && typeof value[0] === "number" ? value[0] : typeof value === "number" ? value : null;
}

export function m2oName(value: unknown): string {
  return Array.isArray(value) && typeof value[1] === "string" ? value[1] : "";
}

/** Odoo returns false for empty strings and dates. */
export function str(value: unknown): string {
  return typeof value === "string" ? value : "";
}
