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
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useServerAction } from "@/hooks/use-server-action";
import type { BoardPeriodItem, LegalDocOption } from "@/types/kelembagaan";
import { LEGAL_CATEGORY_LABELS } from "../rules";
import { boardPeriodFormSchema } from "../schemas";
import { createBoardPeriodFn, updateBoardPeriodFn } from "../server";

const NO_DECREE = "__NONE__";

interface PeriodeFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slug?: string;
  editing: BoardPeriodItem | null;
  legalDocs: LegalDocOption[];
}

export function PeriodeFormDialog({
  open,
  onOpenChange,
  slug,
  editing,
  legalDocs,
}: PeriodeFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{editing ? "Edit Periode" : "Tambah Periode Baru"}</DialogTitle>
          <DialogDescription>
            Periode baru dibuat sebagai Draf dan dapat diaktifkan oleh Admin/Ketua.
          </DialogDescription>
        </DialogHeader>
        <PeriodeFormBody
          key={`${open ? "open" : "closed"}-${editing?.id ?? "new"}`}
          slug={slug}
          editing={editing}
          legalDocs={legalDocs}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function PeriodeFormBody({
  slug,
  editing,
  legalDocs,
  onClose,
}: Omit<PeriodeFormDialogProps, "open" | "onOpenChange"> & { onClose: () => void }) {
  const { busy, error, run } = useServerAction();

  const decreeItems: Record<string, string> = {
    [NO_DECREE]: "Tidak ditautkan",
    ...Object.fromEntries(
      legalDocs.map((doc) => [
        doc.id,
        `[${LEGAL_CATEGORY_LABELS[doc.category]}] ${doc.title}${doc.documentNumber ? ` (${doc.documentNumber})` : ""}`,
      ])
    ),
  };

  const defaultValues: z.input<typeof boardPeriodFormSchema> = {
    name: editing?.name ?? "",
    startDate: editing?.startDate ?? "",
    endDate: editing?.endDate ?? "",
    decreeDocumentId: editing?.decreeDocumentId ?? NO_DECREE,
  };

  const form = useForm({
    defaultValues,
    validators: {
      onSubmit: boardPeriodFormSchema,
    },
    onSubmit: async ({ value }) => {
      const payload = {
        slug,
        name: value.name,
        startDate: value.startDate,
        endDate: value.endDate,
        decreeDocumentId: value.decreeDocumentId === NO_DECREE ? null : value.decreeDocumentId,
      };
      const res = await run(
        async () => {
          if (editing) {
            await updateBoardPeriodFn({ data: { ...payload, id: editing.id } });
          } else {
            await createBoardPeriodFn({ data: payload });
          }
        },
        { fallbackError: "Gagal menyimpan periode kepengurusan." }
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
        <form.Field name="name">
          {(field) => {
            const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
            return (
              <Field data-invalid={isInvalid}>
                <FieldLabel htmlFor="per-name">Nama Periode</FieldLabel>
                <Input
                  id="per-name"
                  placeholder="Periode 2026-2029"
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

        <div className="grid gap-3 sm:grid-cols-2">
          <form.Field name="startDate">
            {(field) => {
              const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
              return (
                <Field data-invalid={isInvalid}>
                  <FieldLabel htmlFor="per-start">Tanggal Mulai</FieldLabel>
                  <Input
                    id="per-start"
                    type="date"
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

          <form.Field name="endDate">
            {(field) => {
              const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
              return (
                <Field data-invalid={isInvalid}>
                  <FieldLabel htmlFor="per-end">Tanggal Selesai</FieldLabel>
                  <Input
                    id="per-end"
                    type="date"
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
        </div>

        <form.Field name="decreeDocumentId">
          {(field) => {
            const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
            return (
              <Field data-invalid={isInvalid}>
                <FieldLabel htmlFor="per-decree">Dokumen SK Pengangkatan (Opsional)</FieldLabel>
                <Select
                  items={decreeItems}
                  value={field.state.value}
                  onValueChange={(v) => {
                    if (v) field.handleChange(v);
                  }}
                >
                  <SelectTrigger id="per-decree" className="w-full" aria-invalid={isInvalid}>
                    <SelectValue placeholder="Pilih dokumen legalitas" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectGroup>
                      <SelectItem value={NO_DECREE}>Tidak ditautkan</SelectItem>
                      {legalDocs.map((doc) => (
                        <SelectItem key={doc.id} value={doc.id}>
                          [{LEGAL_CATEGORY_LABELS[doc.category]}] {doc.title}
                          {doc.documentNumber ? ` (${doc.documentNumber})` : ""}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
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
          {busy ? "Menyimpan..." : "Simpan"}
        </Button>
      </div>
    </form>
  );
}
