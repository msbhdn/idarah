import { useForm } from "@tanstack/react-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel, FieldSet } from "@/components/ui/field";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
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
  const { busy, run } = useServerAction();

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
      if (res.ok) {
        toast.add({
          type: "success",
          title: "Transaksi dibatalkan",
          description: `Transaksi ${target.txNumber} telah ditandai Void.`,
        });
        onClose();
        return;
      }

      toast.add({
        type: "error",
        title: "Gagal membatalkan transaksi",
        description: res.error,
      });
    },
  });

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
    >
      <ScrollArea className="-mx-4 **:data-[slot=scroll-area-viewport]:max-h-[60vh]">
        <div className="px-4 pt-1 pb-6">
          <FieldSet className="min-w-0">
            <FieldGroup>
              <Alert>
                Transaksi yang di-void tetap tersimpan sebagai jejak audit, namun tidak lagi
                dihitung dalam saldo akun, pos dana, dan laporan.
              </Alert>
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
          </FieldSet>
        </div>
      </ScrollArea>

      <DialogFooter className="border-t pt-6">
        <Button type="button" variant="outline" className="px-4" disabled={busy} onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" variant="destructive" className="px-6" disabled={busy}>
          {busy && <Spinner data-icon="inline-start" />}
          <span>{busy ? "Memproses..." : "Void Transaksi"}</span>
        </Button>
      </DialogFooter>
    </form>
  );
}
