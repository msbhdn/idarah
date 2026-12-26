import { useForm } from "@tanstack/react-form";
import { useMemo } from "react";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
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
import type { BoardPeriodItem, LegalDocOption } from "@/types/kelembagaan";
import { LEGAL_CATEGORY_LABELS } from "../rules";
import { boardPeriodFormSchema } from "../schemas";
import { createBoardPeriodFn, updateBoardPeriodFn } from "../server";

type DecreeOption = { value: string; label: string };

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
  const { busy, run } = useServerAction();

  const decreeOptions = useMemo<DecreeOption[]>(
    () =>
      legalDocs.map((doc) => ({
        value: doc.id,
        label: `[${LEGAL_CATEGORY_LABELS[doc.category]}] ${doc.title}${doc.documentNumber ? ` (${doc.documentNumber})` : ""}`,
      })),
    [legalDocs]
  );

  const defaultValues: z.input<typeof boardPeriodFormSchema> = {
    name: editing?.name ?? "",
    startDate: editing?.startDate ?? "",
    endDate: editing?.endDate ?? "",
    decreeDocumentId: editing?.decreeDocumentId ?? "",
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
        decreeDocumentId: value.decreeDocumentId || null,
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
      if (res.ok) {
        toast.add({
          type: "success",
          title: editing ? "Periode kepengurusan diperbarui" : "Periode kepengurusan ditambahkan",
          description: `Periode "${value.name}" berhasil disimpan.`,
        });
        onClose();
        return;
      }

      toast.add({
        type: "error",
        title: "Gagal menyimpan periode kepengurusan",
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

              <div className="grid gap-6 sm:grid-cols-2">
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
                          className="appearance-none max-w-full"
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
                          className="appearance-none max-w-full"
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
                  const selectedDoc =
                    decreeOptions.find((opt) => opt.value === field.state.value) ?? null;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="per-decree">
                        Dokumen SK Pengangkatan (Opsional)
                      </FieldLabel>
                      <Combobox
                        items={decreeOptions}
                        value={selectedDoc}
                        onValueChange={(opt) => field.handleChange(opt?.value ?? "")}
                        isItemEqualToValue={(item, val) => item.value === val.value}
                        autoHighlight
                      >
                        <ComboboxInput
                          id="per-decree"
                          placeholder="Cari atau pilih dokumen legalitas"
                          showClear
                          onBlur={field.handleBlur}
                          aria-invalid={isInvalid}
                        />
                        <ComboboxContent>
                          <ComboboxEmpty>Dokumen legalitas tidak ditemukan.</ComboboxEmpty>
                          <ComboboxList>
                            {(item: DecreeOption) => (
                              <ComboboxItem key={item.value} value={item}>
                                {item.label}
                              </ComboboxItem>
                            )}
                          </ComboboxList>
                        </ComboboxContent>
                      </Combobox>
                      {isInvalid && <FieldError errors={field.state.meta.errors} />}
                    </Field>
                  );
                }}
              </form.Field>
            </FieldGroup>
          </FieldSet>
        </div>
      </ScrollArea>

      <DialogFooter className="pt-6 border-t">
        <Button type="button" variant="outline" className="px-4" disabled={busy} onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" className="px-6" disabled={busy}>
          {busy && <Spinner data-icon="inline-start" />}
          <span>{busy ? "Menyimpan..." : "Simpan"}</span>
        </Button>
      </DialogFooter>
    </form>
  );
}
