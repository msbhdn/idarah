import { useForm } from "@tanstack/react-form";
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
  const { busy, run } = useServerAction();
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
      if (res.ok) {
        toast.add({
          type: "success",
          title: isDraft ? "Program dikembalikan untuk revisi" : "Program kerja dibatalkan",
          description: `Program "${target.program.title}" telah diperbarui.`,
        });
        onClose();
        return;
      }

      toast.add({
        type: "error",
        title: "Gagal mengubah status program kerja",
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
                        rows={4}
                        className="min-h-28"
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
        <Button
          type="submit"
          variant={isDraft ? "default" : "destructive"}
          className="px-6"
          disabled={busy}
        >
          {busy && <Spinner data-icon="inline-start" />}
          <span>{busy ? "Memproses..." : isDraft ? "Kirim Revisi" : "Batalkan Program"}</span>
        </Button>
      </DialogFooter>
    </form>
  );
}
