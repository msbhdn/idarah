import { useForm } from "@tanstack/react-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { useServerAction } from "@/hooks/use-server-action";
import type { MonthVerificationSummary } from "@/types/keuangan";
import { MONTH_LABELS } from "../rules";
import { unlockPeriodFormSchema } from "../schemas";
import { unlockFinancialPeriodFn } from "../server";

export function UnlockPeriodDialog({
  target,
  slug,
  onClose,
}: {
  target: MonthVerificationSummary | null;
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
          <DialogTitle>Buka Kembali Periode</DialogTitle>
          <DialogDescription>
            {target
              ? `Periode ${MONTH_LABELS[target.month]} ${target.year} akan dibuka kembali untuk koreksi transaksi.`
              : ""}
          </DialogDescription>
        </DialogHeader>
        {target && (
          <UnlockPeriodForm
            key={`${target.year}-${target.month}`}
            target={target}
            slug={slug}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function UnlockPeriodForm({
  target,
  slug,
  onClose,
}: {
  target: MonthVerificationSummary;
  slug?: string;
  onClose: () => void;
}) {
  const { busy, error, run } = useServerAction();

  const form = useForm({
    defaultValues: { reason: "" },
    validators: { onSubmit: unlockPeriodFormSchema },
    onSubmit: async ({ value }) => {
      const res = await run(
        () =>
          unlockFinancialPeriodFn({
            data: {
              slug,
              year: target.year,
              month: target.month,
              reason: value.reason,
            },
          }),
        { fallbackError: "Gagal membuka kembali periode." }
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
      <Alert>
        Tindakan ini tercatat permanen pada jejak audit lengkap dengan nama pembuka kunci, waktu,
        dan alasan.
      </Alert>
      <FieldGroup className="gap-4">
        <form.Field name="reason">
          {(field) => {
            const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
            return (
              <Field data-invalid={isInvalid}>
                <FieldLabel htmlFor="unlock-reason">Alasan Buka Kunci (min. 5 karakter)</FieldLabel>
                <Textarea
                  id="unlock-reason"
                  rows={3}
                  placeholder="Contoh: Koreksi bukti kwitansi listrik yang terlambat diserahkan"
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  aria-invalid={isInvalid}
                />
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
        <Button type="submit" variant="destructive" disabled={busy}>
          {busy ? "Membuka..." : "Buka Kembali Periode"}
        </Button>
      </div>
    </form>
  );
}
