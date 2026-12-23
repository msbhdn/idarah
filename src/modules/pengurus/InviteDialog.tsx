import { useForm } from "@tanstack/react-form";
import { Check, Copy, MessageCircle } from "lucide-react";
import { useState } from "react";
import type { z } from "zod";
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { MosqueRole } from "@/db/schema/core";
import { useServerAction } from "@/hooks/use-server-action";
import { formatDate } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/rbac";
import type { PengurusDepartmentItem } from "@/types/pengurus";
import { NO_DEPARTMENT_VALUE, ROLE_OPTIONS } from "./MembersTable";
import { createInvitationFormSchema } from "./schemas";
import { createInvitationFn } from "./server";

interface InviteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slug?: string;
  mosqueName: string;
  departments: PengurusDepartmentItem[];
  departmentItems: Record<string, string>;
}

export function InviteDialog({
  open,
  onOpenChange,
  slug,
  mosqueName,
  departments,
  departmentItems,
}: InviteDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Buat Link Undangan</DialogTitle>
          <DialogDescription>
            Bagikan link sekali pakai ini lewat WhatsApp kepada calon pengurus.
          </DialogDescription>
        </DialogHeader>
        <InviteDialogBody
          key={open ? "open" : "closed"}
          slug={slug}
          mosqueName={mosqueName}
          departments={departments}
          departmentItems={departmentItems}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function InviteDialogBody({
  slug,
  mosqueName,
  departments,
  departmentItems,
  onClose,
}: Omit<InviteDialogProps, "open" | "onOpenChange"> & { onClose: () => void }) {
  const { busy, error, run } = useServerAction();
  const [createdInvite, setCreatedInvite] = useState<{
    inviteUrl: string;
    role: MosqueRole;
    expiresAt: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const defaultValues: z.input<typeof createInvitationFormSchema> = {
    role: "BENDAHARA",
    departmentId: NO_DEPARTMENT_VALUE,
    email: "",
    expiresInDays: 7,
  };

  const form = useForm({
    defaultValues,
    validators: {
      onSubmit: createInvitationFormSchema,
    },
    onSubmit: async ({ value }) => {
      const res = await run(
        () =>
          createInvitationFn({
            data: {
              slug,
              role: value.role,
              departmentId:
                value.role === "KOORDINATOR_BIDANG" && value.departmentId !== NO_DEPARTMENT_VALUE
                  ? value.departmentId
                  : null,
              email: value.email.trim() || undefined,
              expiresInDays: value.expiresInDays,
            },
          }),
        { fallbackError: "Gagal membuat link undangan." }
      );
      if (res.ok) {
        setCreatedInvite({
          inviteUrl: res.data.inviteUrl,
          role: res.data.role,
          expiresAt: res.data.expiresAt,
        });
      }
    },
  });

  async function handleCopy(text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  if (createdInvite) {
    const waText = `Assalamu'alaikum, silakan bergabung sebagai pengurus ${ROLE_LABELS[createdInvite.role]} di ${mosqueName} melalui link berikut (berlaku hingga ${formatDate(createdInvite.expiresAt)}):\n${createdInvite.inviteUrl}`;

    return (
      <div className="flex flex-col gap-4">
        <Alert>
          Link hanya ditampilkan <strong>satu kali</strong>. Salin dan bagikan sekarang sebelum
          menutup jendela ini.
        </Alert>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="created-invite-url">
            Link Undangan ({ROLE_LABELS[createdInvite.role]})
          </Label>
          <div className="flex gap-2">
            <Input id="created-invite-url" readOnly value={createdInvite.inviteUrl} />
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Salin link undangan"
              onClick={() => handleCopy(createdInvite.inviteUrl)}
            >
              {copied ? <Check /> : <Copy />}
            </Button>
          </div>
        </div>
        <div className="flex justify-end gap-2">
          <Button
            variant="secondary"
            nativeButton={false}
            render={
              <a
                href={`https://wa.me/?text=${encodeURIComponent(waText)}`}
                target="_blank"
                rel="noreferrer"
              />
            }
          >
            <MessageCircle data-icon="inline-start" />
            <span>Kirim via WhatsApp</span>
          </Button>
          <Button onClick={onClose}>Selesai</Button>
        </div>
      </div>
    );
  }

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
        <form.Field name="role">
          {(field) => {
            const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
            return (
              <Field data-invalid={isInvalid}>
                <FieldLabel htmlFor="inv-role">Role Akses</FieldLabel>
                <Select
                  items={ROLE_LABELS}
                  value={field.state.value}
                  onValueChange={(v) => {
                    if (v) field.handleChange(v as MosqueRole);
                  }}
                >
                  <SelectTrigger id="inv-role" className="w-full" aria-invalid={isInvalid}>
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
                      <FieldLabel htmlFor="inv-dept">Bidang Tugas</FieldLabel>
                      <Select
                        items={departmentItems}
                        value={field.state.value}
                        onValueChange={(v) => {
                          if (v) field.handleChange(v);
                        }}
                      >
                        <SelectTrigger id="inv-dept" className="w-full" aria-invalid={isInvalid}>
                          <SelectValue placeholder="Pilih bidang" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            <SelectItem value={NO_DEPARTMENT_VALUE}>Belum ditugaskan</SelectItem>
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

        <form.Field name="email">
          {(field) => {
            const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
            return (
              <Field data-invalid={isInvalid}>
                <FieldLabel htmlFor="inv-email">Kunci ke Email (Opsional)</FieldLabel>
                <Input
                  id="inv-email"
                  type="email"
                  placeholder="pengurus@masjid.id"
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

        <form.Field name="expiresInDays">
          {(field) => {
            const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
            return (
              <Field data-invalid={isInvalid}>
                <FieldLabel htmlFor="inv-days">Masa Berlaku (Hari)</FieldLabel>
                <Input
                  id="inv-days"
                  type="number"
                  min={1}
                  max={30}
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
      </FieldGroup>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? "Membuat..." : "Buat Link"}
        </Button>
      </div>
    </form>
  );
}
