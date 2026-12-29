import { useForm } from "@tanstack/react-form";
import type { z } from "zod";
import { NumberInput } from "@/components/number-input";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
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
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import type { BoardPeriodStatus } from "@/db/schema/kelembagaan";
import { useServerAction } from "@/hooks/use-server-action";
import type { WorkProgramItem } from "@/types/kelembagaan";
import { workProgramFormSchema } from "../schemas";
import { createWorkProgramFn, updateWorkProgramFn } from "../server";

interface ProkerFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slug?: string;
  editing: WorkProgramItem | null;
  activePeriods: Array<{ id: string; name: string; status: BoardPeriodStatus }>;
  activeDepartments: Array<{ id: string; name: string; isActive: boolean }>;
  isDepartmentScoped: boolean;
  memberDepartmentId: string | null;
}

export function ProkerFormDialog({
  open,
  onOpenChange,
  slug,
  editing,
  activePeriods,
  activeDepartments,
  isDepartmentScoped,
  memberDepartmentId,
}: ProkerFormDialogProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-none data-[side=right]:md:max-w-lg">
        <SheetHeader className="border-b px-6 py-4 pr-12">
          <SheetTitle>{editing ? "Edit Program Kerja" : "Tambah Program Kerja"}</SheetTitle>
          <SheetDescription>
            Program baru dibuat sebagai Draf. Rincian item RAB dapat ditambahkan setelah disimpan.
          </SheetDescription>
        </SheetHeader>
        <ProkerFormBody
          key={`${open ? "open" : "closed"}-${editing?.id ?? "new"}`}
          slug={slug}
          editing={editing}
          activePeriods={activePeriods}
          activeDepartments={activeDepartments}
          isDepartmentScoped={isDepartmentScoped}
          memberDepartmentId={memberDepartmentId}
          onClose={() => onOpenChange(false)}
        />
      </SheetContent>
    </Sheet>
  );
}

function ProkerFormBody({
  slug,
  editing,
  activePeriods,
  activeDepartments,
  isDepartmentScoped,
  memberDepartmentId,
  onClose,
}: Omit<ProkerFormDialogProps, "open" | "onOpenChange"> & { onClose: () => void }) {
  const { busy, run } = useServerAction();
  const hasBudgetItems = Boolean(editing && editing.budgetItems.length > 0);
  const periodItems = Object.fromEntries(activePeriods.map((p) => [p.id, p.name]));
  const deptItems = Object.fromEntries(activeDepartments.map((d) => [d.id, d.name]));

  const defaultValues: z.input<typeof workProgramFormSchema> = {
    boardPeriodId: editing?.boardPeriodId ?? activePeriods[0]?.id ?? "",
    departmentId:
      editing?.departmentId ??
      (isDepartmentScoped && memberDepartmentId
        ? memberDepartmentId
        : (activeDepartments[0]?.id ?? "")),
    title: editing?.title ?? "",
    description: editing?.description ?? "",
    targetOutput: editing?.targetOutput ?? "",
    startDate: editing?.startDate ?? "",
    endDate: editing?.endDate ?? "",
    budgetAmount: editing?.budgetAmount ?? 0,
    isPublic: editing?.isPublic ?? true,
  };

  const form = useForm({
    defaultValues,
    validators: {
      onSubmit: workProgramFormSchema,
    },
    onSubmit: async ({ value }) => {
      const payload = {
        slug,
        departmentId: value.departmentId,
        title: value.title,
        description: value.description || null,
        targetOutput: value.targetOutput || null,
        startDate: value.startDate || null,
        endDate: value.endDate || null,
        isPublic: value.isPublic,
      };
      const res = await run(
        async () => {
          if (editing) {
            await updateWorkProgramFn({
              data: {
                ...payload,
                id: editing.id,
                ...(hasBudgetItems ? {} : { budgetAmount: value.budgetAmount }),
              },
            });
          } else {
            await createWorkProgramFn({
              data: {
                ...payload,
                boardPeriodId: value.boardPeriodId,
                budgetAmount: value.budgetAmount,
              },
            });
          }
        },
        { fallbackError: "Gagal menyimpan program kerja." }
      );
      if (res.ok) {
        toast.add({
          type: "success",
          title: editing ? "Program kerja diperbarui" : "Program kerja ditambahkan",
          description: `Program "${value.title}" berhasil disimpan.`,
        });
        onClose();
        return;
      }

      toast.add({
        type: "error",
        title: "Gagal menyimpan program kerja",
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
              <div className="grid gap-6 sm:grid-cols-2">
                <form.Field name="boardPeriodId">
                  {(field) => {
                    const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                    return (
                      <Field data-invalid={isInvalid}>
                        <FieldLabel htmlFor="prk-per">Periode</FieldLabel>
                        <Select
                          disabled={Boolean(editing)}
                          items={periodItems}
                          value={field.state.value}
                          onValueChange={(v) => {
                            if (v) field.handleChange(v);
                          }}
                        >
                          <SelectTrigger id="prk-per" className="w-full" aria-invalid={isInvalid}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              {activePeriods.map((p) => (
                                <SelectItem key={p.id} value={p.id}>
                                  <span className="max-w-full whitespace-normal">{p.name}</span>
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

                <form.Field name="departmentId">
                  {(field) => {
                    const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                    return (
                      <Field data-invalid={isInvalid}>
                        <FieldLabel htmlFor="prk-dept">Bidang</FieldLabel>
                        <Select
                          disabled={isDepartmentScoped}
                          items={deptItems}
                          value={field.state.value}
                          onValueChange={(v) => {
                            if (v) field.handleChange(v);
                          }}
                        >
                          <SelectTrigger id="prk-dept" className="w-full" aria-invalid={isInvalid}>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectGroup>
                              {activeDepartments.map((d) => (
                                <SelectItem key={d.id} value={d.id}>
                                  <span className="max-w-full whitespace-normal">{d.name}</span>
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
              </div>

              <form.Field name="title">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="prk-title">Judul Program Kerja</FieldLabel>
                      <Input
                        id="prk-title"
                        placeholder="Pesantren Kilat Ramadhan 1448H"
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

              <form.Field name="description">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="prk-desc">Deskripsi</FieldLabel>
                      <Textarea
                        id="prk-desc"
                        rows={3}
                        className="min-h-24"
                        placeholder="Ringkasan pelaksanaan program kerja"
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

              <form.Field name="targetOutput">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="prk-target">Target / Output (Opsional)</FieldLabel>
                      <Input
                        id="prk-target"
                        placeholder="100 peserta remaja & laporan kegiatan"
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
                        <FieldLabel htmlFor="prk-start">Mulai</FieldLabel>
                        <Input
                          id="prk-start"
                          type="date"
                          className="appearance-none max-w-full"
                          value={field.state.value ?? ""}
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
                        <FieldLabel htmlFor="prk-end">Selesai</FieldLabel>
                        <Input
                          id="prk-end"
                          type="date"
                          className="appearance-none max-w-full"
                          value={field.state.value ?? ""}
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

              <form.Field name="budgetAmount">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="prk-budget">Estimasi Anggaran / RAB (Rp)</FieldLabel>
                      <NumberInput
                        id="prk-budget"
                        allowNegative
                        allowDecimal
                        min={0}
                        disabled={hasBudgetItems}
                        value={field.state.value}
                        onBlur={field.handleBlur}
                        onValueChange={field.handleChange}
                        aria-invalid={isInvalid}
                      />
                      {hasBudgetItems && (
                        <FieldDescription>
                          Dihitung otomatis dari rincian item RAB.
                        </FieldDescription>
                      )}
                      {isInvalid && <FieldError errors={field.state.meta.errors} />}
                    </Field>
                  );
                }}
              </form.Field>

              <form.Field name="isPublic">
                {(field) => (
                  <Field orientation="horizontal">
                    <Checkbox
                      id="prk-public"
                      checked={field.state.value}
                      onCheckedChange={(v) => field.handleChange(v === true)}
                    />
                    <FieldLabel htmlFor="prk-public" className="cursor-pointer font-normal">
                      Tampilkan program ini di Halaman Publik Transparan
                    </FieldLabel>
                  </Field>
                )}
              </form.Field>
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
