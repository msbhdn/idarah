import { useForm } from "@tanstack/react-form";
import type { z } from "zod";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useServerAction } from "@/hooks/use-server-action";
import { formatRupiah } from "@/lib/format";
import type { FinancialTransactionItem } from "@/types/keuangan";
import { verifyTransactionFormSchema } from "../schemas";
import { verifyTransactionFn } from "../server";

const DECISION_LABELS = {
  VERIFIED: "Terverifikasi",
  NEEDS_CLARIFICATION: "Perlu Klarifikasi",
} as const;

type VerificationDecision = keyof typeof DECISION_LABELS;

export function VerifyTransactionDialog({
  target,
  slug,
  onClose,
}: {
  target: FinancialTransactionItem | null;
  slug?: string;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={target !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Verifikasi Pengawas</DialogTitle>
          <DialogDescription>
            {target
              ? `${target.txNumber} - ${formatRupiah(target.amount)} (${target.description})`
              : ""}
          </DialogDescription>
        </DialogHeader>
        {target && (
          <VerifyTransactionForm key={target.id} target={target} slug={slug} onClose={onClose} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function VerifyTransactionForm({
  target,
  slug,
  onClose,
}: {
  target: FinancialTransactionItem;
  slug?: string;
  onClose: () => void;
}) {
  const { busy, error, run } = useServerAction();

  const defaultValues: z.input<typeof verifyTransactionFormSchema> = {
    verificationStatus:
      target.verificationStatus === "NEEDS_CLARIFICATION" ? "NEEDS_CLARIFICATION" : "VERIFIED",
    note: target.verificationNote ?? "",
  };

  const form = useForm({
    defaultValues,
    validators: { onSubmit: verifyTransactionFormSchema },
    onSubmit: async ({ value }) => {
      const res = await run(
        () =>
          verifyTransactionFn({
            data: {
              slug,
              id: target.id,
              verificationStatus: value.verificationStatus,
              note: value.note || null,
            },
          }),
        { fallbackError: "Gagal menyimpan hasil verifikasi." }
      );
      if (res.ok) onClose();
    },
  });

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
    >
      {error && <Alert variant="destructive">{error}</Alert>}
      {target.isPeriodLocked && (
        <Alert>
          Periode bulan ini sudah Tutup Buku. Pengawas tetap dapat memberikan status verifikasi
          maupun catatan klarifikasi.
        </Alert>
      )}
      <FieldGroup className="gap-4">
        <form.Field name="verificationStatus">
          {(field) => {
            const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
            return (
              <Field data-invalid={isInvalid}>
                <FieldLabel htmlFor="ver-status">Keputusan Verifikasi</FieldLabel>
                <Select
                  items={DECISION_LABELS}
                  value={field.state.value}
                  onValueChange={(v) => {
                    if (v) field.handleChange(v as VerificationDecision);
                  }}
                >
                  <SelectTrigger id="ver-status" className="w-full" aria-invalid={isInvalid}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value="VERIFIED">{DECISION_LABELS.VERIFIED}</SelectItem>
                      <SelectItem value="NEEDS_CLARIFICATION">
                        {DECISION_LABELS.NEEDS_CLARIFICATION}
                      </SelectItem>
                    </SelectGroup>
                  </SelectContent>
                </Select>
                {isInvalid && <FieldError errors={field.state.meta.errors} />}
              </Field>
            );
          }}
        </form.Field>

        <form.Field name="note">
          {(field) => {
            const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
            return (
              <Field data-invalid={isInvalid}>
                <FieldLabel htmlFor="ver-note">Catatan Pengawas</FieldLabel>
                <Textarea
                  id="ver-note"
                  rows={3}
                  placeholder="Wajib minimal 3 karakter jika status Perlu Klarifikasi"
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  aria-invalid={isInvalid}
                />
                <FieldDescription>
                  Opsional untuk Terverifikasi; wajib diisi bila meminta klarifikasi.
                </FieldDescription>
                {isInvalid && <FieldError errors={field.state.meta.errors} />}
              </Field>
            );
          }}
        </form.Field>
      </FieldGroup>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? "Menyimpan..." : "Simpan Verifikasi"}
        </Button>
      </div>
    </form>
  );
}
