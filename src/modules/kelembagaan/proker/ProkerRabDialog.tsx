import { useForm } from "@tanstack/react-form";
import { Pencil, Trash2 } from "lucide-react";
import { useState } from "react";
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
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useServerAction, type ActionResult } from "@/hooks/use-server-action";
import { formatRupiah } from "@/lib/format";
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
    <Dialog
      open={program !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Rincian RAB - {program?.title}</DialogTitle>
          <DialogDescription>
            Total estimasi: <strong>{formatRupiah(program?.budgetAmount ?? 0)}</strong>
            {program &&
              program.status !== "DRAFT" &&
              " · Rincian terkunci karena status bukan Draf."}
          </DialogDescription>
        </DialogHeader>
        {program && (
          <RabDialogBody key={program.id} slug={slug} program={program} canManage={canManage} />
        )}
      </DialogContent>
    </Dialog>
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
  const { busy, error, run } = useServerAction();
  const [editingItem, setEditingItem] = useState<BudgetItem | null>(null);
  const [resetSeq, setResetSeq] = useState(0);
  const canEdit = canManage && canEditWorkProgramDetails(program.status);

  return (
    <div className="flex flex-col gap-4">
      {error && <Alert variant="destructive">{error}</Alert>}
      {program.budgetItems.length === 0 ? (
        <p className="text-sm text-muted-foreground">Belum ada item rincian RAB.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Uraian</TableHead>
              <TableHead>Vol</TableHead>
              <TableHead>Harga Satuan</TableHead>
              <TableHead>Subtotal</TableHead>
              {canEdit && <TableHead className="text-right">Aksi</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {program.budgetItems.map((it) => (
              <TableRow key={it.id}>
                <TableCell>
                  <div className="text-xs font-medium">{it.label}</div>
                  {it.notes && <div className="text-[11px] text-muted-foreground">{it.notes}</div>}
                </TableCell>
                <TableCell className="text-xs">
                  {it.quantity} {it.unit}
                </TableCell>
                <TableCell className="text-xs">{formatRupiah(it.unitPrice)}</TableCell>
                <TableCell className="text-xs font-medium">{formatRupiah(it.totalPrice)}</TableCell>
                {canEdit && (
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        onClick={() => setEditingItem(it)}
                        aria-label="Edit item RAB"
                        title="Edit item RAB"
                      >
                        <Pencil />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        disabled={busy}
                        aria-label="Hapus item RAB"
                        title="Hapus item RAB"
                        onClick={async () => {
                          const res = await run(
                            () =>
                              deleteBudgetItemFn({
                                data: { slug, workProgramId: program.id, itemId: it.id },
                              }),
                            { fallbackError: "Gagal menghapus item RAB." }
                          );
                          if (res.ok && editingItem?.id === it.id) {
                            setEditingItem(null);
                            setResetSeq((n) => n + 1);
                          }
                        }}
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
      if (res.ok) onDone();
    },
  });

  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
    >
      <div className="text-sm font-medium">{editingItem ? "Edit Item RAB" : "Tambah Item RAB"}</div>
      <FieldGroup className="gap-3">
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

        <div className="grid gap-3 sm:grid-cols-3">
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

      <div className="flex items-center justify-between pt-1">
        <form.Subscribe selector={(s) => s.values.quantity * s.values.unitPrice}>
          {(subtotal) => (
            <span className="text-xs text-muted-foreground">
              Subtotal item: <strong>{formatRupiah(subtotal)}</strong>
            </span>
          )}
        </form.Subscribe>
        <div className="flex gap-2">
          {editingItem && (
            <Button type="button" variant="outline" size="sm" onClick={onCancelEdit}>
              Batal Edit
            </Button>
          )}
          <Button type="submit" size="sm" disabled={busy}>
            {editingItem ? "Perbarui Item" : "Tambah Item"}
          </Button>
        </div>
      </div>
    </form>
  );
}
