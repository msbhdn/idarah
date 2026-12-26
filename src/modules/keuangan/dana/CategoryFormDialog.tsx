import { useForm } from "@tanstack/react-form";
import type { z } from "zod";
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
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import type { TxCategoryType } from "@/db/schema/keuangan";
import { useServerAction } from "@/hooks/use-server-action";
import type { TransactionCategoryItem } from "@/types/keuangan";
import { categoryFormSchema } from "../schemas";
import { createCategoryFn, updateCategoryFn } from "../server";

const CATEGORY_TYPE_LABELS: Record<TxCategoryType, string> = {
  INCOME: "Penerimaan",
  EXPENSE: "Pengeluaran",
};

const CATEGORY_TYPES: TxCategoryType[] = ["INCOME", "EXPENSE"];

interface CategoryFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slug?: string;
  editing: TransactionCategoryItem | null;
  defaultType?: TxCategoryType;
}

export function CategoryFormDialog({
  open,
  onOpenChange,
  slug,
  editing,
  defaultType = "INCOME",
}: CategoryFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {editing ? "Edit Kategori Transaksi" : "Tambah Kategori Transaksi"}
          </DialogTitle>
          <DialogDescription>
            Kategori digunakan untuk mengelompokkan pos penerimaan kas dan pengeluaran kas.
          </DialogDescription>
        </DialogHeader>
        <CategoryFormBody
          key={`${open ? "open" : "closed"}-${editing?.id ?? "new"}-${defaultType}`}
          slug={slug}
          editing={editing}
          defaultType={defaultType}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function CategoryFormBody({
  slug,
  editing,
  defaultType,
  onClose,
}: Omit<CategoryFormDialogProps, "open" | "onOpenChange"> & { onClose: () => void }) {
  const { busy, run } = useServerAction();

  const defaultValues: z.input<typeof categoryFormSchema> = {
    type: editing?.type ?? defaultType ?? "INCOME",
    name: editing?.name ?? "",
    isActive: editing?.isActive ?? true,
  };

  const form = useForm({
    defaultValues,
    validators: { onSubmit: categoryFormSchema },
    onSubmit: async ({ value }) => {
      const payload = {
        slug,
        type: value.type,
        name: value.name,
        isActive: value.isActive,
      };
      const res = await run(
        async () => {
          if (editing) {
            await updateCategoryFn({ data: { ...payload, id: editing.id } });
          } else {
            await createCategoryFn({ data: payload });
          }
        },
        { fallbackError: "Gagal menyimpan kategori transaksi." }
      );
      if (res.ok) {
        toast.add({
          type: "success",
          title: editing ? "Kategori transaksi diperbarui" : "Kategori transaksi ditambahkan",
          description: `Kategori "${value.name}" berhasil disimpan.`,
        });
        onClose();
        return;
      }

      toast.add({
        type: "error",
        title: "Gagal menyimpan kategori transaksi",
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
              <form.Field name="type">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="cat-type">Jenis Transaksi</FieldLabel>
                      <Select
                        items={CATEGORY_TYPE_LABELS}
                        value={field.state.value}
                        onValueChange={(v) => {
                          if (v) field.handleChange(v as TxCategoryType);
                        }}
                      >
                        <SelectTrigger id="cat-type" className="w-full" aria-invalid={isInvalid}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {CATEGORY_TYPES.map((t) => (
                              <SelectItem key={t} value={t}>
                                <span className="max-w-full whitespace-normal">
                                  {CATEGORY_TYPE_LABELS[t]}
                                </span>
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

              <form.Field name="name">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="cat-name">Nama Kategori</FieldLabel>
                      <Input
                        id="cat-name"
                        placeholder="Infaq Jumat / Listrik & Air"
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

              {editing && (
                <form.Field name="isActive">
                  {(field) => (
                    <Field orientation="horizontal">
                      <Checkbox
                        id="cat-active"
                        checked={field.state.value}
                        onCheckedChange={(v) => field.handleChange(v === true)}
                      />
                      <FieldLabel htmlFor="cat-active" className="cursor-pointer font-normal">
                        Kategori aktif
                      </FieldLabel>
                    </Field>
                  )}
                </form.Field>
              )}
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
          <span>{busy ? "Menyimpan..." : "Simpan"}</span>
        </Button>
      </DialogFooter>
    </form>
  );
}
