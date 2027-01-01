import { useForm } from "@tanstack/react-form";
import { Trash2, Upload } from "lucide-react";
import { type ChangeEvent, useEffect, useRef, useState } from "react";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { UserAvatar } from "@/components/user-avatar";
import { useServerAction } from "@/hooks/use-server-action";
import { formatFileSize } from "@/lib/format";
import { updateUserProfileFormSchema } from "./schemas";
import { updateUserProfileFn } from "./server";
import type { UserProfileData } from "./types";

// Keep local constants so server-only node:path/DB imports in src/lib/storage/avatar.ts stay out of the client bundle.
const ALLOWED_AVATAR_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const MAX_AVATAR_SIZE_BYTES = 2 * 1024 * 1024;

interface ProfileIdentityCardProps {
  name: string;
  image: string | null;
  avatarId: string | null;
  avatarFile: UserProfileData["avatarFile"];
}

/** Kartu pengaturan foto profil dan nama lengkap pengguna. */
export function ProfileIdentityCard({
  name,
  image,
  avatarId,
  avatarFile,
}: ProfileIdentityCardProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Foto Profil &amp; Nama</CardTitle>
        <CardDescription>
          Foto profil ditampilkan di header dashboard dan daftar pengurus. Format JPG, PNG, atau
          WEBP (maksimal 2 MB).
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ProfileIdentityForm
          key={`${name}|${avatarId ?? "none"}`}
          name={name}
          image={image}
          avatarId={avatarId}
          avatarFile={avatarFile}
        />
      </CardContent>
    </Card>
  );
}

function ProfileIdentityForm({ name, image, avatarId, avatarFile }: ProfileIdentityCardProps) {
  const { busy, run } = useServerAction();
  const [existingAvatarId, setExistingAvatarId] = useState<string | null>(avatarId);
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

  const previewUrl = previewObjectUrl ?? (existingAvatarId ? image : null);
  const previewMeta = selectedFile
    ? { name: selectedFile.name, sizeBytes: selectedFile.size }
    : existingAvatarId && avatarFile
      ? { name: avatarFile.originalName, sizeBytes: avatarFile.sizeBytes }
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
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      clearSelectedFile();
      return;
    }

    if (!ALLOWED_AVATAR_MIME_TYPES.has(file.type)) {
      clearSelectedFile();
      toast.add({
        type: "error",
        title: "Berkas tidak valid",
        description: "Foto profil harus berformat JPG, PNG, atau WEBP.",
      });
      return;
    }

    if (file.size > MAX_AVATAR_SIZE_BYTES) {
      clearSelectedFile();
      toast.add({
        type: "error",
        title: "Berkas terlalu besar",
        description: "Ukuran foto profil maksimal 2 MB.",
      });
      return;
    }

    setPreviewObjectUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
    setSelectedFile(file);
  }

  function handleRemoveAvatar() {
    clearSelectedFile();
    setExistingAvatarId(null);
  }

  const defaultValues: z.input<typeof updateUserProfileFormSchema> = {
    name,
  };

  const form = useForm({
    defaultValues,
    validators: {
      onSubmit: updateUserProfileFormSchema,
    },
    onSubmit: async ({ value }) => {
      const res = await run(
        async () => {
          let nextAvatarId: string | null | undefined;

          if (selectedFile) {
            const formData = new FormData();
            formData.append("file", selectedFile);

            const uploadRes = await fetch("/api/files/avatar", {
              method: "POST",
              body: formData,
            });
            const body = (await uploadRes.json().catch(() => ({}))) as {
              id?: string;
              error?: string;
            };
            if (!uploadRes.ok || !body.id) {
              throw new Error(body.error ?? "Gagal mengunggah foto profil.");
            }
            nextAvatarId = body.id;
          } else if (existingAvatarId === avatarId) {
            nextAvatarId = undefined;
          } else {
            nextAvatarId = existingAvatarId;
          }

          await updateUserProfileFn({
            data: {
              name: value.name,
              avatarId: nextAvatarId,
            },
          });
        },
        { fallbackError: "Gagal menyimpan profil." }
      );

      if (!res.ok) {
        toast.add({
          type: "error",
          title: "Gagal menyimpan profil",
          description: res.error,
        });
        return;
      }

      clearSelectedFile();
      toast.add({
        type: "success",
        title: "Profil diperbarui",
        description: "Foto profil dan nama lengkap berhasil disimpan.",
      });
    },
  });

  return (
    <form
      noValidate
      className="space-y-6"
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        <form.Subscribe selector={(state) => state.values.name}>
          {(previewName) => <UserAvatar name={previewName || name} image={previewUrl} size="lg" />}
        </form.Subscribe>

        <div className="flex-1 space-y-2">
          {previewMeta ? (
            <p className="text-sm font-medium break-all">
              {previewMeta.name}
              <span className="ml-2 font-normal text-muted-foreground">
                ({formatFileSize(previewMeta.sizeBytes)})
              </span>
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">Belum ada foto profil terpasang.</p>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <Input
              ref={fileInputRef}
              id="profile-avatar-input"
              type="file"
              aria-label="Pilih foto profil"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy}
              onChange={handleFileChange}
              className="max-w-xs"
            />
            {Boolean(previewUrl) && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={busy}
                onClick={handleRemoveAvatar}
              >
                <Trash2 />
                Hapus Foto
              </Button>
            )}
          </div>

          {selectedFile && (
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <Upload className="size-3 shrink-0" />
              Foto baru akan diunggah saat Anda menyimpan perubahan.
            </p>
          )}
        </div>
      </div>

      <FieldGroup className="gap-4">
        <form.Field name="name">
          {(field) => {
            const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
            return (
              <Field data-invalid={isInvalid}>
                <FieldLabel htmlFor="profile-name">Nama Lengkap</FieldLabel>
                <Input
                  id="profile-name"
                  value={field.state.value}
                  disabled={busy}
                  autoComplete="name"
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

      <div className="flex justify-end">
        <Button type="submit" disabled={busy}>
          {busy ? "Menyimpan..." : "Simpan Profil"}
        </Button>
      </div>
    </form>
  );
}
