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
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import type { FundRestrictionType } from "@/db/schema/keuangan";
import { useServerAction } from "@/hooks/use-server-action";
import type { FundItem } from "@/types/keuangan";
import { FUND_RESTRICTION_LABELS } from "../rules";
import { fundFormSchema } from "../schemas";
import { createFundFn, updateFundFn } from "../server";

const RESTRICTION_TYPES = Object.keys(FUND_RESTRICTION_LABELS) as FundRestrictionType[];

interface FundFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slug?: string;
  editing: FundItem | null;
}

export function FundFormDialog({ open, onOpenChange, slug, editing }: FundFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit Pos Dana" : "Tambah Pos Dana (ISAK 35)"}</DialogTitle>
          <DialogDescription>
            Klasifikasikan dana menjadi Tidak Terikat (operasional bebas) atau Terikat (khusus
            sesuai amanah donatur).
          </DialogDescription>
        </DialogHeader>
        <FundFormBody
          key={`${open ? "open" : "closed"}-${editing?.id ?? "new"}`}
          slug={slug}
          editing={editing}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function FundFormBody({
  slug,
  editing,
  onClose,
}: Omit<FundFormDialogProps, "open" | "onOpenChange"> & { onClose: () => void }) {
  const { busy, run } = useServerAction();

  const defaultValues: z.input<typeof fundFormSchema> = {
    name: editing?.name ?? "",
    restrictionType: editing?.restrictionType ?? "UNRESTRICTED",
    description: editing?.description ?? "",
    isActive: editing?.isActive ?? true,
  };

  const form = useForm({
    defaultValues,
    validators: { onSubmit: fundFormSchema },
    onSubmit: async ({ value }) => {
      const payload = {
        slug,
        name: value.name,
        restrictionType: value.restrictionType,
        description: value.description || null,
        isActive: value.isActive,
      };
      const res = await run(
        async () => {
          if (editing) {
            await updateFundFn({ data: { ...payload, id: editing.id } });
          } else {
            await createFundFn({ data: payload });
          }
        },
        { fallbackError: "Gagal menyimpan pos dana." }
      );
      if (res.ok) {
        toast.add({
          type: "success",
          title: editing ? "Pos dana diperbarui" : "Pos dana ditambahkan",
          description: `Pos dana "${value.name}" berhasil disimpan.`,
        });
        onClose();
        return;
      }

      toast.add({
        type: "error",
        title: "Gagal menyimpan pos dana",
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
              <form.Field name="name">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="fund-name">Nama Pos Dana</FieldLabel>
                      <Input
                        id="fund-name"
                        placeholder="Operasional / Zakat / Wakaf"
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

              <form.Field name="restrictionType">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="fund-restriction">Klasifikasi ISAK 35</FieldLabel>
                      <Select
                        items={FUND_RESTRICTION_LABELS}
                        value={field.state.value}
                        onValueChange={(v) => {
                          if (v) field.handleChange(v as FundRestrictionType);
                        }}
                      >
                        <SelectTrigger
                          id="fund-restriction"
                          className="w-full"
                          aria-invalid={isInvalid}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {RESTRICTION_TYPES.map((t) => (
                              <SelectItem key={t} value={t}>
                                <span className="max-w-full whitespace-normal">
                                  {FUND_RESTRICTION_LABELS[t]}
                                </span>
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                      <FieldDescription>
                        Pemindahan keluar dari Dana Terikat ke Dana Tidak Terikat wajib disertai
                        alasan.
                      </FieldDescription>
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
                      <FieldLabel htmlFor="fund-desc">Keterangan (Opsional)</FieldLabel>
                      <Textarea
                        id="fund-desc"
                        rows={2}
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
                        id="fund-active"
                        checked={field.state.value}
                        onCheckedChange={(v) => field.handleChange(v === true)}
                      />
                      <FieldLabel htmlFor="fund-active" className="cursor-pointer font-normal">
                        Pos dana aktif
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
