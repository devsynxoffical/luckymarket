/**
 * WhatsApp channel on Baileys (multi-device). Not the official Business API, so the safety rules of the spec apply:
 * the bot only answers people who write first, and automated messages are throttled in services/automations.ts.
 */
import { existsSync, rmSync } from "node:fs";
import { resolve } from "node:path";
import { and, eq, gte, sql } from "drizzle-orm";
import { DateTime } from "luxon";
import QRCode from "qrcode";
import type { WAMessage, WASocket } from "@whiskeysockets/baileys";
import type { WhatsAppStatus } from "@vyro/core";
import { automationRuns } from "@vyro/db";
import { emitAdmin, type App } from "../context.js";
import { handleInbound } from "../pipeline/inbound.js";
import type { ChannelAdapter, InboundMessage, OutboundPayload } from "./types.js";

type Baileys = typeof import("@whiskeysockets/baileys");

const IGNORED_JIDS = /(@g\.us|@broadcast|@newsletter|status@broadcast)$/;
const digits = (jid: string) => jid.split("@")[0].split(":")[0].replace(/\D/g, "");

export class WhatsAppService implements ChannelAdapter {
  readonly name = "whatsapp" as const;
  private sock: WASocket | null = null;
  private lib: Baileys | null = null;
  private state: WhatsAppStatus["state"];
  private qr: string | null = null;
  private pairingCode: string | null = null;
  private phone: string | null = null;
  private pushName: string | null = null;
  private lastMessageAt: string | null = null;
  private error: string | null = null;
  private retries = 0;
  private started = false;
  private reconnectTimer: NodeJS.Timeout | null = null;

  constructor(private readonly app: App) {
    this.state = this.autoStart ? "connecting" : "disabled";
  }

  get authDir(): string {
    return this.app.cfg.WHATSAPP_AUTH_DIR || resolve(this.app.cfg.dataDir, "baileys_auth");
  }

  /** Starts on boot when enabled in the environment, or when a session was linked before. */
  get autoStart(): boolean {
    return this.app.cfg.WHATSAPP_ENABLED || existsSync(resolve(this.authDir, "creds.json"));
  }

  async status(): Promise<WhatsAppStatus> {
    const dayStart = DateTime.now().setZone(this.app.cfg.TIMEZONE).startOf("day").toJSDate();
    let sentToday = 0;
    try {
      const [row] = await this.app.db
        .select({ n: sql<number>`count(*)::int` })
        .from(automationRuns)
        .where(and(eq(automationRuns.status, "sent"), gte(automationRuns.sentAt, dayStart)));
      sentToday = row?.n ?? 0;
    } catch {
      /* the status must never fail */
    }
    return {
      enabled: this.started || this.autoStart,
      state: this.state,
      phone: this.phone,
      name: this.pushName,
      qr: this.state === "qr" ? this.qr : null,
      pairingCode: this.state === "qr" ? this.pairingCode : null,
      lastMessageAt: this.lastMessageAt,
      sentToday,
      dailyLimit: this.app.cfg.AUTOMATION_DAILY_LIMIT,
      error: this.error,
    };
  }

  private async publish(): Promise<void> {
    emitAdmin(this.app, "whatsapp:status", await this.status());
  }

  private setState(state: WhatsAppStatus["state"], error: string | null = null): void {
    this.state = state;
    this.error = error;
    void this.publish();
  }

  /** Opens the socket. Safe to call again: an open or connecting socket is kept. */
  async connect(): Promise<WhatsAppStatus> {
    if (this.sock && (this.state === "connected" || this.state === "connecting" || this.state === "qr")) return this.status();
    this.started = true;
    this.setState("connecting");
    try {
      await this.open();
    } catch (err) {
      this.app.log.error({ err: (err as Error).message }, "WhatsApp could not start");
      this.setState("error", (err as Error).message);
    }
    return this.status();
  }

  private async open(): Promise<void> {
    this.lib ??= await import("@whiskeysockets/baileys");
    const { makeWASocket, useMultiFileAuthState, fetchLatestBaileysVersion, Browsers } = this.lib;
    const { state, saveCreds } = await useMultiFileAuthState(this.authDir);
    let version: [number, number, number] | undefined;
    try {
      version = (await fetchLatestBaileysVersion()).version;
    } catch {
      version = undefined; // the version bundled with the library is used
    }
    const sock = makeWASocket({
      auth: state,
      ...(version ? { version } : {}),
      browser: Browsers.ubuntu("Chrome"),
      logger: this.app.log.child({ module: "baileys" }, { level: "warn" }) as never,
      markOnlineOnConnect: false,
      syncFullHistory: false,
      generateHighQualityLinkPreview: false,
    });
    this.sock = sock;
    sock.ev.on("creds.update", saveCreds);
    sock.ev.on("connection.update", (u) => void this.onConnection(sock, u));
    sock.ev.on("messages.upsert", (ev) => {
      if (ev.type !== "notify") return;
      for (const m of ev.messages) void this.onMessage(sock, m).catch((err) => this.app.log.error({ err: (err as Error).message }, "WhatsApp inbound failed"));
    });
  }

  private async onConnection(sock: WASocket, u: { connection?: string; lastDisconnect?: { error?: unknown }; qr?: string }): Promise<void> {
    if (sock !== this.sock) return;
    if (u.qr) {
      this.qr = await QRCode.toDataURL(u.qr, { margin: 1, width: 320 });
      this.setState("qr");
    }
    if (u.connection === "open") {
      this.retries = 0;
      this.qr = null;
      this.pairingCode = null;
      this.phone = sock.user?.id ? `+${digits(sock.user.id)}` : null;
      this.pushName = sock.user?.name ?? null;
      this.app.log.info({ phone: this.phone }, "WhatsApp connected");
      this.setState("connected");
    }
    if (u.connection === "close") {
      const code = (u.lastDisconnect?.error as { output?: { statusCode?: number } } | undefined)?.output?.statusCode;
      this.sock = null;
      const loggedOut = code === this.lib?.DisconnectReason.loggedOut;
      if (loggedOut) {
        // The phone removed this linked device. A new QR scan is needed, so staff get a visible alert.
        rmSync(this.authDir, { recursive: true, force: true });
        this.phone = null;
        this.app.log.error("WhatsApp was logged out. Open Settings in the dashboard and link the phone again.");
        this.setState("logged_out", "The phone unlinked this device. Scan the QR code again.");
        return;
      }
      if (!this.started) return;
      const wait = Math.min(60_000, 2000 * 2 ** this.retries++);
      this.app.log.warn({ code, wait }, "WhatsApp connection closed, reconnecting");
      this.setState("connecting", code ? `Connection closed (${code}), reconnecting` : null);
      if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
      this.reconnectTimer = setTimeout(() => {
        this.open().catch((err) => this.setState("error", (err as Error).message));
      }, wait);
    }
  }

  /** Pairing with a code typed on the phone, as an alternative to the QR scan. */
  async requestPairingCode(phone: string): Promise<string> {
    const number = phone.replace(/\D/g, "");
    if (number.length < 8) throw new Error("Enter the phone number with the country code, for example 96890000000.");
    if (this.state === "connected") throw new Error("WhatsApp is already connected.");
    await this.connect();
    const until = Date.now() + 20_000;
    while (this.state !== "qr" && Date.now() < until) await new Promise((r) => setTimeout(r, 300));
    if (!this.sock || this.state !== "qr") throw new Error("WhatsApp is not ready for pairing yet. Try again in a few seconds.");
    const code = await this.sock.requestPairingCode(number);
    this.pairingCode = code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
    void this.publish();
    return this.pairingCode;
  }

  async logout(): Promise<WhatsAppStatus> {
    this.started = false;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    const sock = this.sock;
    this.sock = null;
    try {
      await sock?.logout();
    } catch {
      sock?.end(undefined);
    }
    rmSync(this.authDir, { recursive: true, force: true });
    this.qr = null;
    this.pairingCode = null;
    this.phone = null;
    this.pushName = null;
    this.setState("disabled");
    return this.status();
  }

  async stop(): Promise<void> {
    this.started = false;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.sock?.end(undefined);
    this.sock = null;
  }

  /* ---------------------------------------------------------------- */
  /* Inbound                                                           */
  /* ---------------------------------------------------------------- */

  private async onMessage(sock: WASocket, m: WAMessage): Promise<void> {
    const jid = m.key.remoteJid;
    if (!jid || m.key.fromMe || !m.message || IGNORED_JIDS.test(jid)) return;
    const lib = this.lib!;
    const content = lib.normalizeMessageContent(m.message);
    if (!content || content.reactionMessage || content.protocolMessage || content.pollUpdateMessage || content.stickerMessage) return;

    // Newer WhatsApp accounts are addressed by a private id (LID). The phone number comes from the alternate JID.
    let phoneJid = jid.endsWith("@lid") ? (m.key as { remoteJidAlt?: string }).remoteJidAlt ?? null : jid;
    if (!phoneJid && jid.endsWith("@lid")) {
      try {
        phoneJid = await sock.signalRepository.lidMapping.getPNForLID(jid);
      } catch {
        phoneJid = null;
      }
    }
    const customerKey = phoneJid && !phoneJid.endsWith("@lid") ? `+${digits(phoneJid)}` : `wa:${digits(jid)}`;
    const base: Pick<InboundMessage, "channel" | "address" | "customerKey" | "name" | "externalId"> = { channel: "whatsapp", address: jid, customerKey, name: m.pushName ?? null, externalId: m.key.id ?? null };
    const context = content.extendedTextMessage?.contextInfo ?? content.imageMessage?.contextInfo ?? content.audioMessage?.contextInfo;
    const quoted = context?.quotedMessage ? lib.normalizeMessageContent(context.quotedMessage) : null;
    const quotedText = quoted?.conversation ?? quoted?.extendedTextMessage?.text ?? quoted?.imageMessage?.caption ?? null;
    const download = async () => (await lib.downloadMediaMessage(m, "buffer", {})) as Buffer;

    let msg: InboundMessage | null = null;
    const text = content.conversation ?? content.extendedTextMessage?.text ?? null;
    if (text) msg = { ...base, type: "text", text, quotedText };
    else if (content.imageMessage) msg = { ...base, type: "image", text: content.imageMessage.caption ?? null, media: { buffer: await download(), mime: content.imageMessage.mimetype ?? "image/jpeg" }, quotedText };
    else if (content.audioMessage) msg = { ...base, type: "audio", media: { buffer: await download(), mime: (content.audioMessage.mimetype ?? "audio/ogg").split(";")[0] } };
    else if (content.locationMessage) {
      const loc = content.locationMessage;
      msg = { ...base, type: "location", location: { lat: loc.degreesLatitude ?? 0, lng: loc.degreesLongitude ?? 0, label: [loc.name, loc.address].filter(Boolean).join(", ") || undefined } };
    } else if (content.videoMessage?.caption || content.documentMessage?.caption) {
      msg = { ...base, type: "text", text: content.videoMessage?.caption ?? content.documentMessage?.caption ?? "" };
    }
    if (!msg) return;
    this.lastMessageAt = new Date().toISOString();
    await handleInbound(this.app, msg);
  }

  /* ---------------------------------------------------------------- */
  /* Outbound                                                          */
  /* ---------------------------------------------------------------- */

  isReady(_address: string): boolean {
    return this.state === "connected" && this.sock !== null;
  }

  async send(address: string, payload: OutboundPayload): Promise<{ externalId?: string }> {
    if (!this.sock || this.state !== "connected") throw new Error("WhatsApp is not connected");
    const sent =
      payload.type === "text"
        ? await this.sock.sendMessage(address, { text: payload.text })
        : await this.sock.sendMessage(address, { image: payload.filePath && existsSync(payload.filePath) ? { url: payload.filePath } : { url: payload.url }, caption: payload.caption });
    this.lastMessageAt = new Date().toISOString();
    return { externalId: sent?.key.id ?? undefined };
  }

  async setTyping(address: string, on: boolean): Promise<void> {
    if (!this.isReady(address)) return;
    await this.sock!.sendPresenceUpdate(on ? "composing" : "paused", address).catch(() => undefined);
  }

  /** Read receipts are sent only after the message was processed. */
  async markRead(address: string, externalIds: string[]): Promise<void> {
    if (!this.isReady(address) || externalIds.length === 0) return;
    await this.sock!.readMessages(externalIds.map((id) => ({ remoteJid: address, id, fromMe: false }))).catch(() => undefined);
  }
}

let instance: WhatsAppService | null = null;

export function getWhatsApp(app: App): WhatsAppService {
  instance ??= new WhatsAppService(app);
  return instance;
}
