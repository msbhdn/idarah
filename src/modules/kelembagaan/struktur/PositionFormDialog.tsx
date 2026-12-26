import { useForm } from "@tanstack/react-form";
import { useMemo } from "react";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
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
import { toast } from "@/components/ui/toast";
import { useServerAction } from "@/hooks/use-server-action";
import type {
  ActiveMemberOption,
  CommitteePositionItem,
  DepartmentItem,
  PeriodOption,
} from "@/types/kelembagaan";
import { committeePositionFormSchema } from "../schemas";
import { createCommitteePositionFn, updateCommitteePositionFn } from "../server";

type ComboboxOption = { value: string; label: string };

interface PositionFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slug?: string;
  editing: CommitteePositionItem | null;
  selectedPeriod: PeriodOption | null;
  departments: DepartmentItem[];
  activeMembers: ActiveMemberOption[];
  defaultSortOrder: number;
}

export function PositionFormDialog({
  open,
  onOpenChange,
  slug,
  editing,
  selectedPeriod,
  departments,
  activeMembers,
  defaultSortOrder,
}: PositionFormDialogProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-none data-[side=right]:md:max-w-lg">
        <SheetHeader className="border-b px-6 py-4 pr-12">
          <SheetTitle>{editing ? "Edit Jabatan" : "Tambah Jabatan Pengurus"}</SheetTitle>
          <SheetDescription>Periode: {selectedPeriod?.name}</SheetDescription>
        </SheetHeader>
        <PositionFormBody
          key={`${open ? "open" : "closed"}-${editing?.id ?? "new"}-${selectedPeriod?.id ?? "none"}`}
          slug={slug}
          editing={editing}
          selectedPeriod={selectedPeriod}
          departments={departments}
          activeMembers={activeMembers}
          defaultSortOrder={defaultSortOrder}
          onClose={() => onOpenChange(false)}
        />
      </SheetContent>
    </Sheet>
  );
}

function PositionFormBody({
  slug,
  editing,
  selectedPeriod,
  departments,
  activeMembers,
  defaultSortOrder,
  onClose,
}: Omit<PositionFormDialogProps, "open" | "onOpenChange"> & { onClose: () => void }) {
  const { busy, run } = useServerAction();

  const departmentOptions = useMemo<ComboboxOption[]>(
    () =>
      departments
        .filter((d) => d.isActive || d.id === editing?.departmentId)
        .map((d) => ({ value: d.id, label: d.name })),
    [departments, editing?.departmentId]
  );
  const userOptions = useMemo<ComboboxOption[]>(
    () => activeMembers.map((m) => ({ value: m.userId, label: `${m.name} (${m.email})` })),
    [activeMembers]
  );

  const defaultValues: z.input<typeof committeePositionFormSchema> = {
    positionTitle: editing?.positionTitle ?? "",
    fullName: editing?.fullName ?? "",
    departmentId: editing?.departmentId ?? "",
    userId: editing?.userId ?? "",
    phone: editing?.phone ?? "",
    isPublic: editing?.isPublic ?? true,
    sortOrder: editing?.sortOrder ?? defaultSortOrder,
  };

  const form = useForm({
    defaultValues,
    validators: {
      onSubmit: committeePositionFormSchema,
    },
    onSubmit: async ({ value }) => {
      if (!selectedPeriod) return;
      const payload = {
        slug,
        boardPeriodId: selectedPeriod.id,
        departmentId: value.departmentId || null,
        userId: value.userId || null,
        fullName: value.fullName,
        positionTitle: value.positionTitle,
        phone: value.phone || null,
        isPublic: value.isPublic,
        sortOrder: value.sortOrder,
      };
      const res = await run(
        async () => {
          if (editing) {
            await updateCommitteePositionFn({ data: { ...payload, id: editing.id } });
          } else {
            await createCommitteePositionFn({ data: payload });
          }
        },
        { fallbackError: "Gagal menyimpan jabatan pengurus." }
      );
      if (res.ok) {
        toast.add({
          type: "success",
          title: editing ? "Jabatan pengurus diperbarui" : "Jabatan pengurus ditambahkan",
          description: `Jabatan "${value.positionTitle}" berhasil disimpan.`,
        });
        onClose();
        return;
      }

      toast.add({
        type: "error",
        title: "Gagal menyimpan jabatan pengurus",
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
              <form.Field name="positionTitle">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="pos-title">Judul Jabatan (SK)</FieldLabel>
                      <Input
                        id="pos-title"
                        placeholder="Ketua Umum / Sekretaris I"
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

              <form.Field name="fullName">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="pos-name">Nama Lengkap</FieldLabel>
                      <Input
                        id="pos-name"
                        placeholder="H. Ahmad Fauzi"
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
                <form.Field name="departmentId">
                  {(field) => {
                    const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                    const selectedDept =
                      departmentOptions.find((opt) => opt.value === field.state.value) ?? null;
                    return (
                      <Field data-invalid={isInvalid}>
                        <FieldLabel htmlFor="pos-dept">Bidang (Opsional)</FieldLabel>
                        <Combobox
                          items={departmentOptions}
                          value={selectedDept}
                          onValueChange={(opt) => field.handleChange(opt?.value ?? "")}
                          isItemEqualToValue={(item, val) => item.value === val.value}
                          autoHighlight
                        >
                          <ComboboxInput
                            id="pos-dept"
                            placeholder="Pengurus Inti (tanpa bidang)"
                            showClear
                            onBlur={field.handleBlur}
                            aria-invalid={isInvalid}
                          />
                          <ComboboxContent>
                            <ComboboxEmpty>Bidang tidak ditemukan.</ComboboxEmpty>
                            <ComboboxList>
                              {(item: ComboboxOption) => (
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

                <form.Field name="userId">
                  {(field) => {
                    const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                    const selectedUser =
                      userOptions.find((opt) => opt.value === field.state.value) ?? null;
                    return (
                      <Field data-invalid={isInvalid}>
                        <FieldLabel htmlFor="pos-user">Tautan Akun Sistem (Opsional)</FieldLabel>
                        <Combobox
                          items={userOptions}
                          value={selectedUser}
                          onValueChange={(opt) => field.handleChange(opt?.value ?? "")}
                          isItemEqualToValue={(item, val) => item.value === val.value}
                          autoHighlight
                        >
                          <ComboboxInput
                            id="pos-user"
                            placeholder="Cari atau pilih akun"
                            showClear
                            onBlur={field.handleBlur}
                            aria-invalid={isInvalid}
                          />
                          <ComboboxContent>
                            <ComboboxEmpty>Akun tidak ditemukan.</ComboboxEmpty>
                            <ComboboxList>
                              {(item: ComboboxOption) => (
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
              </div>

              <div className="grid gap-6 sm:grid-cols-3">
                <form.Field name="phone">
                  {(field) => {
                    const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                    return (
                      <Field data-invalid={isInvalid} className="sm:col-span-2">
                        <FieldLabel htmlFor="pos-phone">No. HP / Kontak (Opsional)</FieldLabel>
                        <Input
                          id="pos-phone"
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

                <form.Field name="sortOrder">
                  {(field) => {
                    const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                    return (
                      <Field data-invalid={isInvalid}>
                        <FieldLabel htmlFor="pos-sort">Urutan Tampil</FieldLabel>
                        <Input
                          id="pos-sort"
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
              </div>

              <form.Field name="isPublic">
                {(field) => (
                  <Field orientation="horizontal">
                    <Checkbox
                      id="pos-public"
                      checked={field.state.value}
                      onCheckedChange={(v) => field.handleChange(v === true)}
                    />
                    <FieldLabel htmlFor="pos-public" className="cursor-pointer font-normal">
                      Tampilkan jabatan ini di Halaman Publik Transparan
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
