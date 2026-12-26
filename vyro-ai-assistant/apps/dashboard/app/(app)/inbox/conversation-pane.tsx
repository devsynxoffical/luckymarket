"use client";

import * as React from "react";
import { ArrowLeft, Bot, CheckCheck, Gem, Hand, Info, RotateCcw, SendHorizontal, UserRound } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import type { ConversationDetail, ConversationListItem, MessageView } from "@vyro/core/browser";
import { Avatar } from "@/components/common/avatar";
import { CustomerName } from "@/components/common/customer-name";
import { chatState, isPhoneNumber } from "@/lib/conversations";
import { useErrorMessage } from "@/components/common/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { Tooltip } from "@/components/ui/tooltip";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";
import { CorrectionDialog } from "./correction-dialog";
import { CustomerPanel } from "./customer-panel";
import { ChannelIcon } from "./inbox-view";
import { MessageBubble } from "./message-bubble";
import { ProductPicker } from "./product-picker";

function dayKey(iso: string) {
  return new Date(iso).toDateString();
}

export function ConversationPane({
  detail,
  onBack,
  onConversation,
  onMessage,
  onReload,
  onDeleted,
}: {
  detail: ConversationDetail;
  onBack: () => void;
  onConversation: (c: ConversationListItem) => void;
  onMessage: (m: MessageView) => void;
  onReload: () => Promise<void>;
  onDeleted: () => void;
}) {
  const t = useTranslations("inbox");
  const locale = useLocale();
  const errorMessage = useErrorMessage();
  const { conversation, customer, messages } = detail;

  const [draft, setDraft] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [busyAction, setBusyAction] = React.useState<string | null>(null);
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const [panelOpen, setPanelOpen] = React.useState(false);
  const [showPanel, setShowPanel] = React.useState(true);
  const [correcting, setCorrecting] = React.useState<MessageView | null>(null);

  const scroller = React.useRef<HTMLDivElement>(null);
  const stick = React.useRef(true);
  const onScroll = () => {
    const el = scroller.current;
    if (!el) return;
    stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 140;
  };
  React.useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const act = async (action: "takeover" | "return-to-bot" | "resolve" | "reopen") => {
    setBusyAction(action);
    try {
      const updated = await api<ConversationListItem>(`/conversations/${conversation.id}/${action}`, { method: "POST" });
      onConversation(updated);
      toast.success(t(`toasts.${action}`));
      void onReload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusyAction(null);
    }
  };

  const send = async () => {
    const text = draft.trim();
    if (!text || sending) return;
    setSending(true);
    try {
      const message = await api<MessageView>(`/conversations/${conversation.id}/messages`, { method: "POST", body: { text } });
      stick.current = true;
      onMessage(message);
      setDraft("");
      if (!human) void onReload();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const sendProduct = async (productId: number) => {
    const message = await api<MessageView>(`/conversations/${conversation.id}/product-card`, { method: "POST", body: { productId } });
    stick.current = true;
    onMessage(message);
    if (!human) void onReload();
  };

  const state = chatState(conversation);
  const human = state === "staff";
  const waiting = state === "waiting";
  const resolved = state === "closed";
  const displayName = customer.name || conversation.customerName;

  const previousQuestion = (message: MessageView): string => {
    const index = messages.findIndex((m) => m.id === message.id);
    for (let i = index - 1; i >= 0; i--) {
      const m = messages[i];
      if (m.direction === "in") return m.text || m.transcript || "";
    }
    return "";
  };

  return (
    <div className="flex min-w-0 flex-1">
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Header */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-surface px-3 py-2.5 sm:px-5">
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={onBack} aria-label={t("back")}>
            <ArrowLeft className="rtl:-scale-x-100" />
          </Button>
          <Avatar name={displayName} seed={conversation.id} className="size-9" />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold"><CustomerName name={displayName} phone={customer.phone} /></p>
            <p className="flex items-center gap-1.5 text-xs text-subtle">
              <ChannelIcon channel={conversation.channel} />
              <span>{t(`channels.${conversation.channel}`)}</span>
              {isPhoneNumber(customer.phone) ? (
                <>
                  <span aria-hidden>/</span>
                  <span dir="ltr" className="truncate">
                    {customer.phone}
                  </span>
                </>
              ) : null}
            </p>
          </div>
          <Tooltip label={t("customer.title")}>
            <Button
              variant="ghost"
              size="icon"
              className="shrink-0"
              aria-label={t("customer.title")}
              onClick={() => {
                if (window.matchMedia("(min-width: 1280px)").matches) setShowPanel((v) => !v);
                else setPanelOpen(true);
              }}
            >
              <Info />
            </Button>
          </Tooltip>
          <div className="flex w-full flex-wrap items-center gap-1.5 2xl:w-auto">
            {resolved ? (
              <Badge tone="neutral">{t("closed")}</Badge>
            ) : human ? (
              <Badge tone="warn">
                <UserRound />
                {conversation.assignedUserName ? t("mode.humanBy", { name: conversation.assignedUserName }) : t("mode.human")}
              </Badge>
            ) : waiting ? (
              <Badge tone="bad">
                <Hand />
                {t("needsHuman")}
              </Badge>
            ) : (
              <Badge tone="primary">
                <Bot />
                {t("mode.bot")}
              </Badge>
            )}
            {human ? (
              <Button variant="outline" size="sm" loading={busyAction === "return-to-bot"} onClick={() => act("return-to-bot")}>
                <Bot />
                {t("actions.returnToBot")}
              </Button>
            ) : (
              <Button variant="solid" size="sm" loading={busyAction === "takeover"} onClick={() => act("takeover")}>
                <Hand />
                {t("actions.takeOver")}
              </Button>
            )}
            {resolved ? (
              <Button variant="outline" size="sm" loading={busyAction === "reopen"} onClick={() => act("reopen")}>
                <RotateCcw />
                {t("actions.reopen")}
              </Button>
            ) : (
              <Button variant="outline" size="sm" loading={busyAction === "resolve"} onClick={() => act("resolve")}>
                <CheckCheck />
                {t("actions.resolve")}
              </Button>
            )}
          </div>
        </div>

        {waiting ? (
          <div className="flex items-center gap-2 border-b border-bad/20 bg-bad/[0.06] px-5 py-2 text-[13px] text-bad">
            <Hand className="size-4 shrink-0" />
            {t("needsHumanBanner")}
          </div>
        ) : null}

        {/* Messages */}
        <div ref={scroller} onScroll={onScroll} className="chat-wallpaper scroll-thin min-h-0 flex-1 overflow-y-auto px-3 py-4 sm:px-6">
          {messages.length === 0 ? (
            <p className="mx-auto mt-10 w-fit rounded-full bg-surface/90 px-4 py-1.5 text-xs text-subtle shadow-sm">{t("noMessages")}</p>
          ) : (
            <div className="mx-auto flex max-w-3xl flex-col gap-1.5">
              {messages.map((m, i) => {
                const newDay = i === 0 || dayKey(messages[i - 1].createdAt) !== dayKey(m.createdAt);
                return (
                  <React.Fragment key={m.id}>
                    {newDay ? (
                      <p className="mx-auto my-2 w-fit rounded-full bg-surface/90 px-3 py-1 text-[11px] text-subtle shadow-sm">
                        {new Intl.DateTimeFormat(locale === "ar" ? "ar-u-nu-latn" : "en-GB", { weekday: "long", day: "numeric", month: "long" }).format(
                          new Date(m.createdAt),
                        )}
                      </p>
                    ) : null}
                    <MessageBubble message={m} onCorrect={() => setCorrecting(m)} />
                  </React.Fragment>
                );
              })}
            </div>
          )}
        </div>

        {/* Composer */}
        <div className="border-t border-line bg-surface px-3 py-3 sm:px-5">
          {state === "bot" ? <p className="mb-2 text-xs text-subtle">{t("composer.takeoverHint")}</p> : null}
          <div className="flex items-end gap-2">
            <Tooltip label={t("composer.sendProduct")}>
              <Button variant="outline" size="icon" className="size-11 shrink-0" onClick={() => setPickerOpen(true)} aria-label={t("composer.sendProduct")}>
                <Gem />
              </Button>
            </Tooltip>
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  void send();
                }
              }}
              rows={1}
              dir="auto"
              placeholder={t("composer.placeholder")}
              aria-label={t("composer.placeholder")}
              className={cn(
                "max-h-36 min-h-11 flex-1 resize-none rounded-2xl border border-line bg-canvas px-4 py-2.5 text-sm leading-relaxed placeholder:text-subtle/70",
                "focus-visible:border-primary focus-visible:bg-surface focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-primary/10",
              )}
              style={{ fieldSizing: "content" } as React.CSSProperties}
            />
            <Button size="icon" className="size-11 shrink-0 rounded-2xl" onClick={send} loading={sending} disabled={!draft.trim()} aria-label={t("composer.send")}>
              {sending ? null : <SendHorizontal className="rtl:-scale-x-100" />}
            </Button>
          </div>
        </div>
      </div>

      {/* Customer card: inline on wide screens, a side panel elsewhere. */}
      {showPanel ? (
        <aside className="scroll-thin hidden w-[320px] shrink-0 overflow-y-auto border-s border-line bg-surface xl:block">
          <CustomerPanel detail={detail} onDeleted={onDeleted} />
        </aside>
      ) : null}
      <Dialog open={panelOpen} onOpenChange={setPanelOpen}>
        <DialogContent variant="side-end" size="sm" closeLabel={t("customer.close")} className="overflow-y-auto">
          <DialogTitle className="sr-only">{t("customer.title")}</DialogTitle>
          <CustomerPanel
            detail={detail}
            onDeleted={() => {
              setPanelOpen(false);
              onDeleted();
            }}
          />
        </DialogContent>
      </Dialog>

      <ProductPicker open={pickerOpen} onOpenChange={setPickerOpen} onPick={sendProduct} />
      <CorrectionDialog
        message={correcting}
        question={correcting ? previousQuestion(correcting) : ""}
        onClose={() => setCorrecting(null)}
        onSaved={() => {
          if (correcting) onMessage({ ...correcting, corrected: true });
        }}
      />
    </div>
  );
}
