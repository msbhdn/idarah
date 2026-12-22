import { useForm } from "@tanstack/react-form";
import type { z } from "zod";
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
import { Textarea } from "@/components/ui/textarea";
import { useServerAction } from "@/hooks/use-server-action";
import type { DepartmentItem } from "@/types/kelembagaan";
import { departmentFormSchema } from "../schemas";
import { createDepartmentFn, updateDepartmentFn } from "../server";

interface DepartmentFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slug?: string;
  editing: DepartmentItem | null;
  defaultSortOrder: number;
}

export function DepartmentFormDialog({
  open,
  onOpenChange,
  slug,
  editing,
  defaultSortOrder,
}: DepartmentFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit Bidang" : "Tambah Bidang Baru"}</DialogTitle>
          <DialogDescription>
            Atur nama, deskripsi, dan tupoksi bidang sesuai struktur DKM.
          </DialogDescription>
        </DialogHeader>
        <DepartmentFormBody
          key={`${open ? "open" : "closed"}-${editing?.id ?? "new"}`}
          slug={slug}
          editing={editing}
          defaultSortOrder={defaultSortOrder}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function DepartmentFormBody({
  slug,
  editing,
  defaultSortOrder,
  onClose,
}: Omit<DepartmentFormDialogProps, "open" | "onOpenChange"> & { onClose: () => void }) {
  const { busy, error, run } = useServerAction();

  const defaultValues: z.input<typeof departmentFormSchema> = {
    name: editing?.name ?? "",
    code: editing?.code ?? "",
    description: editing?.description ?? "",
    tupoksi: editing?.tupoksi ?? "",
    sortOrder: editing?.sortOrder ?? defaultSortOrder,
    isActive: editing?.isActive ?? true,
  };

  const form = useForm({
    defaultValues,
    validators: {
      onSubmit: departmentFormSchema,
    },
    onSubmit: async ({ value }) => {
      const payload = {
        slug,
        name: value.name,
        code: value.code || null,
        description: value.description || null,
        tupoksi: value.tupoksi || null,
        sortOrder: value.sortOrder,
      };
      const res = await run(
        async () => {
          if (editing) {
            await updateDepartmentFn({
              data: { ...payload, id: editing.id, isActive: value.isActive },
            });
          } else {
            await createDepartmentFn({ data: payload });
          }
        },
        { fallbackError: "Gagal menyimpan bidang." }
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
        <div className="grid gap-3 sm:grid-cols-3">
          <form.Field name="name">
            {(field) => {
              const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
              return (
                <Field data-invalid={isInvalid} className="sm:col-span-2">
                  <FieldLabel htmlFor="dept-name">Nama Bidang</FieldLabel>
                  <Input
                    id="dept-name"
                    placeholder="Imarah (Peribadatan & Dakwah)"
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

          <form.Field name="code">
            {(field) => {
              const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
              return (
                <Field data-invalid={isInvalid}>
                  <FieldLabel htmlFor="dept-code">Kode (Opsional)</FieldLabel>
                  <Input
                    id="dept-code"
                    placeholder="IMR"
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

        <form.Field name="description">
          {(field) => {
            const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
            return (
              <Field data-invalid={isInvalid}>
                <FieldLabel htmlFor="dept-desc">Deskripsi Ringkas</FieldLabel>
                <Input
                  id="dept-desc"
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

        <form.Field name="tupoksi">
          {(field) => {
            const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
            return (
              <Field data-invalid={isInvalid}>
                <FieldLabel htmlFor="dept-tupoksi">Tupoksi (Tugas Pokok &amp; Fungsi)</FieldLabel>
                <Textarea
                  id="dept-tupoksi"
                  rows={4}
                  placeholder="- Menyusun jadwal imam dan khatib&#10;- Menyelenggarakan kajian rutin"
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

        <div className="grid items-center gap-3 sm:grid-cols-2">
          <form.Field name="sortOrder">
            {(field) => {
              const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
              return (
                <Field data-invalid={isInvalid}>
                  <FieldLabel htmlFor="dept-sort">Urutan Tampil</FieldLabel>
                  <Input
                    id="dept-sort"
                    type="number"
                    min={0}
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(Number(e.target.value) || 0)}
                    aria-invalid={isInvalid}
                  />
                  {isInvalid && <FieldError errors={field.state.meta.errors} />}
                </Field>
              );
            }}
          </form.Field>

          {editing && (
            <form.Field name="isActive">
              {(field) => (
                <Field orientation="horizontal" className="sm:pt-5">
                  <Checkbox
                    id="dept-active"
                    checked={field.state.value}
                    onCheckedChange={(v) => field.handleChange(v === true)}
                  />
                  <FieldLabel htmlFor="dept-active" className="cursor-pointer font-normal">
                    Bidang aktif
                  </FieldLabel>
                </Field>
              )}
            </form.Field>
          )}
        </div>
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
