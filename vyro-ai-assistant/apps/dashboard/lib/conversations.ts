import type { ConversationListItem } from "@vyro/core/browser";

export type ChatState = "bot" | "waiting" | "staff" | "closed";

/**
 * One state per chat for the UI.
 * A handover puts the chat in human mode before anyone has picked it up, so
 * "waiting" is human attention needed with nobody assigned yet, and "staff" is a chat a person took over.
 */
export function chatState(c: Pick<ConversationListItem, "mode" | "status" | "needsHuman" | "assignedUserName">): ChatState {
  if (c.status === "resolved") return "closed";
  if (c.mode === "human" && c.assignedUserName) return "staff";
  if (c.needsHuman || c.mode === "human") return "waiting";
  return "bot";
}

/** "payment_problem" -> "Payment problem". For category names that come from the assistant. */
export function humanize(value: string): string {
  const text = value.replace(/[_-]+/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** True for a real phone number. Website chat visitors have a text label in place of a number. */
export function isPhoneNumber(value: string | null | undefined): value is string {
  return Boolean(value && /^\+?[\d\s()-]{6,}$/.test(value));
}
