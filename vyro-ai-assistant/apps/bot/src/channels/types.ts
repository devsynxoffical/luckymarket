import type { Channel } from "@vyro/core";

export interface OutboundText {
  type: "text";
  text: string;
}

export interface OutboundImage {
  type: "image";
  /** Absolute file path on disk, or an absolute URL. */
  filePath?: string;
  url: string;
  caption: string;
  product?: { id: number; name: string; nameAr: string; price: number; imageUrl: string | null; url: string | null };
}

export type OutboundPayload = OutboundText | OutboundImage;

export interface ChannelAdapter {
  readonly name: Channel;
  /** True when the channel can deliver to this address right now. */
  isReady(address: string): boolean;
  send(address: string, payload: OutboundPayload, meta: { messageId: string; createdAt: string; sender: "bot" | "staff" | "system" }): Promise<{ externalId?: string }>;
  setTyping(address: string, on: boolean): Promise<void>;
  markRead?(address: string, externalIds: string[]): Promise<void>;
}

export interface InboundMessage {
  channel: Channel;
  /** Channel address used to reply: WhatsApp JID or web chat session id. */
  address: string;
  /** E.164 phone when known. Web chat visitors without a phone get "webchat:<session>". */
  customerKey: string;
  name?: string | null;
  type: "text" | "image" | "audio" | "location";
  text?: string | null;
  media?: { buffer: Buffer; mime: string } | null;
  location?: { lat: number; lng: number; label?: string } | null;
  externalId?: string | null;
  /** Text of the message the customer replied to (a product caption for example). */
  quotedText?: string | null;
  lang?: "en" | "ar" | null;
  /** Set when the channel (or a test) already turned the voice note into text. Skips speech to text. */
  transcript?: string | null;
  /** Set when the photo was already described. Skips the vision step. */
  imageDescription?: string | null;
}
