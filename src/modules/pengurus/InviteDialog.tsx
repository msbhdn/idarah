import { useForm } from "@tanstack/react-form";
import { Check, Copy, MessageCircle } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { z } from "zod";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
  const [busy, setBusy] = useState(false);

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen && busy) return;
    onOpenChange(nextOpen);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md" showCloseButton={!busy}>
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

function InviteDialogBody({
  slug,
  mosqueName,
  departments,
  departmentItems,
  onBusyChange,
  onClose,
}: Omit<InviteDialogProps, "open" | "onOpenChange"> & {
  onBusyChange: (busy: boolean) => void;
  onClose: () => void;
}) {
  const { busy, run } = useServerAction();
  const [createdInvite, setCreatedInvite] = useState<{
    inviteUrl: string;
    role: MosqueRole;
    expiresAt: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);
  const copyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
    };
  }, []);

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
      onBusyChange(true);
      try {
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
          toast.add({
            type: "success",
            title: "Link undangan dibuat",
            description: `Link undangan untuk role ${ROLE_LABELS[res.data.role]} siap dibagikan.`,
          });
          setCreatedInvite({
            inviteUrl: res.data.inviteUrl,
            role: res.data.role,
            expiresAt: res.data.expiresAt,
          });
          return;
        }

        toast.add({
          type: "error",
          title: "Gagal membuat link undangan",
          description: res.error,
        });
      } finally {
        onBusyChange(false);
      }
    },
  });

  async function handleCopy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
      copyTimeoutRef.current = setTimeout(() => setCopied(false), 2000);
      toast.add({
        type: "success",
        title: "Link undangan disalin",
      });
    } catch {
      toast.add({
        type: "error",
        title: "Gagal menyalin link undangan",
        description: "Salin link secara manual dari kolom yang tersedia.",
      });
    }
  }

  if (createdInvite) {
    const waText = `Assalamu'alaikum, silakan bergabung sebagai pengurus ${ROLE_LABELS[createdInvite.role]} di ${mosqueName} melalui link berikut (berlaku hingga ${formatDate(createdInvite.expiresAt)}):\n${createdInvite.inviteUrl}`;

    return (
      <>
        <ScrollArea className="-mx-4 **:data-[slot=scroll-area-viewport]:max-h-[60vh]">
          <div className="flex flex-col gap-4 px-4 pt-1 pb-6">
            <Alert>
              <AlertDescription>
                Link hanya ditampilkan <strong>satu kali</strong>. Salin dan bagikan sekarang
                sebelum menutup jendela ini.
              </AlertDescription>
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
                  onClick={() => void handleCopy(createdInvite.inviteUrl)}
                >
                  {copied ? <Check /> : <Copy />}
                </Button>
              </div>
            </div>
          </div>
        </ScrollArea>
        <DialogFooter className="flex-wrap gap-2 border-t pt-6">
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
          <Button className="px-6" onClick={onClose}>
            Selesai
          </Button>
        </DialogFooter>
      </>
    );
  }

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
                              <SelectTrigger
                                id="inv-dept"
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
                      <FieldDescription>
                        Kosongkan agar link dapat digunakan siapa saja yang menerimanya.
                      </FieldDescription>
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
                      <FieldDescription>Berlaku 1 sampai 30 hari sejak dibuat.</FieldDescription>
                      {isInvalid && <FieldError errors={field.state.meta.errors} />}
                    </Field>
                  );
                }}
              </form.Field>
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
          <span>{busy ? "Membuat..." : "Buat Link"}</span>
        </Button>
      </DialogFooter>
    </form>
  );
}
