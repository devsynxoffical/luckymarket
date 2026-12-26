"use client";

import * as React from "react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";
import type { FaqEntry, MessageView } from "@vyro/core/browser";
import { useErrorMessage } from "@/components/common/states";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { FieldHint, Input, Label, Textarea } from "@/components/ui/input";
import { api } from "@/lib/api";

/** Staff mark an assistant reply as wrong and write the right one. It is saved to the answers library. */
export function CorrectionDialog({
  message,
  question,
  onClose,
  onSaved,
}: {
  message: MessageView | null;
  question: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const t = useTranslations("inbox.correction");
  const tc = useTranslations("common");
  const errorMessage = useErrorMessage();
  const [q, setQ] = React.useState("");
  const [answer, setAnswer] = React.useState("");
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    if (message) {
      setQ(question);
      setAnswer("");
    }
  }, [message, question]);

  const save = async () => {
    if (!message) return;
    setBusy(true);
    try {
      await api<FaqEntry>(`/messages/${message.id}/correction`, { method: "POST", body: { answer: answer.trim(), question: q.trim() || undefined } });
      toast.success(t("saved"));
      onSaved();
      onClose();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={message !== null} onOpenChange={(open) => (!open ? onClose() : undefined)}>
      <DialogContent size="md" closeLabel={tc("close")}>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          <div>
            <Label htmlFor="corr-q">{t("question")}</Label>
            <Input id="corr-q" dir="auto" value={q} onChange={(e) => setQ(e.target.value)} />
          </div>
          <div>
            <p className="mb-1.5 text-[13px] font-medium">{t("original")}</p>
            <p className="max-h-32 overflow-y-auto whitespace-pre-wrap rounded-xl bg-canvas px-3.5 py-2.5 text-[13px] leading-relaxed text-subtle" dir="auto">
              {message?.text}
            </p>
          </div>
          <div>
            <Label htmlFor="corr-a">{t("better")}</Label>
            <Textarea id="corr-a" dir="auto" rows={4} value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder={t("betterPlaceholder")} autoFocus />
            <FieldHint>{t("hint")}</FieldHint>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={busy}>
            {tc("cancel")}
          </Button>
          <Button onClick={save} loading={busy} disabled={!answer.trim()}>
            {t("save")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
