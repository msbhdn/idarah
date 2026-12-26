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
      <DialogContent>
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
  const { busy, run } = useServerAction();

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
      if (res.ok) {
        toast.add({
          type: "success",
          title: "Periode berhasil dibuka kembali",
          description: `Periode ${MONTH_LABELS[target.month]} ${target.year} telah dibuka kembali.`,
        });
        onClose();
        return;
      }

      toast.add({
        type: "error",
        title: "Gagal membuka kembali periode",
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
                Tindakan ini tercatat permanen pada jejak audit lengkap dengan nama pembuka kunci,
                waktu, dan alasan.
              </Alert>
              <form.Field name="reason">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="unlock-reason">
                        Alasan Buka Kunci (min. 5 karakter)
                      </FieldLabel>
                      <Textarea
                        id="unlock-reason"
                        rows={4}
                        className="min-h-28"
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
          </FieldSet>
        </div>
      </ScrollArea>

      <DialogFooter className="border-t pt-6">
        <Button type="button" variant="outline" className="px-4" disabled={busy} onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" variant="destructive" className="px-6" disabled={busy}>
          {busy && <Spinner data-icon="inline-start" />}
          <span>{busy ? "Memproses..." : "Buka Kembali Periode"}</span>
        </Button>
      </DialogFooter>
    </form>
  );
}
