import { createFileRoute } from "@tanstack/react-router";
import type { MosqueRole } from "@/db/schema/core";
import { hasPermission } from "@/lib/rbac";
import { uploadMosqueFile } from "@/lib/storage/index";
import { HttpError, requireMosqueAccess } from "@/lib/tenant";

export const Route = createFileRoute("/api/files/upload")({
  server: {
    handlers: {
      POST: async ({ request }: { request: Request }) => {
        let formData: FormData;
        try {
          formData = await request.formData();
        } catch {
          return Response.json({ error: "Format unggahan tidak valid." }, { status: 400 });
        }

        const rawPurpose = formData.get("purpose");
        const purpose = typeof rawPurpose === "string" && rawPurpose ? rawPurpose : "legal";
        if (purpose !== "legal" && purpose !== "transaction") {
          return Response.json({ error: "Tujuan unggahan tidak dikenali." }, { status: 400 });
        }

        const rawSlug = formData.get("slug");
        const slug = typeof rawSlug === "string" && rawSlug.trim() ? rawSlug.trim() : undefined;

        let access: Awaited<ReturnType<typeof requireMosqueAccess>>;
        try {
          if (purpose === "legal") {
            access = await requireMosqueAccess(request.headers, { slug }, "legal:create");
          } else {
            access = await requireMosqueAccess(request.headers, { slug });
            const role = access.member.role as MosqueRole;
            if (
              !hasPermission(role, "transaction:create") &&
              !hasPermission(role, "transaction:update")
            ) {
              return Response.json(
                { error: "Peran Anda tidak memiliki izin untuk mengunggah bukti transaksi." },
                { status: 403 }
              );
            }
          }
        } catch (err) {
          if (err instanceof HttpError) {
            return Response.json({ error: err.message }, { status: err.status });
          }
          return Response.json({ error: "Akses ditolak." }, { status: 403 });
        }

        const file = formData.get("file");
        if (!(file instanceof File)) {
          return Response.json({ error: "Berkas wajib dipilih." }, { status: 400 });
        }

        try {
          const record = await uploadMosqueFile({
            mosqueId: access.mosque.id,
            uploadedBy: access.user.id,
            visibility: "PRIVATE",
            fileName: file.name,
            mimeType: file.type,
            data: await file.arrayBuffer(),
          });

          return Response.json(
            {
              id: record.id,
              originalName: record.originalName,
              mimeType: record.mimeType,
              sizeBytes: record.sizeBytes,
            },
            { status: 201 }
          );
        } catch (err) {
          const message = err instanceof Error ? err.message : "Gagal mengunggah berkas.";
          return Response.json({ error: message }, { status: 400 });
        }
      },
    },
  },
});
