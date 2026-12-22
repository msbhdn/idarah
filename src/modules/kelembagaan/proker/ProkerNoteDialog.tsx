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
import type { WorkProgramItem } from "@/types/kelembagaan";
import { workProgramNoteFormSchema } from "../schemas";
import { transitionWorkProgramFn } from "../server";

export type ProkerNoteTarget = {
  program: WorkProgramItem;
  toStatus: "DRAFT" | "CANCELLED";
};

export function ProkerNoteDialog({
  target,
  slug,
  onClose,
}: {
  target: ProkerNoteTarget | null;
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
          <DialogTitle>
            {target?.toStatus === "DRAFT" ? "Kembalikan untuk Revisi" : "Batalkan Program"}
          </DialogTitle>
          <DialogDescription>{target?.program.title}</DialogDescription>
        </DialogHeader>
        {target && (
          <ProkerNoteForm
            key={`${target.program.id}-${target.toStatus}`}
            target={target}
            slug={slug}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ProkerNoteForm({
  target,
  slug,
  onClose,
}: {
  target: ProkerNoteTarget;
  slug?: string;
  onClose: () => void;
}) {
  const { busy, error, run } = useServerAction();
  const isDraft = target.toStatus === "DRAFT";

  const form = useForm({
    defaultValues: {
      note: "",
    },
    validators: {
      onSubmit: workProgramNoteFormSchema,
    },
    onSubmit: async ({ value }) => {
      const res = await run(
        () =>
          transitionWorkProgramFn({
            data: {
              slug,
              id: target.program.id,
              toStatus: target.toStatus,
              note: value.note,
            },
          }),
        { fallbackError: "Gagal mengubah status program kerja." }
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
      <FieldGroup className="gap-4">
        <form.Field name="note">
          {(field) => {
            const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
            return (
              <Field data-invalid={isInvalid}>
                <FieldLabel htmlFor="trn-note">
                  {isDraft ? "Catatan Revisi" : "Alasan Pembatalan"}
                </FieldLabel>
                <Textarea
                  id="trn-note"
                  rows={3}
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
        <Button type="submit" variant={isDraft ? "default" : "destructive"} disabled={busy}>
          {isDraft ? "Kirim Revisi" : "Batalkan Program"}
        </Button>
      </div>
    </form>
  );
}
