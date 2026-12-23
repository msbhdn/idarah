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
import { formatRupiah } from "@/lib/format";
import type { FinancialTransactionItem } from "@/types/keuangan";
import { voidTransactionFormSchema } from "../schemas";
import { voidTransactionFn } from "../server";

export function VoidTransactionDialog({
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
          <DialogTitle>Batalkan Transaksi (Void)</DialogTitle>
          <DialogDescription>
            {target
              ? `${target.txNumber} - ${formatRupiah(target.amount)} (${target.description})`
              : ""}
          </DialogDescription>
        </DialogHeader>
        {target && (
          <VoidTransactionForm key={target.id} target={target} slug={slug} onClose={onClose} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function VoidTransactionForm({
  target,
  slug,
  onClose,
}: {
  target: FinancialTransactionItem;
  slug?: string;
  onClose: () => void;
}) {
  const { busy, error, run } = useServerAction();

  const form = useForm({
    defaultValues: { reason: "" },
    validators: { onSubmit: voidTransactionFormSchema },
    onSubmit: async ({ value }) => {
      const res = await run(
        () =>
          voidTransactionFn({
            data: { slug, id: target.id, reason: value.reason },
          }),
        { fallbackError: "Gagal membatalkan transaksi." }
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
        Transaksi yang di-void tetap tersimpan sebagai jejak audit, namun tidak lagi dihitung dalam
        saldo akun, pos dana, dan laporan.
      </Alert>
      <FieldGroup className="gap-4">
        <form.Field name="reason">
          {(field) => {
            const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
            return (
              <Field data-invalid={isInvalid}>
                <FieldLabel htmlFor="void-reason">Alasan Pembatalan (Wajib)</FieldLabel>
                <Textarea
                  id="void-reason"
                  rows={3}
                  placeholder="Contoh: Salah input nominal, dicatat ulang pada transaksi baru"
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
          {busy ? "Memproses..." : "Void Transaksi"}
        </Button>
      </div>
    </form>
  );
}
