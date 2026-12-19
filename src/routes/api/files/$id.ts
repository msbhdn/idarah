import { createFileRoute } from "@tanstack/react-router";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/index";
import { files } from "@/db/schema/core";
import { getAdapterForDriver } from "@/lib/storage/index";
import { HttpError, requireMosqueAccess } from "@/lib/tenant";

const uuidSchema = z.string().uuid();

function sanitizeHeaderFilename(name: string): string {
  return name.replaceAll(/["\r\n\\]/g, "_").slice(0, 180) || "file";
}

export const Route = createFileRoute("/api/files/$id")({
  server: {
    handlers: {
      GET: async ({
        request,
        params,
      }: {
        request: Request;
        params: { id: string };
      }) => {
        if (!uuidSchema.safeParse(params.id).success) {
          return new Response("ID berkas tidak valid.", { status: 400 });
        }

        const db = getDb();
        const [fileRow] = await db
          .select()
          .from(files)
          .where(eq(files.id, params.id))
          .limit(1);

        if (!fileRow) {
          return new Response("Berkas tidak ditemukan.", { status: 404 });
        }

        if (fileRow.visibility === "PRIVATE") {
          try {
            await requireMosqueAccess(request.headers, {
              mosqueId: fileRow.mosqueId,
            });
          } catch (err) {
            if (err instanceof HttpError) {
              return new Response(err.message, { status: err.status });
            }
            return new Response("Akses ditolak.", { status: 403 });
          }
        }

        const adapter = getAdapterForDriver(fileRow.storageDriver);
        if (fileRow.storageDriver === "s3" && adapter.getSignedUrl) {
          const signedUrl = await adapter.getSignedUrl(fileRow.storageKey, 60);
          if (signedUrl) {
            return new Response(null, {
              status: 302,
              headers: {
                Location: signedUrl,
                "Cache-Control":
                  fileRow.visibility === "PRIVATE"
                    ? "private, no-store"
                    : "public, max-age=60",
              },
            });
          }
        }

        const stream = await adapter.getStream(fileRow.storageKey);
        if (!stream) {
          return new Response("Berkas fisik tidak ditemukan.", { status: 404 });
        }

        return new Response(stream, {
          status: 200,
          headers: {
            "Content-Type": fileRow.mimeType,
            "Content-Disposition": `inline; filename="${sanitizeHeaderFilename(fileRow.originalName)}"`,
            "X-Content-Type-Options": "nosniff",
            "Cache-Control":
              fileRow.visibility === "PRIVATE"
                ? "private, no-store"
                : "public, max-age=3600",
          },
        });
      },
    },
  },
});
