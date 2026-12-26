"use client";

import * as React from "react";
import { BookA, Check, Plus, Trash2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { SynonymGroup } from "@vyro/core/browser";
import { EmptyState, ErrorState, ListSkeleton, useErrorMessage } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { api, useFetch } from "@/lib/api";

function parseTerms(value: string) {
  const seen = new Set<string>();
  return value
    .split(/[,،\n]/)
    .map((v) => v.trim())
    .filter((v) => {
      const k = v.toLowerCase();
      if (!v || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
}

function GroupRow({ group, onChange, onDelete }: { group: SynonymGroup; onChange: (g: SynonymGroup) => void; onDelete: (g: SynonymGroup) => void }) {
  const t = useTranslations("settings.words");
  const errorMessage = useErrorMessage();
  const [adding, setAdding] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  const update = async (terms: string[]) => {
    setBusy(true);
    try {
      onChange(await api<SynonymGroup>(`/synonyms/${group.id}`, { method: "PATCH", body: { terms } }));
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const add = async () => {
    const next = parseTerms([...group.terms, adding].join(","));
    setAdding("");
    if (next.length !== group.terms.length) await update(next);
  };

  return (
    <li className="flex flex-wrap items-center gap-2 py-3">
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
        {group.terms.map((term) => (
          <span key={term} className="inline-flex items-center gap-1 rounded-lg bg-primary/[0.07] py-1 pe-1 ps-2.5 text-[13px] text-ink" dir="auto">
            {term}
            <button
              type="button"
              disabled={busy || group.terms.length <= 2}
              onClick={() => update(group.terms.filter((x) => x !== term))}
              aria-label={t("removeTerm", { term })}
              className="flex size-5 items-center justify-center rounded-md text-subtle hover:bg-ink/10 hover:text-ink disabled:opacity-30"
            >
              <X className="size-3" />
            </button>
          </span>
        ))}
        <form
          className="inline-flex items-center gap-1"
          onSubmit={(e) => {
            e.preventDefault();
            void add();
          }}
        >
          <input
            value={adding}
            onChange={(e) => setAdding(e.target.value)}
            placeholder={t("addTerm")}
            aria-label={t("addTerm")}
            dir="auto"
            className="h-7 w-28 rounded-lg border border-dashed border-line bg-transparent px-2 text-[13px] outline-none placeholder:text-subtle/70 focus:border-primary"
          />
          {adding.trim() ? (
            <Button type="submit" variant="ghost" size="icon-sm" aria-label={t("addTerm")} disabled={busy}>
              <Check />
            </Button>
          ) : null}
        </form>
      </div>
      <Button variant="danger-ghost" size="icon-sm" aria-label={t("deleteGroup")} disabled={busy} onClick={() => onDelete(group)}>
        <Trash2 />
      </Button>
    </li>
  );
}

export function SynonymsTab() {
  const t = useTranslations("settings.words");
  const errorMessage = useErrorMessage();
  const { data, error, loading, reload, setData } = useFetch<SynonymGroup[]>("/synonyms");
  const [value, setValue] = React.useState("");
  const [creating, setCreating] = React.useState(false);

  const terms = parseTerms(value);

  const create = async () => {
    setCreating(true);
    try {
      const created = await api<SynonymGroup>("/synonyms", { method: "POST", body: { terms } });
      setData((list) => [created, ...(list ?? [])]);
      setValue("");
      toast.success(t("created"));
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setCreating(false);
    }
  };

  const remove = async (group: SynonymGroup) => {
    const before = data;
    setData((list) => list?.filter((g) => g.id !== group.id));
    try {
      await api(`/synonyms/${group.id}`, { method: "DELETE" });
      toast.success(t("deleted"));
    } catch (err) {
      setData(() => before);
      toast.error(errorMessage(err));
    }
  };

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>{t("title")}</CardTitle>
          <CardDescription>{t("description")}</CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        <form
          className="flex flex-wrap items-start gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (terms.length >= 2) void create();
          }}
        >
          <div className="min-w-[220px] flex-1">
            <Input value={value} onChange={(e) => setValue(e.target.value)} placeholder={t("placeholder")} aria-label={t("newGroup")} dir="auto" />
            <p className="mt-1.5 text-xs text-subtle">{t("hint")}</p>
          </div>
          <Button type="submit" loading={creating} disabled={terms.length < 2}>
            {creating ? null : <Plus />}
            {t("newGroup")}
          </Button>
        </form>

        <div className="mt-5 border-t border-line">
          {error && !data ? (
            <ErrorState error={error} onRetry={reload} />
          ) : loading && !data ? (
            <div className="pt-4">
              <ListSkeleton rows={4} />
            </div>
          ) : !data || data.length === 0 ? (
            <EmptyState icon={<BookA />} title={t("emptyTitle")} description={t("emptyText")} />
          ) : (
            <ul className="divide-y divide-line/70">
              {data.map((g) => (
                <GroupRow key={g.id} group={g} onChange={(next) => setData((list) => list?.map((x) => (x.id === next.id ? next : x)))} onDelete={remove} />
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
