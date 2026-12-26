"use client";

import * as React from "react";
import { CalendarClock, FlaskConical, MessageSquareText, Pencil, Plus, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import type { Instruction } from "@vyro/core/browser";
import { ConfirmDialog } from "@/components/common/confirm";
import { PageContainer, PageHeader } from "@/components/common/page";
import { EmptyState, ErrorState, ListSkeleton, useErrorMessage } from "@/components/common/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FieldHint, Input, Label, Select, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tooltip } from "@/components/ui/tooltip";
import { api, useFetch } from "@/lib/api";
import { formatDateTime, fromLocalInput, toLocalInput } from "@/lib/utils";
import { TestChat, type TestSession } from "./test-chat";

type Status = "active" | "scheduled" | "expired" | "off";

function statusOf(i: Instruction, now = Date.now()): Status {
  if (!i.active) return "off";
  if (i.startsAt && new Date(i.startsAt).getTime() > now) return "scheduled";
  if (i.endsAt && new Date(i.endsAt).getTime() < now) return "expired";
  return "active";
}

const STATUS_TONE: Record<Status, "good" | "warn" | "neutral"> = { active: "good", scheduled: "warn", expired: "neutral", off: "neutral" };

interface Draft {
  id: string | null;
  text: string;
  language: Instruction["language"];
  active: boolean;
  startsAt: string;
  endsAt: string;
}

const emptyDraft: Draft = { id: null, text: "", language: "any", active: true, startsAt: "", endsAt: "" };

export function InstructionsView() {
  const t = useTranslations("instructions");
  const tc = useTranslations("common");
  const locale = useLocale();
  const errorMessage = useErrorMessage();
  const { data, error, loading, reload, setData } = useFetch<Instruction[]>("/instructions");

  const [draft, setDraft] = React.useState<Draft | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [deleting, setDeleting] = React.useState<Instruction | null>(null);
  const [session, setSession] = React.useState<TestSession | null>(null);
  const [starting, setStarting] = React.useState(false);
  const [testOpen, setTestOpen] = React.useState(false);
  /** The unsaved form that is currently being tried in the test chat. */
  const [parked, setParked] = React.useState<Draft | null>(null);

  const resumeDraft = () => {
    if (!parked) return;
    setTestOpen(false);
    setDraft(parked);
    setParked(null);
  };

  const startTest = async (draftInstruction?: { text: string; language: Instruction["language"] }) => {
    setStarting(true);
    try {
      const res = await api<{ sessionId: string; url: string }>("/test-session", {
        method: "POST",
        body: draftInstruction ? { draftInstruction } : {},
      });
      setSession({ ...res, draft: draftInstruction?.text });
      return true;
    } catch (err) {
      toast.error(errorMessage(err));
      return false;
    } finally {
      setStarting(false);
    }
  };

  const openTest = async (draftInstruction?: { text: string; language: Instruction["language"] }) => {
    const wide = window.matchMedia("(min-width: 1280px)").matches;
    if (!wide) setTestOpen(true);
    if (draftInstruction || !session) await startTest(draftInstruction);
  };

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    const body = {
      text: draft.text.trim(),
      language: draft.language,
      active: draft.active,
      startsAt: fromLocalInput(draft.startsAt),
      endsAt: fromLocalInput(draft.endsAt),
    };
    try {
      if (draft.id) {
        const updated = await api<Instruction>(`/instructions/${draft.id}`, { method: "PATCH", body });
        setData((list) => list?.map((i) => (i.id === updated.id ? updated : i)));
        toast.success(t("toasts.updated"));
      } else {
        const created = await api<Instruction>("/instructions", { method: "POST", body });
        setData((list) => [created, ...(list ?? [])]);
        toast.success(t("toasts.created"));
      }
      setDraft(null);
      setParked(null);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (instruction: Instruction, active: boolean) => {
    setData((list) => list?.map((i) => (i.id === instruction.id ? { ...i, active } : i)));
    try {
      const updated = await api<Instruction>(`/instructions/${instruction.id}`, { method: "PATCH", body: { active } });
      setData((list) => list?.map((i) => (i.id === updated.id ? updated : i)));
      toast.success(active ? t("toasts.on") : t("toasts.off"));
    } catch (err) {
      setData((list) => list?.map((i) => (i.id === instruction.id ? instruction : i)));
      toast.error(errorMessage(err));
    }
  };

  const remove = async () => {
    if (!deleting) return;
    try {
      await api(`/instructions/${deleting.id}`, { method: "DELETE" });
      setData((list) => list?.filter((i) => i.id !== deleting.id));
      toast.success(t("toasts.deleted"));
    } catch (err) {
      toast.error(errorMessage(err));
      throw err;
    }
  };

  const invalidDates = !!draft && !!draft.startsAt && !!draft.endsAt && new Date(draft.endsAt) <= new Date(draft.startsAt);

  return (
    <PageContainer className="max-w-[1440px]">
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <>
            <Button variant="outline" className="xl:hidden" onClick={() => openTest()}>
              <FlaskConical />
              {t("test.open")}
            </Button>
            <Button onClick={() => setDraft({ ...emptyDraft })}>
              <Plus />
              {t("add")}
            </Button>
          </>
        }
      />

      <div className="flex items-start gap-6">
        <div className="min-w-0 flex-1">
          {error && !data ? (
            <Card>
              <ErrorState error={error} onRetry={reload} />
            </Card>
          ) : loading && !data ? (
            <ListSkeleton rows={4} />
          ) : !data || data.length === 0 ? (
            <Card>
              <EmptyState
                icon={<MessageSquareText />}
                title={t("empty.title")}
                description={t("empty.text")}
                action={
                  <Button onClick={() => setDraft({ ...emptyDraft, text: t("empty.example") })}>
                    <Plus />
                    {t("empty.useExample")}
                  </Button>
                }
              />
            </Card>
          ) : (
            <ul className="space-y-3">
              {data.map((i) => {
                const status = statusOf(i);
                return (
                  <li key={i.id} data-testid="instruction-item">
                    <Card className="px-5 py-4 sm:px-6">
                      <div className="flex items-start gap-4">
                        <div className="min-w-0 flex-1">
                          <p className="whitespace-pre-wrap text-[15px] leading-relaxed" dir="auto">
                            {i.text}
                          </p>
                          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs text-subtle">
                            <Badge tone={STATUS_TONE[status]}>{t(`status.${status}`)}</Badge>
                            <Badge tone="outline">{t(`language.${i.language}`)}</Badge>
                            <span className="inline-flex items-center gap-1.5">
                              <CalendarClock className="size-3.5" />
                              {i.startsAt || i.endsAt
                                ? t("window", {
                                    from: i.startsAt ? formatDateTime(i.startsAt, locale) : t("windowNow"),
                                    to: i.endsAt ? formatDateTime(i.endsAt, locale) : t("windowOpen"),
                                  })
                                : t("always")}
                            </span>
                            <span>
                              {t("addedBy", { name: i.createdByName ?? t("unknownAuthor"), date: formatDateTime(i.createdAt, locale) })}
                            </span>
                          </div>
                        </div>
                        <div className="flex shrink-0 flex-col items-end gap-2 sm:flex-row sm:items-center">
                          <Switch checked={i.active} onCheckedChange={(v) => toggle(i, v)} aria-label={t("activeToggle")} />
                          <div className="flex">
                            <Tooltip label={tc("edit")}>
                              <Button
                                variant="ghost"
                                size="icon-sm"
                                aria-label={tc("edit")}
                                onClick={() =>
                                  setDraft({
                                    id: i.id,
                                    text: i.text,
                                    language: i.language,
                                    active: i.active,
                                    startsAt: toLocalInput(i.startsAt),
                                    endsAt: toLocalInput(i.endsAt),
                                  })
                                }
                              >
                                <Pencil />
                              </Button>
                            </Tooltip>
                            <Tooltip label={tc("delete")}>
                              <Button variant="danger-ghost" size="icon-sm" aria-label={tc("delete")} onClick={() => setDeleting(i)}>
                                <Trash2 />
                              </Button>
                            </Tooltip>
                          </div>
                        </div>
                      </div>
                    </Card>
                  </li>
                );
              })}
            </ul>
          )}
          <p className="mt-4 text-xs leading-relaxed text-subtle">{t("footnote")}</p>
        </div>

        {/* Test panel: fixed column on wide screens */}
        <Card className="sticky top-20 hidden h-[calc(100dvh-7.5rem)] w-[400px] shrink-0 overflow-hidden xl:block">
          <TestChat session={session} starting={starting} onStart={() => startTest()} onEditDraft={parked ? resumeDraft : undefined} />
        </Card>
      </div>

      <Dialog open={testOpen} onOpenChange={setTestOpen}>
        <DialogContent variant="side-end" size="sm" closeLabel={tc("close")}>
          <DialogTitle className="sr-only">{t("test.title")}</DialogTitle>
          <TestChat session={session} starting={starting} onStart={() => startTest()} onEditDraft={parked ? resumeDraft : undefined} />
        </DialogContent>
      </Dialog>

      {/* Create and edit */}
      <Dialog open={draft !== null} onOpenChange={(open) => (!open ? setDraft(null) : undefined)}>
        <DialogContent size="lg" closeLabel={tc("close")}>
          <DialogHeader>
            <DialogTitle>{draft?.id ? t("form.editTitle") : t("form.newTitle")}</DialogTitle>
            <DialogDescription>{t("form.description")}</DialogDescription>
          </DialogHeader>
          {draft ? (
            <DialogBody className="space-y-5">
              <div>
                <Label htmlFor="ins-text">{t("form.text")}</Label>
                <Textarea
                  id="ins-text"
                  dir="auto"
                  rows={4}
                  value={draft.text}
                  onChange={(e) => setDraft({ ...draft, text: e.target.value })}
                  placeholder={t("form.textPlaceholder")}
                  autoFocus
                />
                <FieldHint>{t("form.textHint")}</FieldHint>
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <Label htmlFor="ins-lang">{t("form.language")}</Label>
                  <Select id="ins-lang" value={draft.language} onChange={(e) => setDraft({ ...draft, language: e.target.value as Instruction["language"] })}>
                    <option value="any">{t("language.any")}</option>
                    <option value="en">{t("language.en")}</option>
                    <option value="ar">{t("language.ar")}</option>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="ins-start">{t("form.startsAt")}</Label>
                  <Input id="ins-start" type="datetime-local" value={draft.startsAt} onChange={(e) => setDraft({ ...draft, startsAt: e.target.value })} />
                </div>
                <div>
                  <Label htmlFor="ins-end">{t("form.endsAt")}</Label>
                  <Input id="ins-end" type="datetime-local" value={draft.endsAt} onChange={(e) => setDraft({ ...draft, endsAt: e.target.value })} />
                </div>
              </div>
              {invalidDates ? <p className="text-xs text-bad">{t("form.dateError")}</p> : <FieldHint className="-mt-2">{t("form.datesHint")}</FieldHint>}
              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-line px-4 py-3">
                <span>
                  <span className="block text-sm font-medium">{t("form.active")}</span>
                  <span className="block text-xs text-subtle">{t("form.activeHint")}</span>
                </span>
                <Switch checked={draft.active} onCheckedChange={(v) => setDraft({ ...draft, active: v })} />
              </label>
            </DialogBody>
          ) : null}
          <DialogFooter className="sm:justify-between">
            <Button
              variant="subtle"
              disabled={!draft?.text.trim() || saving}
              loading={starting}
              onClick={async () => {
                if (!draft) return;
                // Park the form so the test chat is reachable. "Back to the draft" reopens it.
                setParked(draft);
                setDraft(null);
                await openTest({ text: draft.text.trim(), language: draft.language });
              }}
            >
              <FlaskConical />
              {t("form.testDraft")}
            </Button>
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button variant="outline" onClick={() => setDraft(null)} disabled={saving}>
                {tc("cancel")}
              </Button>
              <Button onClick={save} loading={saving} disabled={!draft?.text.trim() || invalidDates}>
                {draft?.id ? tc("saveChanges") : t("form.create")}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => (!open ? setDeleting(null) : undefined)}
        title={t("deleteTitle")}
        description={t("deleteText")}
        confirmLabel={tc("delete")}
        onConfirm={remove}
      />
    </PageContainer>
  );
}
