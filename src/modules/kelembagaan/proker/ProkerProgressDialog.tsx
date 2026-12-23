import { useForm } from "@tanstack/react-form";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useServerAction } from "@/hooks/use-server-action";
import type { WorkProgramItem } from "@/types/kelembagaan";
import { workProgramProgressFormSchema } from "../schemas";
import { updateWorkProgramFn } from "../server";

export function ProkerProgressDialog({
  program,
  slug,
  onClose,
}: {
  program: WorkProgramItem | null;
  slug?: string;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={program !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Perbarui Progres</DialogTitle>
          <DialogDescription>{program?.title}</DialogDescription>
        </DialogHeader>
        {program && (
          <ProkerProgressForm key={program.id} program={program} slug={slug} onClose={onClose} />
        )}
      </DialogContent>
    </Dialog>
  );
}

function ProkerProgressForm({
  program,
  slug,
  onClose,
}: {
  program: WorkProgramItem;
  slug?: string;
  onClose: () => void;
}) {
  const { busy, error, run } = useServerAction();

  const form = useForm({
    defaultValues: {
      progressPct: program.progressPct,
      isPublic: program.isPublic,
    },
    validators: {
      onSubmit: workProgramProgressFormSchema,
    },
    onSubmit: async ({ value }) => {
      const res = await run(
        () =>
          updateWorkProgramFn({
            data: {
              slug,
              id: program.id,
              progressPct: value.progressPct,
              isPublic: value.isPublic,
            },
          }),
        { fallbackError: "Gagal memperbarui progres." }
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
        <form.Field name="progressPct">
          {(field) => {
            const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
            return (
              <Field data-invalid={isInvalid}>
                <FieldLabel htmlFor="prg-pct">Persentase Progres ({field.state.value}%)</FieldLabel>
                <Input
                  id="prg-pct"
                  type="number"
                  min={0}
                  max={100}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) =>
                    field.handleChange(Math.min(100, Math.max(0, Number(e.target.value) || 0)))
                  }
                  aria-invalid={isInvalid}
                />
                {isInvalid && <FieldError errors={field.state.meta.errors} />}
              </Field>
            );
          }}
        </form.Field>

        <form.Field name="isPublic">
          {(field) => (
            <Field orientation="horizontal">
              <Checkbox
                id="prg-public"
                checked={field.state.value}
                onCheckedChange={(v) => field.handleChange(v === true)}
              />
              <FieldLabel htmlFor="prg-public" className="cursor-pointer font-normal">
                Tampilkan di Halaman Publik Transparan
              </FieldLabel>
            </Field>
          )}
        </form.Field>
      </FieldGroup>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" disabled={busy}>
          Simpan Progres
        </Button>
      </div>
    </form>
  );
}
