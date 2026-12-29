import { useForm } from "@tanstack/react-form";
import type { z } from "zod";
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
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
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
  const { busy, run } = useServerAction();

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
      if (res.ok) {
        toast.add({
          type: "success",
          title: "Hasil verifikasi disimpan",
          description: `Transaksi ${target.txNumber} ditandai ${DECISION_LABELS[value.verificationStatus]}.`,
        });
        onClose();
        return;
      }

      toast.add({
        type: "error",
        title: "Gagal menyimpan hasil verifikasi",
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
              {target.isPeriodLocked && (
                <Alert>
                  Periode bulan ini sudah Tutup Buku. Pengawas tetap dapat memberikan status
                  verifikasi maupun catatan klarifikasi.
                </Alert>
              )}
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
                            <SelectItem value="VERIFIED">
                              <span className="max-w-full whitespace-normal">
                                {DECISION_LABELS.VERIFIED}
                              </span>
                            </SelectItem>
                            <SelectItem value="NEEDS_CLARIFICATION">
                              <span className="max-w-full whitespace-normal">
                                {DECISION_LABELS.NEEDS_CLARIFICATION}
                              </span>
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
          </FieldSet>
        </div>
      </ScrollArea>

      <DialogFooter className="border-t pt-6">
        <Button type="button" variant="outline" className="px-4" disabled={busy} onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" className="px-6" disabled={busy}>
          {busy && <Spinner data-icon="inline-start" />}
          <span>{busy ? "Menyimpan..." : "Simpan Verifikasi"}</span>
        </Button>
      </DialogFooter>
    </form>
  );
}
