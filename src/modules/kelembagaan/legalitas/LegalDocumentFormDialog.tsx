import { useForm } from "@tanstack/react-form";
import { Upload } from "lucide-react";
import { useState } from "react";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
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
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-none data-[side=right]:md:max-w-lg">
        <SheetHeader className="border-b px-6 py-4 pr-12">
          <SheetTitle>{editing ? "Edit Dokumen Legalitas" : "Tambah Dokumen Legalitas"}</SheetTitle>
          <SheetDescription>
            Format berkas didukung: PDF, JPG, PNG, WEBP, DOCX, XLSX (maks. 10 MB).
          </SheetDescription>
        </SheetHeader>
        <LegalDocumentFormBody
          key={`${open ? "open" : "closed"}-${editing?.id ?? "new"}`}
          slug={slug}
          editing={editing}
          onClose={() => onOpenChange(false)}
        />
      </SheetContent>
    </Sheet>
  );
}

function LegalDocumentFormBody({
  slug,
  editing,
  onClose,
}: Omit<LegalDocumentFormDialogProps, "open" | "onOpenChange"> & { onClose: () => void }) {
  const { busy, run } = useServerAction();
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
      if (res.ok) {
        toast.add({
          type: "success",
          title: editing ? "Dokumen legalitas diperbarui" : "Dokumen legalitas ditambahkan",
          description: `Dokumen "${value.title}" berhasil disimpan.`,
        });
        onClose();
        return;
      }

      toast.add({
        type: "error",
        title: "Gagal menyimpan dokumen legalitas",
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
                                  <span className="max-w-full whitespace-normal">
                                    {LEGAL_CATEGORY_LABELS[c]}
                                  </span>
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
                          placeholder="Masukkan nomor (opsional)"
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
                      <FieldLabel htmlFor="leg-issuer">Penerbit / Instansi</FieldLabel>
                      <Input
                        id="leg-issuer"
                        placeholder="Masukkan penerbit dokumen (opsional)"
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
                <form.Field name="issuedAt">
                  {(field) => {
                    const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                    return (
                      <Field data-invalid={isInvalid}>
                        <FieldLabel htmlFor="leg-issued">Tanggal Terbit</FieldLabel>
                        <Input
                          id="leg-issued"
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

                <form.Field name="expiresAt">
                  {(field) => {
                    const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                    return (
                      <Field data-invalid={isInvalid}>
                        <FieldLabel htmlFor="leg-exp">Tanggal Berakhir</FieldLabel>
                        <Input
                          id="leg-exp"
                          type="date"
                          className="appearance-none max-w-full"
                          value={field.state.value ?? ""}
                          onBlur={field.handleBlur}
                          onChange={(e) => field.handleChange(e.target.value)}
                          aria-invalid={isInvalid}
                        />
                        <FieldDescription>Kedaluwarsa (kosong = seumur hidup)</FieldDescription>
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
                      <FieldLabel htmlFor="leg-notes">Catatan dokumen</FieldLabel>
                      <Textarea
                        id="leg-notes"
                        rows={3}
                        className="min-h-24"
                        placeholder="Catatan tambahan mengenai dokumen (opsional)"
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
