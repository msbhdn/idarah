import { createFileRoute } from "@tanstack/react-router";
import { aliasedTable, and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/index";
import { mosqueMembers, mosques, userAvatars } from "@/db/schema/core";
import { getAdapterForDriver } from "@/lib/storage/index";
import { HttpError, requireSession } from "@/lib/tenant";

const uuidSchema = z.uuid();

function sanitizeHeaderFilename(name: string): string {
  return name.replaceAll(/["\r\n\\]/g, "_").slice(0, 180) || "avatar";
}

export const Route = createFileRoute("/api/files/avatar/$id")({
  server: {
    handlers: {
      GET: async ({ request, params }: { request: Request; params: { id: string } }) => {
        if (!uuidSchema.safeParse(params.id).success) {
          return new Response("ID foto profil tidak valid.", { status: 400 });
        }

        let session: Awaited<ReturnType<typeof requireSession>>;
        try {
          session = await requireSession(request.headers, { allowMustChangePassword: true });
        } catch (err) {
          if (err instanceof HttpError) {
            return new Response(err.message, { status: err.status });
          }
          return new Response("Silakan login terlebih dahulu.", { status: 401 });
        }

        const db = getDb();
        const [avatar] = await db
          .select()
          .from(userAvatars)
          .where(eq(userAvatars.id, params.id))
          .limit(1);

        if (!avatar) {
          return new Response("Foto profil tidak ditemukan.", { status: 404 });
        }

        if (avatar.userId !== session.user.id) {
          const targetMember = aliasedTable(mosqueMembers, "target_member");
          const [shared] = await db
            .select({ mosqueId: mosques.id })
            .from(mosqueMembers)
            .innerJoin(mosques, eq(mosqueMembers.mosqueId, mosques.id))
            .innerJoin(targetMember, eq(targetMember.mosqueId, mosques.id))
            .where(
              and(
                eq(mosques.isActive, true),
                eq(mosqueMembers.userId, session.user.id),
                eq(mosqueMembers.isActive, true),
                eq(targetMember.userId, avatar.userId)
              )
            )
            .limit(1);

          if (!shared) {
            return new Response("Akses ditolak.", { status: 403 });
          }
        }

        const adapter = getAdapterForDriver(avatar.storageDriver);
        if (avatar.storageDriver === "s3" && adapter.getSignedUrl) {
          const signedUrl = await adapter.getSignedUrl(avatar.storageKey, 60);
          if (signedUrl) {
            return new Response(null, {
              status: 302,
              headers: {
                Location: signedUrl,
                "Cache-Control": "private, max-age=60",
              },
            });
          }
        }

        const stream = await adapter.getStream(avatar.storageKey);
        if (!stream) {
          return new Response("Berkas fisik tidak ditemukan.", { status: 404 });
        }

        return new Response(stream, {
          status: 200,
          headers: {
            "Content-Type": avatar.mimeType,
            "Content-Disposition": `inline; filename="${sanitizeHeaderFilename(avatar.originalName)}"`,
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "private, max-age=3600, immutable",
          },
        });
      },
    },
  },
});
