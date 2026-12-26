import { useForm } from "@tanstack/react-form";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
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
  const { busy, run } = useServerAction();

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
      if (res.ok) {
        toast.add({
          type: "success",
          title: "Progres program kerja diperbarui",
          description: `Progres "${program.title}" sekarang ${value.progressPct}%.`,
        });
        onClose();
        return;
      }

      toast.add({
        type: "error",
        title: "Gagal memperbarui progres",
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
              <form.Field name="progressPct">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="prg-pct">
                        Persentase Progres ({field.state.value}%)
                      </FieldLabel>
                      <Input
                        id="prg-pct"
                        type="number"
                        min={0}
                        max={100}
                        value={field.state.value}
                        onBlur={field.handleBlur}
                        onChange={(e) =>
                          field.handleChange(
                            Math.min(100, Math.max(0, Number(e.target.value) || 0))
                          )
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
          </FieldSet>
        </div>
      </ScrollArea>

      <DialogFooter className="border-t pt-6">
        <Button type="button" variant="outline" className="px-4" disabled={busy} onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" className="px-6" disabled={busy}>
          {busy && <Spinner data-icon="inline-start" />}
          <span>{busy ? "Menyimpan..." : "Simpan Progres"}</span>
        </Button>
      </DialogFooter>
    </form>
  );
}
