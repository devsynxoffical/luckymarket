import { calculateCartTool, checkDeliveryTool, createOrderTool, getOrderStatusTool } from "./cart.js";
import { getActiveOffersTool, getProductTool, getSimilarProductsTool, searchProductsTool, sendProductImagesTool } from "./catalog.js";
import { getCustomerTool, handoverTool, recordObstacleTool, updateCustomerTool } from "./customer.js";
import type { ToolDef } from "./session.js";

export * from "./session.js";

/** Every tool the agent can call (spec section 7.2). */
export const ALL_TOOLS: ToolDef[] = [
  searchProductsTool,
  getProductTool,
  getSimilarProductsTool,
  getActiveOffersTool,
  calculateCartTool,
  checkDeliveryTool,
  getCustomerTool,
  updateCustomerTool,
  createOrderTool,
  getOrderStatusTool,
  sendProductImagesTool,
  handoverTool,
  recordObstacleTool,
];
