import { useForm } from "@tanstack/react-form";
import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { ScrollArea, ScrollBar } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { toast } from "@/components/ui/toast";
import { useServerAction, type ActionResult } from "@/hooks/use-server-action";
import { formatNumber, formatRupiah } from "@/lib/format";
import type { BudgetItem, WorkProgramItem } from "@/types/kelembagaan";
import { canEditWorkProgramDetails } from "../rules";
import { budgetItemFormSchema } from "../schemas";
import { deleteBudgetItemFn, upsertBudgetItemFn } from "../server";

export function ProkerRabDialog({
  slug,
  program,
  canManage,
  onClose,
}: {
  slug?: string;
  program: WorkProgramItem | null;
  canManage: boolean;
  onClose: () => void;
}) {
  return (
    <Sheet
      open={program !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-none data-[side=right]:md:max-w-2xl">
        <SheetHeader className="border-b px-6 py-4 pr-12">
          <SheetTitle>Rincian RAB - {program?.title}</SheetTitle>
          <SheetDescription>
            Total estimasi: <strong>{formatRupiah(program?.budgetAmount ?? 0)}</strong>
            {program &&
              program.status !== "DRAFT" &&
              " · Rincian terkunci karena status bukan Draf."}
          </SheetDescription>
        </SheetHeader>
        {program && (
          <div className="no-scrollbar flex-1 overflow-y-auto px-6 py-6">
            <RabDialogBody key={program.id} slug={slug} program={program} canManage={canManage} />
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}

function RabDialogBody({
  slug,
  program,
  canManage,
}: {
  slug?: string;
  program: WorkProgramItem;
  canManage: boolean;
}) {
  const { busy, run } = useServerAction();
  const [editingItem, setEditingItem] = useState<BudgetItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<BudgetItem | null>(null);
  const [resetSeq, setResetSeq] = useState(0);
  const canEdit = canManage && canEditWorkProgramDetails(program.status);

  async function handleConfirmDelete() {
    if (!deleteTarget) return;

    const res = await run(
      () =>
        deleteBudgetItemFn({
          data: { slug, workProgramId: program.id, itemId: deleteTarget.id },
        }),
      { fallbackError: "Gagal menghapus item RAB." }
    );

    if (res.ok) {
      toast.add({
        type: "success",
        title: "Item RAB dihapus",
        description: `Item "${deleteTarget.label}" telah dihapus.`,
      });
      if (editingItem?.id === deleteTarget.id) {
        setEditingItem(null);
        setResetSeq((n) => n + 1);
      }
      setDeleteTarget(null);
      return;
    }

    toast.add({
      type: "error",
      title: "Gagal menghapus item RAB",
      description: res.error,
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <ScrollArea className="w-full rounded-xl border shadow-xs">
        <div className="min-w-full w-max px-3 py-1.5 pb-2 **:data-[slot=table-container]:overflow-visible">
          {program.budgetItems.length === 0 ? (
            <div className="grid gap-0.5 px-8 pt-4 pb-3.5 text-center">
              <p className="text-sm">Belum ada item rincian RAB.</p>
              <p className="text-xs text-muted-foreground">
                Tambahkan item anggaran di bawah untuk menghitung total estimasi program kerja.
              </p>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="min-w-60">Uraian</TableHead>
                  <TableHead className="min-w-28 text-right">Harga Satuan (Rp)</TableHead>
                  <TableHead className="min-w-28 text-right">Subtotal (Rp)</TableHead>
                  {canEdit && <TableHead className="w-24 text-right">Aksi</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {program.budgetItems.map((it) => (
                  <TableRow key={it.id}>
                    <TableCell className="max-w-60 whitespace-normal">
                      {it.label} ({it.quantity} {it.unit})
                      {it.notes && <div className="text-xs text-muted-foreground">{it.notes}</div>}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumber(it.unitPrice)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatNumber(it.totalPrice)}
                    </TableCell>
                    {canEdit && (
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-1.5">
                          <Button
                            variant="outline"
                            size="icon-xs"
                            disabled={busy}
                            onClick={() => setEditingItem(it)}
                            aria-label="Edit item RAB"
                            title="Edit item RAB"
                          >
                            <Pencil />
                          </Button>
                          <Button
                            variant="outline"
                            size="icon-xs"
                            disabled={busy}
                            aria-label="Hapus item RAB"
                            title="Hapus item RAB"
                            onClick={() => setDeleteTarget(it)}
                          >
                            <Trash2 className="text-destructive" />
                          </Button>
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </div>
        <ScrollBar orientation="horizontal" className="px-4" />
      </ScrollArea>

      {canEdit && (
        <>
          <Separator />
          <BudgetItemForm
            key={editingItem?.id ?? `new-${resetSeq}`}
            slug={slug}
            workProgramId={program.id}
            editingItem={editingItem}
            busy={busy}
            run={run}
            onDone={() => {
              setEditingItem(null);
              setResetSeq((n) => n + 1);
            }}
            onCancelEdit={() => setEditingItem(null)}
          />
        </>
      )}

      <AlertDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open && !busy) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent size="sm">
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Item RAB?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleteTarget
                ? `Item "${deleteTarget.label}" akan dihapus dari rincian RAB program ini.`
                : "Item akan dihapus dari rincian RAB program ini."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy} className="px-4">
              Batal
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={busy}
              className="px-4"
              onClick={() => void handleConfirmDelete()}
            >
              {busy && <Spinner data-icon="inline-start" />}
              <span>{busy ? "Menghapus..." : "Hapus"}</span>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function BudgetItemForm({
  slug,
  workProgramId,
  editingItem,
  busy,
  run,
  onDone,
  onCancelEdit,
}: {
  slug?: string;
  workProgramId: string;
  editingItem: BudgetItem | null;
  busy: boolean;
  run: <T>(
    action: () => Promise<T>,
    options?: { fallbackError?: string; invalidate?: boolean }
  ) => Promise<ActionResult<T>>;
  onDone: () => void;
  onCancelEdit: () => void;
}) {
  const form = useForm({
    defaultValues: {
      label: editingItem?.label ?? "",
      quantity: editingItem?.quantity ?? 1,
      unit: editingItem?.unit ?? "paket",
      unitPrice: editingItem?.unitPrice ?? 0,
      notes: editingItem?.notes ?? "",
    },
    validators: {
      onSubmit: budgetItemFormSchema,
    },
    onSubmit: async ({ value }) => {
      const res = await run(
        () =>
          upsertBudgetItemFn({
            data: {
              slug,
              id: editingItem?.id,
              workProgramId,
              label: value.label,
              quantity: value.quantity,
              unit: value.unit,
              unitPrice: value.unitPrice,
              notes: value.notes || null,
            },
          }),
        { fallbackError: "Gagal menyimpan item RAB." }
      );
      if (res.ok) {
        toast.add({
          type: "success",
          title: editingItem ? "Item RAB diperbarui" : "Item RAB ditambahkan",
          description: `Item "${value.label}" berhasil disimpan.`,
        });
        onDone();
        return;
      }

      toast.add({
        type: "error",
        title: "Gagal menyimpan item RAB",
        description: res.error,
      });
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
      <div className="text-sm font-medium">{editingItem ? "Edit Item RAB" : "Tambah Item RAB"}</div>
      <FieldSet className="min-w-0">
        <FieldGroup className="gap-4">
          <form.Field name="label">
            {(field) => {
              const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
              return (
                <Field data-invalid={isInvalid}>
                  <FieldLabel htmlFor="rab-label">Uraian Item</FieldLabel>
                  <Input
                    id="rab-label"
                    placeholder="Konsumsi peserta"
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

          <div className="grid gap-4 sm:grid-cols-3">
            <form.Field name="quantity">
              {(field) => {
                const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                return (
                  <Field data-invalid={isInvalid}>
                    <FieldLabel htmlFor="rab-qty">Jumlah</FieldLabel>
                    <Input
                      id="rab-qty"
                      type="number"
                      min={1}
                      step={1}
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) => field.handleChange(Math.max(1, Number(e.target.value) || 1))}
                      aria-invalid={isInvalid}
                    />
                    {isInvalid && <FieldError errors={field.state.meta.errors} />}
                  </Field>
                );
              }}
            </form.Field>

            <form.Field name="unit">
              {(field) => {
                const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                return (
                  <Field data-invalid={isInvalid}>
                    <FieldLabel htmlFor="rab-unit">Satuan</FieldLabel>
                    <Input
                      id="rab-unit"
                      placeholder="box / orang / paket"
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

            <form.Field name="unitPrice">
              {(field) => {
                const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                return (
                  <Field data-invalid={isInvalid}>
                    <FieldLabel htmlFor="rab-price">Harga Satuan (Rp)</FieldLabel>
                    <Input
                      id="rab-price"
                      type="number"
                      min={0}
                      step={1}
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) => field.handleChange(Math.max(0, Number(e.target.value) || 0))}
                      aria-invalid={isInvalid}
                    />
                    {isInvalid && <FieldError errors={field.state.meta.errors} />}
                  </Field>
                );
              }}
            </form.Field>
          </div>

          <form.Field name="notes">
            {(field) => {
              const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
              return (
                <Field data-invalid={isInvalid}>
                  <FieldLabel htmlFor="rab-notes">Catatan (Opsional)</FieldLabel>
                  <Input
                    id="rab-notes"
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

      <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:justify-between">
        <form.Subscribe selector={(s) => s.values.quantity * s.values.unitPrice}>
          {(subtotal) => (
            <span className="text-xs text-muted-foreground">
              Subtotal item: <strong>{formatRupiah(subtotal)}</strong>
            </span>
          )}
        </form.Subscribe>
        <div className="flex gap-2">
          {editingItem && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={onCancelEdit}
            >
              Batal Edit
            </Button>
          )}
          <Button type="submit" size="sm" disabled={busy}>
            {busy && <Spinner data-icon="inline-start" />}
            <span>{editingItem ? "Perbarui Item" : "Tambah Item"}</span>
          </Button>
        </div>
      </div>
    </form>
  );
}
