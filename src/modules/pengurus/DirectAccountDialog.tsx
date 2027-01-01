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
import type { MosqueRole } from "@/db/schema/core";
import { useServerAction } from "@/hooks/use-server-action";
import { ROLE_LABELS } from "@/lib/rbac";
import type { PengurusDepartmentItem } from "@/types/pengurus";
import type { CredentialResult } from "./CredentialResultDialog";
import { NO_DEPARTMENT_VALUE, ROLE_OPTIONS } from "./MembersTable";
import { createDirectAccountFormSchema } from "./schemas";
import { createMemberAccountDirectFn } from "./server";

interface DirectAccountDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slug?: string;
  mode: "saas" | "self-host";
  departments: PengurusDepartmentItem[];
  departmentItems: Record<string, string>;
  onCreated: (result: CredentialResult) => void;
  onPendingCreated?: () => void;
}

export function DirectAccountDialog({
  open,
  onOpenChange,
  slug,
  mode,
  departments,
  departmentItems,
  onCreated,
  onPendingCreated,
}: DirectAccountDialogProps) {
  const [busy, setBusy] = useState(false);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && busy) return;
    onOpenChange(nextOpen);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md" showCloseButton={!busy}>
        <DialogHeader>
          <DialogTitle>Buat Akun Pengurus Langsung</DialogTitle>
          <DialogDescription>
            {mode === "saas"
              ? "Sistem akan mengirim tautan verifikasi email (berlaku 1 jam). Pengurus akan membuat kata sandi sendiri saat aktivasi akun."
              : "Sistem akan membuat password sementara yang wajib diganti saat login pertama pengurus."}
          </DialogDescription>
        </DialogHeader>
        <DirectAccountFormBody
          key={open ? "open" : "closed"}
          slug={slug}
          mode={mode}
          departments={departments}
          departmentItems={departmentItems}
          onCreated={onCreated}
          onPendingCreated={onPendingCreated}
          onBusyChange={setBusy}
          onClose={() => {
            setBusy(false);
            onOpenChange(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function DirectAccountFormBody({
  slug,
  mode,
  departments,
  departmentItems,
  onCreated,
  onPendingCreated,
  onBusyChange,
  onClose,
}: Omit<DirectAccountDialogProps, "open" | "onOpenChange"> & {
  onBusyChange: (busy: boolean) => void;
  onClose: () => void;
}) {
  const { busy, run } = useServerAction();

  const defaultValues: z.input<typeof createDirectAccountFormSchema> = {
    name: "",
    email: "",
    role: "SEKRETARIS",
    departmentId: NO_DEPARTMENT_VALUE,
  };

  const form = useForm({
    defaultValues,
    validators: {
      onSubmit: createDirectAccountFormSchema,
    },
    onSubmit: async ({ value }) => {
      onBusyChange(true);
      try {
        const res = await run(
          () =>
            createMemberAccountDirectFn({
              data: {
                slug,
                name: value.name,
                email: value.email,
                role: value.role,
                departmentId:
                  value.role === "KOORDINATOR_BIDANG" && value.departmentId !== NO_DEPARTMENT_VALUE
                    ? value.departmentId
                    : null,
              },
            }),
          { fallbackError: "Gagal membuat akun pengurus." }
        );
        if (res.ok) {
          if (res.data.status === "PENDING_VERIFICATION") {
            toast.add({
              type: "success",
              title: "Email verifikasi dikirim",
              description: `Tautan aktivasi berlaku 1 jam telah dikirim ke ${res.data.email}.`,
            });
            onPendingCreated?.();
            onClose();
            return;
          }

          toast.add({
            type: "success",
            title: "Akun pengurus dibuat",
            description: `Akun untuk ${res.data.name} siap dibagikan.`,
          });
          onCreated({
            title: "Akun Pengurus Berhasil Dibuat",
            name: res.data.name,
            email: res.data.email,
            temporaryPassword: res.data.temporaryPassword,
          });
          onClose();
          return;
        }

        toast.add({
          type: "error",
          title: "Gagal membuat akun pengurus",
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
              <form.Field name="name">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="dir-name">Nama Lengkap</FieldLabel>
                      <Input
                        id="dir-name"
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

              <form.Field name="email">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="dir-email">Email Login</FieldLabel>
                      <Input
                        id="dir-email"
                        type="email"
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

              <form.Field name="role">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="dir-role">Role Akses</FieldLabel>
                      <Select
                        items={ROLE_LABELS}
                        value={field.state.value}
                        onValueChange={(v) => {
                          if (v) field.handleChange(v as MosqueRole);
                        }}
                      >
                        <SelectTrigger id="dir-role" className="w-full" aria-invalid={isInvalid}>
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
                            <FieldLabel htmlFor="dir-dept">Bidang Tugas</FieldLabel>
                            <Select
                              items={departmentItems}
                              value={field.state.value}
                              onValueChange={(v) => {
                                if (v) field.handleChange(v);
                              }}
                            >
                              <SelectTrigger
                                id="dir-dept"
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
          <span>
            {busy
              ? mode === "saas"
                ? "Mengirim..."
                : "Menyimpan..."
              : mode === "saas"
                ? "Buat & Kirim Verifikasi"
                : "Buat Akun"}
          </span>
        </Button>
      </DialogFooter>
    </form>
  );
}
