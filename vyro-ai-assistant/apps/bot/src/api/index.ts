import express, { Router } from "express";
import type { App } from "../context.js";
import { adminRoutes } from "./admin.js";
import { contentRoutes } from "./content.js";
import { conversationRoutes } from "./conversations.js";
import { errorHandler, HttpError, requireInternal } from "./http.js";

/** The REST API used by the dashboard server. Documented in docs/dashboard-api.md. */
export function apiRouter(app: App): Router {
  const r = Router();
  r.use(express.json({ limit: "1mb" }));
  r.use(requireInternal(app));
  r.use(adminRoutes(app));
  r.use(conversationRoutes(app));
  r.use(contentRoutes(app));
  r.use((_req, _res, next) => next(new HttpError(404, "Not found")));
  r.use(errorHandler(app));
  return r;
}
