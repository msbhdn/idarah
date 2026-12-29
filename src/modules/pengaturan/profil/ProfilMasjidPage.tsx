import { useForm } from "@tanstack/react-form";
import { Building2, Info, Trash2, Upload } from "lucide-react";
import { type ChangeEvent, useEffect, useRef, useState } from "react";
import type { z } from "zod";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useServerAction } from "@/hooks/use-server-action";
import { formatFileSize } from "@/lib/format";
import { mosqueProfileFormSchema } from "../schemas";
import { updateMosqueProfileFn } from "../server";

const ALLOWED_LOGO_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_LOGO_SIZE_BYTES = 2 * 1024 * 1024;

export interface MosqueProfileData {
  id: string;
  slug: string;
  name: string;
  address: string | null;
  phone: string | null;
  email: string | null;
  logoFileId: string | null;
  logoUrl: string | null;
  logoFile: {
    id: string;
    originalName: string;
    mimeType: string;
    sizeBytes: number;
  } | null;
}

interface ProfilMasjidPageProps {
  slug?: string;
  mosque: MosqueProfileData;
  canEdit: boolean;
}

export function ProfilMasjidPage({ slug, mosque, canEdit }: ProfilMasjidPageProps) {
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const formKey = [
    mosque.id,
    mosque.name,
    mosque.address ?? "",
    mosque.phone ?? "",
    mosque.email ?? "",
    mosque.logoFileId ?? "none",
  ].join("|");

  return (
    <div className="space-y-4">
      {!canEdit && (
        <Alert>
          <Info />
          <AlertDescription>
            Hanya Admin / Ketua yang dapat mengubah profil dan logo masjid.
          </AlertDescription>
        </Alert>
      )}
      {savedMessage && (
        <Alert>
          <AlertDescription>{savedMessage}</AlertDescription>
        </Alert>
      )}
      <ProfilMasjidForm
        key={formKey}
        slug={slug}
        mosque={mosque}
        canEdit={canEdit}
        onSaved={(msg) => setSavedMessage(msg)}
        onClearSaved={() => setSavedMessage(null)}
      />
    </div>
  );
}

interface ProfilMasjidFormProps extends ProfilMasjidPageProps {
  onSaved: (message: string) => void;
  onClearSaved: () => void;
}

function ProfilMasjidForm({ slug, mosque, canEdit, onSaved, onClearSaved }: ProfilMasjidFormProps) {
  const { busy, error, setError, clearError, run } = useServerAction();
  const [existingLogoFileId, setExistingLogoFileId] = useState<string | null>(mosque.logoFileId);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewObjectUrl, setPreviewObjectUrl] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      if (previewObjectUrl) {
        URL.revokeObjectURL(previewObjectUrl);
      }
    };
  }, [previewObjectUrl]);

  const previewUrl = previewObjectUrl ?? (existingLogoFileId ? mosque.logoUrl : null);
  const previewMeta = selectedFile
    ? { name: selectedFile.name, sizeBytes: selectedFile.size }
    : existingLogoFileId && mosque.logoFile
      ? { name: mosque.logoFile.originalName, sizeBytes: mosque.logoFile.sizeBytes }
      : null;

  function clearSelectedFile() {
    setSelectedFile(null);
    setPreviewObjectUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    onClearSaved();
    clearError();
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      clearSelectedFile();
      return;
    }

    if (!ALLOWED_LOGO_MIME_TYPES.has(file.type)) {
      clearSelectedFile();
      setError("Logo masjid harus berformat JPG, PNG, atau WEBP.");
      return;
    }

    if (file.size > MAX_LOGO_SIZE_BYTES) {
      clearSelectedFile();
      setError("Ukuran logo maksimal 2 MB.");
      return;
    }

    setPreviewObjectUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
    setSelectedFile(file);
  }

  function handleRemoveLogo() {
    onClearSaved();
    clearError();
    clearSelectedFile();
    setExistingLogoFileId(null);
  }

  const defaultValues: z.input<typeof mosqueProfileFormSchema> = {
    name: mosque.name,
    address: mosque.address ?? "",
    phone: mosque.phone ?? "",
    email: mosque.email ?? "",
  };

  const form = useForm({
    defaultValues,
    validators: {
      onSubmit: mosqueProfileFormSchema,
    },
    onSubmit: async ({ value }) => {
      onClearSaved();
      const res = await run(
        async () => {
          let nextLogoFileId: string | null | undefined = existingLogoFileId;

          if (selectedFile) {
            const formData = new FormData();
            formData.append("file", selectedFile);
            formData.append("purpose", "mosque_logo");
            if (slug) formData.append("slug", slug);

            const uploadRes = await fetch("/api/files/upload", {
              method: "POST",
              body: formData,
            });
            const body = (await uploadRes.json().catch(() => ({}))) as {
              id?: string;
              error?: string;
            };
            if (!uploadRes.ok || !body.id) {
              throw new Error(body.error ?? "Gagal mengunggah logo masjid.");
            }
            nextLogoFileId = body.id;
          } else if (existingLogoFileId === mosque.logoFileId) {
            nextLogoFileId = undefined;
          }

          await updateMosqueProfileFn({
            data: {
              slug,
              name: value.name,
              address: value.address,
              phone: value.phone,
              email: value.email,
              logoFileId: nextLogoFileId,
            },
          });
        },
        { fallbackError: "Gagal menyimpan profil masjid." }
      );

      if (res.ok) {
        clearSelectedFile();
        onSaved("Profil dan logo masjid berhasil disimpan.");
      }
    },
  });

  const hasLogo = Boolean(previewUrl);

  return (
    <div className="space-y-4">
      {error && <Alert variant="destructive">{error}</Alert>}

      <form
        noValidate
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          void form.handleSubmit();
        }}
      >
        <Card>
          <CardHeader>
            <CardTitle>Logo Masjid</CardTitle>
            <CardDescription>
              Ditampilkan pada identitas masjid dan halaman publik. Format JPG, PNG, atau WEBP
              (maksimal 2 MB).
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <div className="flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted">
              {previewUrl ? (
                <img
                  src={previewUrl}
                  alt={`Logo ${mosque.name}`}
                  className="size-full object-contain"
                />
              ) : (
                <Building2 className="size-10 text-muted-foreground" />
              )}
            </div>

            <div className="flex-1 space-y-2">
              {previewMeta ? (
                <p className="text-sm font-medium break-all">
                  {previewMeta.name}
                  <span className="ml-2 font-normal text-muted-foreground">
                    ({formatFileSize(previewMeta.sizeBytes)})
                  </span>
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">Belum ada logo masjid terpasang.</p>
              )}

              {canEdit && (
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    ref={fileInputRef}
                    id="mosque-logo-input"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    disabled={busy}
                    onChange={handleFileChange}
                    className="max-w-xs"
                  />
                  {hasLogo && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={handleRemoveLogo}
                    >
                      <Trash2 />
                      Hapus Logo
                    </Button>
                  )}
                </div>
              )}

              {selectedFile && (
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Upload className="size-3 shrink-0" />
                  Logo baru akan diunggah saat Anda menyimpan perubahan.
                </p>
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Profil Resmi Masjid</CardTitle>
            <CardDescription>
              Informasi identitas dasar dan kontak masjid yang digunakan di dashboard maupun halaman
              publik.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <FieldGroup className="gap-4">
              <form.Field name="name">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid} data-disabled={!canEdit}>
                      <FieldLabel htmlFor="mosque-name">Nama Masjid</FieldLabel>
                      <Input
                        id="mosque-name"
                        value={field.state.value}
                        disabled={!canEdit || busy}
                        onBlur={field.handleBlur}
                        onChange={(e) => {
                          onClearSaved();
                          field.handleChange(e.target.value);
                        }}
                        aria-invalid={isInvalid}
                      />
                      {isInvalid && <FieldError errors={field.state.meta.errors} />}
                    </Field>
                  );
                }}
              </form.Field>

              <form.Field name="address">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid} data-disabled={!canEdit}>
                      <FieldLabel htmlFor="mosque-address">Alamat Lengkap</FieldLabel>
                      <Textarea
                        id="mosque-address"
                        rows={3}
                        placeholder="Jl. Contoh No. 1, Kelurahan, Kecamatan, Kota"
                        value={field.state.value}
                        disabled={!canEdit || busy}
                        onBlur={field.handleBlur}
                        onChange={(e) => {
                          onClearSaved();
                          field.handleChange(e.target.value);
                        }}
                        aria-invalid={isInvalid}
                      />
                      {isInvalid && <FieldError errors={field.state.meta.errors} />}
                    </Field>
                  );
                }}
              </form.Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <form.Field name="phone">
                  {(field) => {
                    const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                    return (
                      <Field data-invalid={isInvalid} data-disabled={!canEdit}>
                        <FieldLabel htmlFor="mosque-phone">Nomor Telepon</FieldLabel>
                        <Input
                          id="mosque-phone"
                          placeholder="0812-xxxx-xxxx"
                          value={field.state.value}
                          disabled={!canEdit || busy}
                          onBlur={field.handleBlur}
                          onChange={(e) => {
                            onClearSaved();
                            field.handleChange(e.target.value);
                          }}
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
                      <Field data-invalid={isInvalid} data-disabled={!canEdit}>
                        <FieldLabel htmlFor="mosque-email">Email Resmi</FieldLabel>
                        <Input
                          id="mosque-email"
                          type="email"
                          placeholder="dkm@masjid.or.id"
                          value={field.state.value}
                          disabled={!canEdit || busy}
                          onBlur={field.handleBlur}
                          onChange={(e) => {
                            onClearSaved();
                            field.handleChange(e.target.value);
                          }}
                          aria-invalid={isInvalid}
                        />
                        <FieldDescription>
                          Opsional. Dapat ditampilkan sebagai kontak resmi jamaah.
                        </FieldDescription>
                        {isInvalid && <FieldError errors={field.state.meta.errors} />}
                      </Field>
                    );
                  }}
                </form.Field>
              </div>
            </FieldGroup>
          </CardContent>
        </Card>

        {canEdit && (
          <div className="flex justify-end">
            <Button type="submit" disabled={busy}>
              {busy ? "Menyimpan..." : "Simpan Perubahan"}
            </Button>
          </div>
        )}
      </form>
    </div>
  );
}
