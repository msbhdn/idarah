import { createFileRoute } from "@tanstack/react-router";
import { extractClientIp } from "@/lib/rate-limit";
import {
  ALLOWED_AVATAR_MIME_TYPES,
  AvatarValidationError,
  buildAvatarUrl,
  MAX_AVATAR_SIZE_BYTES,
  uploadUserAvatar,
} from "@/lib/storage/avatar";
import { HttpError, requireSession } from "@/lib/tenant";
import { avatarUploadIpLimiter, avatarUploadUserLimiter } from "@/modules/profil/rate-limiters";

export const Route = createFileRoute("/api/files/avatar")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        let session: Awaited<ReturnType<typeof requireSession>>;
        try {
          session = await requireSession(request.headers);
        } catch (err) {
          if (err instanceof HttpError) {
            return Response.json({ error: err.message }, { status: err.status });
          }
          return Response.json({ error: "Silakan login terlebih dahulu." }, { status: 401 });
        }

        if (
          !(await avatarUploadUserLimiter.check(session.user.id)).allowed ||
          !(await avatarUploadIpLimiter.check(extractClientIp(request.headers))).allowed
        ) {
          return Response.json(
            { error: "Terlalu banyak unggahan foto profil. Silakan coba beberapa saat lagi." },
            { status: 429 }
          );
        }

        let formData: FormData;
        try {
          formData = await request.formData();
        } catch {
          return Response.json({ error: "Format unggahan tidak valid." }, { status: 400 });
        }

        const file = formData.get("file");
        if (!(file instanceof File)) {
          return Response.json({ error: "Berkas foto profil wajib dipilih." }, { status: 400 });
        }

        if (!ALLOWED_AVATAR_MIME_TYPES.has(file.type)) {
          return Response.json(
            { error: "Foto profil harus berformat JPG, PNG, atau WEBP." },
            { status: 400 }
          );
        }

        if (file.size <= 0) {
          return Response.json(
            { error: "Berkas foto profil tidak boleh kosong." },
            { status: 400 }
          );
        }

        if (file.size > MAX_AVATAR_SIZE_BYTES) {
          return Response.json({ error: "Ukuran foto profil maksimal 2 MB." }, { status: 400 });
        }

        try {
          const data = new Uint8Array(await file.arrayBuffer());
          const record = await uploadUserAvatar({
            userId: session.user.id,
            fileName: file.name,
            mimeType: file.type,
            data,
          });

          return Response.json(
            {
              id: record.id,
              url: buildAvatarUrl(record.id),
              originalName: record.originalName,
              mimeType: record.mimeType,
              sizeBytes: record.sizeBytes,
            },
            { status: 201 }
          );
        } catch (err) {
          if (err instanceof AvatarValidationError) {
            return Response.json({ error: err.message }, { status: 400 });
          }
          console.error("[AVATAR:upload_failed]", err);
          return Response.json({ error: "Gagal mengunggah foto profil." }, { status: 500 });
        }
      },
    },
  },
});
