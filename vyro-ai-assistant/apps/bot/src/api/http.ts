/** Small helpers shared by the REST routes: auth, role checks, async errors and the audit log. */
import { timingSafeEqual } from "node:crypto";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import { z } from "zod";
import { internalApiToken, type Role } from "@vyro/core";
import { auditLog } from "@vyro/db";
import type { App } from "../context.js";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export interface Staff {
  id: string | null;
  role: Role;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      staff?: Staff;
    }
  }
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

/** Every API route needs the server to server token. Browsers never hold it. */
export function requireInternal(app: App): RequestHandler {
  const expected = Buffer.from(internalApiToken(app.cfg.AUTH_SECRET));
  return (req, _res, next) => {
    const given = Buffer.from((req.headers.authorization ?? "").replace(/^Bearer\s+/i, ""));
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return next(new HttpError(401, "Not authorised"));
    const id = req.headers["x-user-id"];
    req.staff = { id: isUuid(id) ? id : null, role: req.headers["x-user-role"] === "admin" ? "admin" : "agent" };
    next();
  };
}

export const adminOnly: RequestHandler = (req, _res, next) => {
  if (req.staff?.role !== "admin") return next(new HttpError(403, "Only an admin can do this"));
  next();
};

/** Wraps an async handler: the returned value is sent as JSON, thrown errors go to the error handler. */
export function h(fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler {
  return (req, res, next) => {
    fn(req, res)
      .then((body) => {
        if (!res.headersSent) res.json(body);
      })
      .catch(next);
  };
}

export function parse<T extends z.ZodTypeAny>(schema: T, data: unknown): z.infer<T> {
  const r = schema.safeParse(data ?? {});
  if (!r.success) {
    const first = r.error.issues[0];
    throw new HttpError(400, `${first.path.join(".") || "body"}: ${first.message}`);
  }
  return r.data;
}

export function idParam(req: Request, name = "id"): string {
  const id = req.params[name];
  if (!isUuid(id)) throw new HttpError(404, "Not found");
  return id;
}

/** Every staff action is written to the audit log (spec section 15). */
export async function audit(app: App, req: Request, action: string, target: string | null = null, data: unknown = null): Promise<void> {
  try {
    await app.db.insert(auditLog).values({ userId: req.staff?.id ?? null, action, target, dataJson: data });
  } catch (err) {
    app.log.warn({ err: (err as Error).message, action }, "Audit log write failed");
  }
}

export function errorHandler(app: App) {
  return (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    if ((err as { type?: string }).type === "entity.too.large") return res.status(413).json({ error: "The request is too large" });
    if (err instanceof SyntaxError) return res.status(400).json({ error: "Invalid JSON" });
    app.log.error({ err: (err as Error).message, stack: (err as Error).stack }, "API error");
    res.status(500).json({ error: "Something went wrong on the server. Please try again." });
  };
}
