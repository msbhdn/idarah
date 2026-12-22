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
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useServerAction } from "@/hooks/use-server-action";
import type {
  ActiveMemberOption,
  CommitteePositionItem,
  DepartmentItem,
  PeriodOption,
} from "@/types/kelembagaan";
import { committeePositionFormSchema } from "../schemas";
import { createCommitteePositionFn, updateCommitteePositionFn } from "../server";

const NONE_VALUE = "__NONE__";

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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit Jabatan" : "Tambah Jabatan Pengurus"}</DialogTitle>
          <DialogDescription>Periode: {selectedPeriod?.name}</DialogDescription>
        </DialogHeader>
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
      </DialogContent>
    </Dialog>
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
  const { busy, error, run } = useServerAction();
  const activeDepartments = departments.filter((d) => d.isActive);

  const deptItems: Record<string, string> = {
    [NONE_VALUE]: "Pengurus Inti (tanpa bidang)",
    ...Object.fromEntries(activeDepartments.map((d) => [d.id, d.name])),
  };
  const userItems: Record<string, string> = {
    [NONE_VALUE]: "Tidak ditautkan",
    ...Object.fromEntries(activeMembers.map((m) => [m.userId, `${m.name} (${m.email})`])),
  };

  const defaultValues: z.input<typeof committeePositionFormSchema> = {
    positionTitle: editing?.positionTitle ?? "",
    fullName: editing?.fullName ?? "",
    departmentId: editing?.departmentId ?? NONE_VALUE,
    userId: editing?.userId ?? NONE_VALUE,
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
        departmentId: value.departmentId === NONE_VALUE ? null : value.departmentId,
        userId: value.userId === NONE_VALUE ? null : value.userId,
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
        <div className="grid gap-3 sm:grid-cols-2">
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
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <form.Field name="departmentId">
            {(field) => {
              const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
              return (
                <Field data-invalid={isInvalid}>
                  <FieldLabel htmlFor="pos-dept">Bidang (Opsional)</FieldLabel>
                  <Select
                    items={deptItems}
                    value={field.state.value}
                    onValueChange={(v) => {
                      if (v) field.handleChange(v);
                    }}
                  >
                    <SelectTrigger id="pos-dept" className="w-full" aria-invalid={isInvalid}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value={NONE_VALUE}>Pengurus Inti (tanpa bidang)</SelectItem>
                        {activeDepartments.map((d) => (
                          <SelectItem key={d.id} value={d.id}>
                            {d.name}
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

          <form.Field name="userId">
            {(field) => {
              const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
              return (
                <Field data-invalid={isInvalid}>
                  <FieldLabel htmlFor="pos-user">Tautan Akun Sistem (Opsional)</FieldLabel>
                  <Select
                    items={userItems}
                    value={field.state.value}
                    onValueChange={(v) => {
                      if (v) field.handleChange(v);
                    }}
                  >
                    <SelectTrigger id="pos-user" className="w-full" aria-invalid={isInvalid}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        <SelectItem value={NONE_VALUE}>Tidak ditautkan</SelectItem>
                        {activeMembers.map((m) => (
                          <SelectItem key={m.userId} value={m.userId}>
                            {m.name} ({m.email})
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

        <div className="grid gap-3 sm:grid-cols-2">
          <form.Field name="phone">
            {(field) => {
              const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
              return (
                <Field data-invalid={isInvalid}>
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
