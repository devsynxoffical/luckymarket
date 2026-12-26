"use client";

import * as React from "react";
import { BookOpenCheck, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { FaqEntry } from "@vyro/core/browser";
import { ConfirmDialog } from "@/components/common/confirm";
import { LangPair } from "@/components/common/lang-fields";
import { PageContainer, PageHeader } from "@/components/common/page";
import { Segmented } from "@/components/common/segmented";
import { EmptyState, ErrorState, ListSkeleton, useErrorMessage } from "@/components/common/states";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, Label } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tooltip } from "@/components/ui/tooltip";
import { api, useFetch } from "@/lib/api";

type SourceFilter = "all" | "manual" | "correction";

interface Draft {
  id: string | null;
  question: string;
  answerEn: string;
  answerAr: string;
  active: boolean;
}

export function AnswersView() {
  const t = useTranslations("answers");
  const tc = useTranslations("common");
  const errorMessage = useErrorMessage();
  const { data, error, loading, reload, setData } = useFetch<FaqEntry[]>("/faq");
  const [filter, setFilter] = React.useState<SourceFilter>("all");
  const [query, setQuery] = React.useState("");
  const [draft, setDraft] = React.useState<Draft | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [deleting, setDeleting] = React.useState<FaqEntry | null>(null);

  const visible = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data ?? []).filter(
      (f) =>
        (filter === "all" || f.source === filter) &&
        (!q || f.question.toLowerCase().includes(q) || f.answerEn.toLowerCase().includes(q) || f.answerAr.includes(query.trim())),
    );
  }, [data, filter, query]);

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    const body = { question: draft.question.trim(), answerEn: draft.answerEn.trim(), answerAr: draft.answerAr.trim(), active: draft.active };
    try {
      if (draft.id) {
        const updated = await api<FaqEntry>(`/faq/${draft.id}`, { method: "PATCH", body });
        setData((list) => list?.map((f) => (f.id === updated.id ? updated : f)));
        toast.success(t("toasts.updated"));
      } else {
        const created = await api<FaqEntry>("/faq", { method: "POST", body });
        setData((list) => [created, ...(list ?? [])]);
        toast.success(t("toasts.created"));
      }
      setDraft(null);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (entry: FaqEntry, active: boolean) => {
    setData((list) => list?.map((f) => (f.id === entry.id ? { ...f, active } : f)));
    try {
      await api<FaqEntry>(`/faq/${entry.id}`, { method: "PATCH", body: { active } });
    } catch (err) {
      setData((list) => list?.map((f) => (f.id === entry.id ? entry : f)));
      toast.error(errorMessage(err));
    }
  };

  const remove = async () => {
    if (!deleting) return;
    try {
      await api(`/faq/${deleting.id}`, { method: "DELETE" });
      setData((list) => list?.filter((f) => f.id !== deleting.id));
      toast.success(t("toasts.deleted"));
    } catch (err) {
      toast.error(errorMessage(err));
      throw err;
    }
  };

  const corrections = (data ?? []).filter((f) => f.source === "correction").length;

  return (
    <PageContainer>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={
          <Button onClick={() => setDraft({ id: null, question: "", answerEn: "", answerAr: "", active: true })}>
            <Plus />
            {t("add")}
          </Button>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <Segmented<SourceFilter>
          value={filter}
          onChange={setFilter}
          label={t("filters.label")}
          options={[
            { value: "all", label: t("filters.all") },
            { value: "manual", label: t("filters.manual") },
            { value: "correction", label: t("filters.correction"), count: corrections },
          ]}
        />
        <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
          <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t("search")} aria-label={t("search")} className="ps-9" />
        </div>
      </div>

      {error && !data ? (
        <Card>
          <ErrorState error={error} onRetry={reload} />
        </Card>
      ) : loading && !data ? (
        <ListSkeleton rows={4} />
      ) : visible.length === 0 ? (
        <Card>
          <EmptyState
            icon={<BookOpenCheck />}
            title={data && data.length > 0 ? t("empty.filteredTitle") : t("empty.title")}
            description={data && data.length > 0 ? t("empty.filteredText") : t("empty.text")}
          />
        </Card>
      ) : (
        <ul className="space-y-3">
          {visible.map((f) => (
            <li key={f.id}>
              <Card className="px-5 py-4 sm:px-6">
                <div className="flex items-start gap-4">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-sans text-[15px] font-semibold tracking-normal" dir="auto">
                        {f.question}
                      </h2>
                      <Badge tone={f.source === "correction" ? "primary" : "outline"}>{t(`source.${f.source}`)}</Badge>
                      {!f.active ? <Badge tone="neutral">{t("inactive")}</Badge> : null}
                    </div>
                    <div className="mt-3 grid gap-3 md:grid-cols-2">
                      <AnswerBlock label={tc("english")} text={f.answerEn} dir="ltr" missing={t("missing")} />
                      <AnswerBlock label={tc("arabic")} text={f.answerAr} dir="rtl" missing={t("missing")} />
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2 sm:flex-row sm:items-center">
                    <Switch checked={f.active} onCheckedChange={(v) => toggle(f, v)} aria-label={t("activeToggle")} />
                    <div className="flex">
                      <Tooltip label={tc("edit")}>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={tc("edit")}
                          onClick={() => setDraft({ id: f.id, question: f.question, answerEn: f.answerEn, answerAr: f.answerAr, active: f.active })}
                        >
                          <Pencil />
                        </Button>
                      </Tooltip>
                      <Tooltip label={tc("delete")}>
                        <Button variant="danger-ghost" size="icon-sm" aria-label={tc("delete")} onClick={() => setDeleting(f)}>
                          <Trash2 />
                        </Button>
                      </Tooltip>
                    </div>
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={draft !== null} onOpenChange={(open) => (!open ? setDraft(null) : undefined)}>
        <DialogContent size="lg" closeLabel={tc("close")}>
          <DialogHeader>
            <DialogTitle>{draft?.id ? t("form.editTitle") : t("form.newTitle")}</DialogTitle>
            <DialogDescription>{t("form.description")}</DialogDescription>
          </DialogHeader>
          {draft ? (
            <DialogBody className="space-y-5">
              <div>
                <Label htmlFor="faq-q">{t("form.question")}</Label>
                <Input id="faq-q" dir="auto" value={draft.question} onChange={(e) => setDraft({ ...draft, question: e.target.value })} placeholder={t("form.questionPlaceholder")} autoFocus />
              </div>
              <LangPair
                idPrefix="faq-a"
                label={t("form.answer")}
                valueEn={draft.answerEn}
                valueAr={draft.answerAr}
                onChangeEn={(v) => setDraft({ ...draft, answerEn: v })}
                onChangeAr={(v) => setDraft({ ...draft, answerAr: v })}
                rows={4}
                hint={t("form.answerHint")}
              />
              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-line px-4 py-3">
                <span className="text-sm font-medium">{t("form.active")}</span>
                <Switch checked={draft.active} onCheckedChange={(v) => setDraft({ ...draft, active: v })} />
              </label>
            </DialogBody>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDraft(null)} disabled={saving}>
              {tc("cancel")}
            </Button>
            <Button onClick={save} loading={saving} disabled={!draft?.question.trim() || (!draft?.answerEn.trim() && !draft?.answerAr.trim())}>
              {draft?.id ? tc("saveChanges") : t("form.create")}
            </Button>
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

function AnswerBlock({ label, text, dir, missing }: { label: string; text: string; dir: "ltr" | "rtl"; missing: string }) {
  return (
    <div className="rounded-xl bg-canvas px-3.5 py-2.5">
      <p className="text-[11px] text-subtle">{label}</p>
      {text ? (
        <p className="mt-1 whitespace-pre-wrap text-[13px] leading-relaxed" dir={dir}>
          {text}
        </p>
      ) : (
        <p className="mt-1 text-[13px] italic text-subtle">{missing}</p>
      )}
    </div>
  );
}
