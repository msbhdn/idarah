import { useForm } from "@tanstack/react-form";
import { Upload } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { LegalDocumentCategory } from "@/db/schema/kelembagaan";
import { useServerAction } from "@/hooks/use-server-action";
import { formatFileSize } from "@/lib/format";
import type { LegalDocumentItem } from "@/types/kelembagaan";
import { LEGAL_CATEGORY_LABELS } from "../rules";
import { legalDocumentFormSchema } from "../schemas";
import { createLegalDocumentFn, updateLegalDocumentFn } from "../server";

const LEGAL_CATEGORIES = Object.keys(LEGAL_CATEGORY_LABELS) as LegalDocumentCategory[];

interface LegalDocumentFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slug?: string;
  editing: LegalDocumentItem | null;
}

export function LegalDocumentFormDialog({
  open,
  onOpenChange,
  slug,
  editing,
}: LegalDocumentFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {editing ? "Edit Dokumen Legalitas" : "Tambah Dokumen Legalitas"}
          </DialogTitle>
          <DialogDescription>
            Format berkas didukung: PDF, JPG, PNG, WEBP, DOCX, XLSX (maks. 10 MB).
          </DialogDescription>
        </DialogHeader>
        <LegalDocumentFormBody
          key={`${open ? "open" : "closed"}-${editing?.id ?? "new"}`}
          slug={slug}
          editing={editing}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function LegalDocumentFormBody({
  slug,
  editing,
  onClose,
}: Omit<LegalDocumentFormDialogProps, "open" | "onOpenChange"> & { onClose: () => void }) {
  const { busy, error, run } = useServerAction();
  const [existingFileId, setExistingFileId] = useState<string | null>(editing?.fileId ?? null);
  const [existingFileName, setExistingFileName] = useState<string | null>(
    editing?.fileName ?? null
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const defaultValues: z.input<typeof legalDocumentFormSchema> = {
    category: editing?.category ?? "SK_DKM",
    title: editing?.title ?? "",
    documentNumber: editing?.documentNumber ?? "",
    issuer: editing?.issuer ?? "",
    issuedAt: editing?.issuedAt ?? "",
    expiresAt: editing?.expiresAt ?? "",
    notes: editing?.notes ?? "",
  };

  const form = useForm({
    defaultValues,
    validators: {
      onSubmit: legalDocumentFormSchema,
    },
    onSubmit: async ({ value }) => {
      const res = await run(
        async () => {
          let fileId = existingFileId;
          if (selectedFile) {
            const formData = new FormData();
            formData.append("file", selectedFile);
            formData.append("purpose", "legal");
            if (slug) formData.append("slug", slug);

            const uploadRes = await fetch("/api/files/upload", {
              method: "POST",
              body: formData,
            });
            const body = (await uploadRes.json()) as { id?: string; error?: string };
            if (!uploadRes.ok || !body.id) {
              throw new Error(body.error ?? "Gagal mengunggah berkas lampiran.");
            }
            fileId = body.id;
          }

          const payload = {
            slug,
            category: value.category,
            title: value.title,
            documentNumber: value.documentNumber || null,
            issuer: value.issuer || null,
            issuedAt: value.issuedAt || null,
            expiresAt: value.expiresAt || null,
            fileId,
            notes: value.notes || null,
          };

          if (editing) {
            await updateLegalDocumentFn({ data: { ...payload, id: editing.id } });
          } else {
            await createLegalDocumentFn({ data: payload });
          }
        },
        { fallbackError: "Gagal menyimpan dokumen legalitas." }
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
          <form.Field name="category">
            {(field) => {
              const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
              return (
                <Field data-invalid={isInvalid}>
                  <FieldLabel htmlFor="leg-cat">Kategori</FieldLabel>
                  <Select
                    items={LEGAL_CATEGORY_LABELS}
                    value={field.state.value}
                    onValueChange={(v) => {
                      if (v) field.handleChange(v as LegalDocumentCategory);
                    }}
                  >
                    <SelectTrigger id="leg-cat" className="w-full" aria-invalid={isInvalid}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {LEGAL_CATEGORIES.map((c) => (
                          <SelectItem key={c} value={c}>
                            {LEGAL_CATEGORY_LABELS[c]}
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

          <form.Field name="documentNumber">
            {(field) => {
              const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
              return (
                <Field data-invalid={isInvalid}>
                  <FieldLabel htmlFor="leg-num">Nomor Dokumen</FieldLabel>
                  <Input
                    id="leg-num"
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

        <form.Field name="title">
          {(field) => {
            const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
            return (
              <Field data-invalid={isInvalid}>
                <FieldLabel htmlFor="leg-title">Judul Dokumen</FieldLabel>
                <Input
                  id="leg-title"
                  placeholder="SK Pengurus DKM 2026-2029"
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

        <form.Field name="issuer">
          {(field) => {
            const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
            return (
              <Field data-invalid={isInvalid}>
                <FieldLabel htmlFor="leg-issuer">Penerbit / Instansi (Opsional)</FieldLabel>
                <Input
                  id="leg-issuer"
                  placeholder="KUA / Kemenag / Notaris"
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

        <div className="grid gap-3 sm:grid-cols-2">
          <form.Field name="issuedAt">
            {(field) => {
              const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
              return (
                <Field data-invalid={isInvalid}>
                  <FieldLabel htmlFor="leg-issued">Tanggal Terbit</FieldLabel>
                  <Input
                    id="leg-issued"
                    type="date"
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

          <form.Field name="expiresAt">
            {(field) => {
              const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
              return (
                <Field data-invalid={isInvalid}>
                  <FieldLabel htmlFor="leg-exp">Kedaluwarsa (kosong = seumur hidup)</FieldLabel>
                  <Input
                    id="leg-exp"
                    type="date"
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

        <Field>
          <FieldLabel htmlFor="leg-file">Lampiran Berkas Privat</FieldLabel>
          <Input
            id="leg-file"
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp,.docx,.xlsx"
            onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
          />
          {selectedFile ? (
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <Upload className="size-3 shrink-0" />
              {selectedFile.name} ({formatFileSize(selectedFile.size)})
            </p>
          ) : (
            existingFileName && (
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Berkas saat ini: {existingFileName}</span>
                <Button
                  type="button"
                  variant="link"
                  size="xs"
                  className="h-auto p-0 text-destructive"
                  onClick={() => {
                    setExistingFileId(null);
                    setExistingFileName(null);
                  }}
                >
                  Lepas berkas
                </Button>
              </div>
            )
          )}
        </Field>

        <form.Field name="notes">
          {(field) => {
            const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
            return (
              <Field data-invalid={isInvalid}>
                <FieldLabel htmlFor="leg-notes">Catatan (Opsional)</FieldLabel>
                <Textarea
                  id="leg-notes"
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
