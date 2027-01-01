import { useForm } from "@tanstack/react-form";
import { useState } from "react";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldError, FieldGroup, FieldLabel, FieldSet } from "@/components/ui/field";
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
import type { MosqueRole } from "@/db/schema/core";
import { useServerAction } from "@/hooks/use-server-action";
import { ROLE_LABELS } from "@/lib/rbac";
import type { PengurusDepartmentItem, PengurusMemberItem } from "@/types/pengurus";
import { NO_DEPARTMENT_VALUE, ROLE_OPTIONS } from "./MembersTable";
import { editMemberAccessFormSchema } from "./schemas";
import { updateMemberRoleOrStatusFn } from "./server";

interface EditMemberAccessDialogProps {
  target: PengurusMemberItem | null;
  slug?: string;
  departments: PengurusDepartmentItem[];
  departmentItems: Record<string, string>;
  onClose: () => void;
}

export function EditMemberAccessDialog({
  target,
  slug,
  departments,
  departmentItems,
  onClose,
}: EditMemberAccessDialogProps) {
  const [busy, setBusy] = useState(false);

  return (
    <Dialog
      open={target !== null}
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent className="sm:max-w-md" showCloseButton={!busy}>
        <DialogHeader>
          <DialogTitle>Edit Akses Pengurus</DialogTitle>
          <DialogDescription>{target ? `${target.name} (${target.email})` : ""}</DialogDescription>
        </DialogHeader>
        {target && (
          <EditMemberAccessFormBody
            key={target.memberId}
            target={target}
            slug={slug}
            departments={departments}
            departmentItems={departmentItems}
            onBusyChange={setBusy}
            onClose={() => {
              setBusy(false);
              onClose();
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function EditMemberAccessFormBody({
  target,
  slug,
  departments,
  departmentItems,
  onBusyChange,
  onClose,
}: {
  target: PengurusMemberItem;
  slug?: string;
  departments: PengurusDepartmentItem[];
  departmentItems: Record<string, string>;
  onBusyChange: (busy: boolean) => void;
  onClose: () => void;
}) {
  const { busy, run } = useServerAction();

  const defaultValues: z.input<typeof editMemberAccessFormSchema> = {
    role: target.role,
    departmentId: target.departmentId ?? NO_DEPARTMENT_VALUE,
  };

  const form = useForm({
    defaultValues,
    validators: { onSubmit: editMemberAccessFormSchema },
    onSubmit: async ({ value }) => {
      const departmentId =
        value.role === "KOORDINATOR_BIDANG" && value.departmentId !== NO_DEPARTMENT_VALUE
          ? value.departmentId
          : null;

      onBusyChange(true);
      try {
        const res = await run(
          () =>
            updateMemberRoleOrStatusFn({
              data: {
                slug,
                memberId: target.memberId,
                role: value.role,
                departmentId,
                isActive: target.isActive,
              },
            }),
          { fallbackError: "Gagal memperbarui akses." }
        );

        if (res.ok) {
          toast.add({
            type: "success",
            title: "Akses pengurus diperbarui",
            description: `Role ${target.name} diperbarui menjadi ${ROLE_LABELS[value.role]}.`,
          });
          onClose();
          return;
        }

        toast.add({
          type: "error",
          title: "Gagal memperbarui akses",
          description: res.error,
        });
      } finally {
        onBusyChange(false);
      }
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
              <form.Field name="role">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="edit-member-role">Role Akses</FieldLabel>
                      <Select
                        items={ROLE_LABELS}
                        value={field.state.value}
                        onValueChange={(v) => {
                          if (v) field.handleChange(v as MosqueRole);
                        }}
                      >
                        <SelectTrigger
                          id="edit-member-role"
                          className="w-full"
                          aria-invalid={isInvalid}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {ROLE_OPTIONS.map((r) => (
                              <SelectItem key={r} value={r}>
                                {ROLE_LABELS[r]}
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

              <form.Subscribe selector={(s) => s.values.role}>
                {(role) =>
                  role === "KOORDINATOR_BIDANG" ? (
                    <form.Field name="departmentId">
                      {(field) => {
                        const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                        return (
                          <Field data-invalid={isInvalid}>
                            <FieldLabel htmlFor="edit-member-dept">Bidang Tugas</FieldLabel>
                            <Select
                              items={departmentItems}
                              value={field.state.value}
                              onValueChange={(v) => {
                                if (v) field.handleChange(v);
                              }}
                            >
                              <SelectTrigger
                                id="edit-member-dept"
                                className="w-full"
                                aria-invalid={isInvalid}
                              >
                                <SelectValue placeholder="Pilih bidang" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectGroup>
                                  <SelectItem value={NO_DEPARTMENT_VALUE}>
                                    Belum ditugaskan
                                  </SelectItem>
                                  {departments.map((d) => (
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
                  ) : null
                }
              </form.Subscribe>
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
          <span>{busy ? "Menyimpan..." : "Simpan Perubahan"}</span>
        </Button>
      </DialogFooter>
    </form>
  );
}
