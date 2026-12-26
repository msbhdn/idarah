import { useForm } from "@tanstack/react-form";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Field, FieldError, FieldGroup, FieldLabel, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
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
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-none data-[side=right]:md:max-w-lg">
        <SheetHeader className="border-b px-6 py-4 pr-12">
          <SheetTitle>{editing ? "Edit Bidang" : "Tambah Bidang Baru"}</SheetTitle>
          <SheetDescription>
            Atur nama, deskripsi, dan tupoksi bidang sesuai struktur DKM.
          </SheetDescription>
        </SheetHeader>
        <DepartmentFormBody
          key={`${open ? "open" : "closed"}-${editing?.id ?? "new"}`}
          slug={slug}
          editing={editing}
          defaultSortOrder={defaultSortOrder}
          onClose={() => onOpenChange(false)}
        />
      </SheetContent>
    </Sheet>
  );
}

function DepartmentFormBody({
  slug,
  editing,
  defaultSortOrder,
  onClose,
}: Omit<DepartmentFormDialogProps, "open" | "onOpenChange"> & { onClose: () => void }) {
  const { busy, run } = useServerAction();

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
      if (res.ok) {
        toast.add({
          type: "success",
          title: editing ? "Bidang diperbarui" : "Bidang ditambahkan",
          description: `Bidang "${value.name}" berhasil disimpan.`,
        });
        onClose();
        return;
      }

      toast.add({
        type: "error",
        title: "Gagal menyimpan bidang",
        description: res.error,
      });
    },
  });

  return (
    <form
      noValidate
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
    >
      <ScrollArea className="min-h-0 flex-1 overflow-hidden">
        <div className="px-6 py-6">
          <FieldSet className="min-w-0">
            <FieldGroup>
              <div className="grid gap-6 sm:grid-cols-3">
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
                      <Textarea
                        id="dept-desc"
                        rows={3}
                        className="min-h-15"
                        placeholder="Ringkasan ruang lingkup bidang"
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
                      <FieldLabel htmlFor="dept-tupoksi">
                        Tupoksi (Tugas Pokok &amp; Fungsi)
                      </FieldLabel>
                      <Textarea
                        id="dept-tupoksi"
                        rows={8}
                        className="min-h-25"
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
          </FieldSet>
        </div>
      </ScrollArea>

      <SheetFooter className="flex-col-reverse border-t px-6 py-4 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" className="px-4" disabled={busy} onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" className="px-6" disabled={busy}>
          {busy && <Spinner data-icon="inline-start" />}
          <span>{busy ? "Menyimpan..." : "Simpan"}</span>
        </Button>
      </SheetFooter>
    </form>
  );
}
