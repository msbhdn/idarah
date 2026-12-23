import { createFileRoute } from "@tanstack/react-router";
import { and, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/index";
import { files, type MosqueRole } from "@/db/schema/core";
import { legalDocuments, workPrograms } from "@/db/schema/kelembagaan";
import { financialTransactions } from "@/db/schema/keuangan";
import { hasPermission } from "@/lib/rbac";
import { getAdapterForDriver } from "@/lib/storage/index";
import { HttpError, requireMosqueAccess } from "@/lib/tenant";

const uuidSchema = z.uuid();

function sanitizeHeaderFilename(name: string): string {
  return name.replaceAll(/["\r\n\\]/g, "_").slice(0, 180) || "file";
}

export const Route = createFileRoute("/api/files/$id")({
  server: {
    handlers: {
      GET: async ({ request, params }: { request: Request; params: { id: string } }) => {
        if (!uuidSchema.safeParse(params.id).success) {
          return new Response("ID berkas tidak valid.", { status: 400 });
        }

        const db = getDb();
        const [fileRow] = await db.select().from(files).where(eq(files.id, params.id)).limit(1);

        if (!fileRow) {
          return new Response("Berkas tidak ditemukan.", { status: 404 });
        }

        if (fileRow.visibility === "PRIVATE") {
          let access: Awaited<ReturnType<typeof requireMosqueAccess>>;
          try {
            access = await requireMosqueAccess(request.headers, {
              mosqueId: fileRow.mosqueId,
            });
          } catch (err) {
            if (err instanceof HttpError) {
              return new Response(err.message, { status: err.status });
            }
            return new Response("Akses ditolak.", { status: 403 });
          }

          const role = access.member.role as MosqueRole;

          const linkedTxRows = await db
            .select({ workProgramId: financialTransactions.workProgramId })
            .from(financialTransactions)
            .where(
              and(
                eq(financialTransactions.mosqueId, fileRow.mosqueId),
                eq(financialTransactions.attachmentFileId, fileRow.id)
              )
            );

          if (linkedTxRows.length > 0 && !hasPermission(role, "transaction:read")) {
            let allowedOwnProgram = false;
            if (hasPermission(role, "transaction:read_own_program") && access.member.departmentId) {
              const programIds = linkedTxRows
                .map((row) => row.workProgramId)
                .filter((id): id is string => Boolean(id));
              if (programIds.length > 0) {
                const [matchingProgram] = await db
                  .select({ id: workPrograms.id })
                  .from(workPrograms)
                  .where(
                    and(
                      eq(workPrograms.mosqueId, fileRow.mosqueId),
                      eq(workPrograms.departmentId, access.member.departmentId),
                      inArray(workPrograms.id, programIds)
                    )
                  )
                  .limit(1);
                allowedOwnProgram = Boolean(matchingProgram);
              }
            }
            if (!allowedOwnProgram) {
              return new Response("Akses ditolak.", { status: 403 });
            }
          }

          const [linkedLegal] = await db
            .select({ id: legalDocuments.id })
            .from(legalDocuments)
            .where(
              and(
                eq(legalDocuments.mosqueId, fileRow.mosqueId),
                eq(legalDocuments.fileId, fileRow.id)
              )
            )
            .limit(1);

          if (linkedLegal && !hasPermission(role, "legal:read")) {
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
                  fileRow.visibility === "PRIVATE" ? "private, no-store" : "public, max-age=60",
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
              fileRow.visibility === "PRIVATE" ? "private, no-store" : "public, max-age=3600",
          },
        });
      },
    },
  },
});
