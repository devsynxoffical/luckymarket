"use client";

import * as React from "react";
import { Pencil, Plus, Trash2, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { toast } from "sonner";
import type { Role, UserView } from "@vyro/core/browser";
import { Avatar } from "@/components/common/avatar";
import { ConfirmDialog } from "@/components/common/confirm";
import { EmptyState, ErrorState, ListSkeleton, useErrorMessage } from "@/components/common/states";
import { useShell } from "@/components/shell/context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FieldHint, Input, Label, Select } from "@/components/ui/input";
import { Table, TableWrap, Td, Th, Tr } from "@/components/ui/table";
import { Tooltip } from "@/components/ui/tooltip";
import { api, useFetch } from "@/lib/api";
import { formatDate } from "@/lib/utils";

interface Draft {
  id: string | null;
  name: string;
  email: string;
  role: Role;
  password: string;
}

export function TeamTab() {
  const t = useTranslations("settings.team");
  const tc = useTranslations("common");
  const ts = useTranslations("shell");
  const locale = useLocale();
  const { user: me } = useShell();
  const errorMessage = useErrorMessage();
  const { data, error, loading, reload, setData } = useFetch<UserView[]>("/users");
  const [draft, setDraft] = React.useState<Draft | null>(null);
  const [saving, setSaving] = React.useState(false);
  const [deleting, setDeleting] = React.useState<UserView | null>(null);

  const emailValid = !!draft && /^\S+@\S+\.\S+$/.test(draft.email.trim());
  const passwordValid = !!draft && (draft.id ? draft.password === "" || draft.password.length >= 8 : draft.password.length >= 8);
  const valid = !!draft && draft.name.trim() !== "" && (draft.id !== null || emailValid) && passwordValid;

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      if (draft.id) {
        const updated = await api<UserView>(`/users/${draft.id}`, {
          method: "PATCH",
          body: { name: draft.name.trim(), role: draft.role, ...(draft.password ? { password: draft.password } : {}) },
        });
        setData((list) => list?.map((u) => (u.id === updated.id ? updated : u)));
        toast.success(t("toasts.updated"));
      } else {
        const created = await api<UserView>("/users", {
          method: "POST",
          body: { name: draft.name.trim(), email: draft.email.trim().toLowerCase(), role: draft.role, password: draft.password },
        });
        setData((list) => [...(list ?? []), created]);
        toast.success(t("toasts.created"));
      }
      setDraft(null);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!deleting) return;
    try {
      await api(`/users/${deleting.id}`, { method: "DELETE" });
      setData((list) => list?.filter((u) => u.id !== deleting.id));
      toast.success(t("toasts.deleted"));
    } catch (err) {
      toast.error(errorMessage(err));
      throw err;
    }
  };

  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <div>
          <CardTitle>{t("title")}</CardTitle>
          <CardDescription>{t("description")}</CardDescription>
        </div>
        <Button size="sm" onClick={() => setDraft({ id: null, name: "", email: "", role: "agent", password: "" })}>
          <Plus />
          {t("add")}
        </Button>
      </CardHeader>

      {error && !data ? (
        <ErrorState error={error} onRetry={reload} />
      ) : loading && !data ? (
        <div className="px-6 pb-6">
          <ListSkeleton rows={3} />
        </div>
      ) : !data || data.length === 0 ? (
        <EmptyState icon={<Users />} title={t("empty")} />
      ) : (
        <TableWrap>
          <Table className="min-w-[560px]">
            <thead>
              <tr>
                <Th>{t("cols.person")}</Th>
                <Th>{t("cols.role")}</Th>
                <Th>{t("cols.added")}</Th>
                <Th className="text-end">{tc("actions")}</Th>
              </tr>
            </thead>
            <tbody>
              {data.map((u) => (
                <Tr key={u.id}>
                  <Td>
                    <span className="flex items-center gap-3">
                      <Avatar name={u.name} seed={u.email} className="size-9" />
                      <span className="min-w-0">
                        <span className="block truncate font-medium">
                          {u.name}
                          {u.id === me.id ? <span className="ms-2 text-xs font-normal text-subtle">{t("you")}</span> : null}
                        </span>
                        <span className="block truncate text-xs text-subtle rtl:text-right" dir="ltr">
                          {u.email}
                        </span>
                      </span>
                    </span>
                  </Td>
                  <Td>
                    <Badge tone={u.role === "admin" ? "primary" : "outline"}>{u.role === "admin" ? ts("roleAdmin") : ts("roleAgent")}</Badge>
                  </Td>
                  <Td className="whitespace-nowrap text-xs text-subtle">{formatDate(u.createdAt, locale)}</Td>
                  <Td className="text-end">
                    <span className="inline-flex">
                      <Tooltip label={tc("edit")}>
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={tc("edit")}
                          onClick={() => setDraft({ id: u.id, name: u.name, email: u.email, role: u.role, password: "" })}
                        >
                          <Pencil />
                        </Button>
                      </Tooltip>
                      <Tooltip label={u.id === me.id ? t("cannotDeleteSelf") : tc("delete")}>
                        <span>
                          <Button variant="danger-ghost" size="icon-sm" aria-label={tc("delete")} disabled={u.id === me.id} onClick={() => setDeleting(u)}>
                            <Trash2 />
                          </Button>
                        </span>
                      </Tooltip>
                    </span>
                  </Td>
                </Tr>
              ))}
            </tbody>
          </Table>
        </TableWrap>
      )}

      <div className="border-t border-line px-5 py-4 text-xs leading-relaxed text-subtle sm:px-6">
        <p>
          <span className="font-medium text-ink">{ts("roleAdmin")}:</span> {t("roles.admin")}
        </p>
        <p className="mt-1">
          <span className="font-medium text-ink">{ts("roleAgent")}:</span> {t("roles.agent")}
        </p>
      </div>

      <Dialog open={draft !== null} onOpenChange={(open) => (!open ? setDraft(null) : undefined)}>
        <DialogContent size="md" closeLabel={tc("close")}>
          <DialogHeader>
            <DialogTitle>{draft?.id ? t("form.editTitle") : t("form.newTitle")}</DialogTitle>
            <DialogDescription>{t("form.description")}</DialogDescription>
          </DialogHeader>
          {draft ? (
            <DialogBody className="space-y-4">
              <div>
                <Label htmlFor="user-name">{t("form.name")}</Label>
                <Input id="user-name" dir="auto" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} autoFocus autoComplete="off" />
              </div>
              <div>
                <Label htmlFor="user-email">{t("form.email")}</Label>
                <Input
                  id="user-email"
                  type="email"
                  dir="ltr"
                  value={draft.email}
                  disabled={draft.id !== null}
                  onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                  autoComplete="off"
                />
                {draft.id ? <FieldHint>{t("form.emailLocked")}</FieldHint> : null}
              </div>
              <div>
                <Label htmlFor="user-role">{t("form.role")}</Label>
                <Select
                  id="user-role"
                  value={draft.role}
                  disabled={draft.id === me.id}
                  onChange={(e) => setDraft({ ...draft, role: e.target.value as Role })}
                >
                  <option value="agent">{ts("roleAgent")}</option>
                  <option value="admin">{ts("roleAdmin")}</option>
                </Select>
                {draft.id === me.id ? <FieldHint>{t("form.ownRole")}</FieldHint> : null}
              </div>
              <div>
                <Label htmlFor="user-pass">{draft.id ? t("form.newPassword") : t("form.password")}</Label>
                <Input
                  id="user-pass"
                  type="password"
                  dir="ltr"
                  value={draft.password}
                  onChange={(e) => setDraft({ ...draft, password: e.target.value })}
                  autoComplete="new-password"
                  aria-invalid={!passwordValid}
                />
                <FieldHint>{draft.id ? t("form.newPasswordHint") : t("form.passwordHint")}</FieldHint>
              </div>
            </DialogBody>
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setDraft(null)} disabled={saving}>
              {tc("cancel")}
            </Button>
            <Button onClick={save} loading={saving} disabled={!valid}>
              {draft?.id ? tc("saveChanges") : t("form.create")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => (!open ? setDeleting(null) : undefined)}
        title={t("deleteTitle", { name: deleting?.name ?? "" })}
        description={t("deleteText")}
        confirmLabel={tc("delete")}
        onConfirm={remove}
      />
    </Card>
  );
}
