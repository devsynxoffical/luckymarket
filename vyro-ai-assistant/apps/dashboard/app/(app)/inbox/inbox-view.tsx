"use client";

import * as React from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Camera, Globe, MessageCircle, MessagesSquare, Search } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import type { Channel, ConversationDetail, ConversationListItem, MessageView } from "@vyro/core/browser";
import { Avatar } from "@/components/common/avatar";
import { CustomerName } from "@/components/common/customer-name";
import { chatState } from "@/lib/conversations";
import { Segmented } from "@/components/common/segmented";
import { EmptyState, ErrorState } from "@/components/common/states";
import { useShell } from "@/components/shell/context";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useFetch } from "@/lib/api";
import { useSocketEvent } from "@/lib/socket";
import { cn, formatListTime } from "@/lib/utils";
import { ConversationPane } from "./conversation-pane";

type Filter = "all" | "needs_human" | "bot" | "closed";

function matchesFilter(c: ConversationListItem, filter: Filter): boolean {
  if (filter === "needs_human") return c.needsHuman;
  if (filter === "bot") return c.mode === "bot" && c.status === "open";
  if (filter === "closed") return c.status === "resolved";
  return true;
}

const byRecent = (a: ConversationListItem, b: ConversationListItem) => (b.lastMessageAt ?? "").localeCompare(a.lastMessageAt ?? "");

export function ChannelIcon({ channel, className }: { channel: Channel; className?: string }) {
  const Icon = channel === "whatsapp" ? MessageCircle : channel === "instagram" ? Camera : Globe;
  return <Icon className={cn("size-3.5", className)} aria-hidden />;
}

export function InboxView() {
  const t = useTranslations("inbox");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const selectedId = params.get("c");
  const { refreshNeedsHuman } = useShell();

  const [filter, setFilter] = React.useState<Filter>("all");
  const [query, setQuery] = React.useState("");
  const [debounced, setDebounced] = React.useState("");
  React.useEffect(() => {
    const id = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(id);
  }, [query]);

  const list = useFetch<ConversationListItem[]>(`/conversations?filter=${filter}&q=${encodeURIComponent(debounced)}`);
  const detail = useFetch<ConversationDetail>(selectedId ? `/conversations/${selectedId}` : null);

  const select = React.useCallback(
    (id: string | null) => {
      const next = new URLSearchParams(params.toString());
      if (id) next.set("c", id);
      else next.delete("c");
      const qs = next.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [params, pathname, router],
  );

  const upsert = React.useCallback(
    (conversation: ConversationListItem) => {
      list.setData((current) => {
        if (!current) return current;
        const rest = current.filter((c) => c.id !== conversation.id);
        // With an active search we cannot tell locally if the row still matches: keep it only if it was listed.
        const wasListed = rest.length !== current.length;
        const keep = matchesFilter(conversation, filter) && (debounced === "" || wasListed);
        return keep ? [...rest, conversation].sort(byRecent) : rest;
      });
      detail.setData((current) =>
        current && current.conversation.id === conversation.id
          ? { ...current, conversation: { ...current.conversation, ...conversation } }
          : current,
      );
    },
    [list, detail, filter, debounced],
  );

  useSocketEvent("conversation:updated", ({ conversation }) => {
    // The open conversation is being read right now, so it never shows as unread.
    upsert(conversation.id === selectedId ? { ...conversation, unread: 0 } : conversation);
  });

  const quietReload = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  useSocketEvent("message:new", ({ conversationId, message }) => {
    if (conversationId !== selectedId) return;
    appendMessage(message);
    // Reading the detail again marks the conversation as read on the server.
    if (quietReload.current) clearTimeout(quietReload.current);
    quietReload.current = setTimeout(() => void detail.reload(), 1200);
  });
  React.useEffect(
    () => () => {
      if (quietReload.current) clearTimeout(quietReload.current);
    },
    [],
  );

  const appendMessage = React.useCallback(
    (message: MessageView) => {
      detail.setData((current) => {
        if (!current || current.conversation.id !== message.conversationId) return current;
        const exists = current.messages.some((m) => m.id === message.id);
        const messages = exists ? current.messages.map((m) => (m.id === message.id ? message : m)) : [...current.messages, message];
        return { ...current, messages };
      });
    },
    [detail],
  );

  // Opening a conversation clears its unread counter in the list.
  React.useEffect(() => {
    if (!detail.data) return;
    const id = detail.data.conversation.id;
    list.setData((current) => current?.map((c) => (c.id === id ? { ...c, unread: 0 } : c)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail.data?.conversation.id]);

  const items = list.data ?? [];

  return (
    <div className="flex h-[calc(100dvh-3.5rem)] min-h-0">
      {/* Conversation list */}
      <section
        className={cn("flex w-full min-w-0 flex-col border-e border-line bg-surface lg:w-[340px] lg:shrink-0 xl:w-[360px]", selectedId ? "hidden lg:flex" : "flex")}
        aria-label={t("title")}
      >
        <div className="space-y-3 border-b border-line px-4 pb-3 pt-5">
          <h1 className="px-1 text-xl font-semibold">{t("title")}</h1>
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("searchPlaceholder")} className="ps-9" aria-label={t("searchPlaceholder")} />
          </div>
          <Segmented<Filter>
            label={t("filters.label")}
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: t("filters.all") },
              { value: "needs_human", label: t("filters.needsHuman") },
              { value: "bot", label: t("filters.bot") },
              { value: "closed", label: t("filters.closed") },
            ]}
          />
        </div>
        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto">
          {list.error && !list.data ? (
            <ErrorState error={list.error} onRetry={list.reload} />
          ) : list.loading && !list.data ? (
            <div className="space-y-1 p-3" aria-busy="true">
              {Array.from({ length: 7 }).map((_, i) => (
                <div key={i} className="flex items-center gap-3 px-2 py-2.5">
                  <Skeleton className="size-10 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-3.5 w-2/5" />
                    <Skeleton className="h-3 w-4/5" />
                  </div>
                </div>
              ))}
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon={<MessagesSquare />}
              title={debounced ? t("empty.searchTitle") : t(`empty.${filter}.title`)}
              description={debounced ? t("empty.searchText") : t(`empty.${filter}.text`)}
            />
          ) : (
            <ul className="p-2">
              {items.map((c) => {
                const active = c.id === selectedId;
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      data-testid="conversation-item"
                      data-state={chatState(c)}
                      onClick={() => select(c.id)}
                      aria-current={active ? "true" : undefined}
                      className={cn(
                        "flex w-full items-center gap-3 rounded-xl px-2.5 py-2.5 text-start transition-colors",
                        active ? "bg-primary/[0.08]" : "hover:bg-ink/[0.035]",
                      )}
                    >
                      <span className="relative shrink-0">
                        <Avatar name={c.customerName} seed={c.id} />
                        <span className="absolute -bottom-0.5 -end-0.5 flex size-[18px] items-center justify-center rounded-full bg-surface text-subtle ring-1 ring-line">
                          <ChannelIcon channel={c.channel} className="size-2.5" />
                        </span>
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="flex items-baseline justify-between gap-2">
                          <span className={cn("truncate text-sm", c.unread > 0 ? "font-semibold" : "font-medium")}>
                            <CustomerName name={c.customerName} phone={c.customerPhone} />
                          </span>
                          <span className={cn("tabular shrink-0 text-[11px]", c.unread > 0 ? "font-medium text-primary" : "text-subtle")}>
                            {formatListTime(c.lastMessageAt, locale)}
                          </span>
                        </span>
                        <span className="mt-0.5 flex items-center gap-2">
                          <span className={cn("min-w-0 flex-1 truncate text-[13px]", c.unread > 0 ? "text-ink" : "text-subtle")} dir="auto">
                            {c.lastSender === "bot" || c.lastSender === "staff" ? <span className="text-subtle">{t(`sender.${c.lastSender}`)}: </span> : null}
                            {c.lastMessageText || t("noMessages")}
                          </span>
                          {chatState(c) === "waiting" ? (
                            <Badge tone="bad" className="shrink-0 px-2 py-0 text-[11px]">
                              {t("needsHuman")}
                            </Badge>
                          ) : chatState(c) === "staff" ? (
                            <Badge tone="warn" className="shrink-0 px-2 py-0 text-[11px]">
                              {t("sender.staff")}
                            </Badge>
                          ) : c.status === "resolved" ? (
                            <Badge tone="neutral" className="shrink-0 px-2 py-0 text-[11px]">
                              {t("closed")}
                            </Badge>
                          ) : null}
                          {c.unread > 0 ? (
                            <span className="tabular inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 text-[11px] font-semibold leading-5 text-white">
                              {c.unread}
                            </span>
                          ) : null}
                        </span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>

      {/* Conversation */}
      <section className={cn("min-w-0 flex-1", selectedId ? "flex" : "hidden lg:flex")}>
        {!selectedId ? (
          <div className="chat-wallpaper flex flex-1 items-center justify-center">
            <EmptyState icon={<MessagesSquare />} title={t("pick.title")} description={t("pick.text")} className="rounded-3xl bg-surface/80 backdrop-blur" />
          </div>
        ) : detail.error && !detail.data ? (
          <div className="flex flex-1 items-center justify-center">
            <ErrorState error={detail.error} onRetry={detail.reload} />
          </div>
        ) : !detail.data ? (
          <div className="flex flex-1 flex-col gap-4 p-6" aria-busy="true">
            <Skeleton className="h-12 w-2/3" />
            <Skeleton className="ms-auto h-16 w-1/2" />
            <Skeleton className="h-12 w-1/2" />
            <Skeleton className="ms-auto h-24 w-3/5" />
          </div>
        ) : (
          <ConversationPane
            key={detail.data.conversation.id}
            detail={detail.data}
            onBack={() => select(null)}
            onConversation={(c) => {
              upsert(c);
              refreshNeedsHuman();
            }}
            onMessage={appendMessage}
            onReload={detail.reload}
            onDeleted={() => {
              select(null);
              void list.reload();
              refreshNeedsHuman();
            }}
          />
        )}
      </section>
    </div>
  );
}
