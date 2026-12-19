import { createServerFn } from "@tanstack/react-start";
import { getRequestHeaders } from "@tanstack/react-start/server";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/index";
import { mosqueMembers, mosques, users } from "@/db/schema/core";
import { seedNewMosqueDefaults } from "@/db/seed";
import { auditService } from "@/lib/audit";
import { createCredentialUser, normalizeEmail } from "@/lib/auth/credentials";
import { getAuth } from "@/lib/auth/index";
import { getEnv, isSaas, isSelfHost } from "@/lib/env";
import {
  getOptionalSession,
  getSelfHostStatus,
  getUserActiveMemberships,
  requireSession,
  resolvePublicTenant,
  validateMosqueSlug,
} from "@/lib/tenant";

const setupSelfHostSchema = z.object({
  mosqueName: z.string().trim().min(3, "Nama masjid minimal 3 karakter").max(120),
  mosqueAddress: z.string().trim().max(300).optional(),
  mosquePhone: z.string().trim().max(40).optional(),
  adminName: z.string().trim().min(2, "Nama admin minimal 2 karakter").max(100),
  adminEmail: z.string().email("Email tidak valid"),
  adminPassword: z.string().min(8, "Password minimal 8 karakter").max(128),
});

const registerSaasSchema = z.object({
  mosqueName: z.string().trim().min(3, "Nama masjid minimal 3 karakter").max(120),
  slug: z.string().trim().min(3).max(64),
  mosqueAddress: z.string().trim().max(300).optional(),
  adminName: z.string().trim().max(100).optional(),
  adminEmail: z.string().email("Email tidak valid").optional(),
  adminPassword: z.string().min(8, "Password minimal 8 karakter").max(128).optional(),
});

const completeFirstPasswordSchema = z.object({
  currentPassword: z.string().min(1, "Password saat ini wajib diisi"),
  newPassword: z.string().min(8, "Password baru minimal 8 karakter").max(128),
});

function toSlugBase(name: string): string {
  const cleaned = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return cleaned.length >= 3 ? cleaned : "masjid-utama";
}

export const getAppBootStateFn = createServerFn({ method: "GET" }).handler(
  async () => {
    const mode = getEnv().DEPLOYMENT_MODE;
    const headers = new Headers(getRequestHeaders());
    const session = await getOptionalSession(headers);
    const selfHostStatus =
      mode === "self-host" ? await getSelfHostStatus() : { initialized: true, mosqueCount: 0 };

    const memberships = session
      ? await getUserActiveMemberships(session.user.id)
      : [];

    const mustChangePassword = Boolean(
      (session?.user as { mustChangePassword?: boolean } | undefined)
        ?.mustChangePassword
    );

    return {
      mode,
      initialized: selfHostStatus.initialized,
      user: session
        ? {
            id: session.user.id,
            name: session.user.name,
            email: session.user.email,
            mustChangePassword,
          }
        : null,
      memberships,
    };
  }
);

export const getPublicMosqueFn = createServerFn({ method: "GET" })
  .validator(z.object({ slug: z.string().optional() }).optional())
  .handler(async ({ data }) => {
    const mode = getEnv().DEPLOYMENT_MODE;
    const mosque = await resolvePublicTenant(data?.slug);
    return { mode, mosque };
  });

export const setupSelfHostMosqueFn = createServerFn({ method: "POST" })
  .validator(setupSelfHostSchema)
  .handler(async ({ data }) => {
    if (!isSelfHost()) {
      throw new Error("Setup wizard hanya tersedia pada mode self-host.");
    }

    const db = getDb();
    const status = await getSelfHostStatus();
    if (status.initialized) {
      throw new Error("Instalasi self-host sudah diinisialisasi.");
    }

    const email = normalizeEmail(data.adminEmail);
    const slug = toSlugBase(data.mosqueName);

    const created = await db.transaction(async (tx) => {
      const user = await createCredentialUser(tx, {
        name: data.adminName,
        email,
        password: data.adminPassword,
        mustChangePassword: false,
      });

      const [mosque] = await tx
        .insert(mosques)
        .values({
          slug,
          name: data.mosqueName,
          address: data.mosqueAddress || null,
          phone: data.mosquePhone || null,
          email,
        })
        .returning();

      if (!mosque) throw new Error("Gagal membuat data masjid.");

      await tx.insert(mosqueMembers).values({
        mosqueId: mosque.id,
        userId: user.id,
        role: "ADMIN_KETUA",
      });

      await seedNewMosqueDefaults(tx, mosque.id);

      await auditService.record(tx, {
        mosqueId: mosque.id,
        actorUserId: user.id,
        action: "MOSQUE_CREATED",
        entityType: "MOSQUE",
        entityId: mosque.id,
        afterData: { name: mosque.name, slug: mosque.slug, mode: "self-host" },
      });

      return { mosque, user };
    });

    await getAuth().api.signInEmail({
      body: { email, password: data.adminPassword },
      headers: new Headers(getRequestHeaders()),
    });

    return {
      mosqueSlug: created.mosque.slug,
      mosqueName: created.mosque.name,
    };
  });

export const registerSaasMosqueFn = createServerFn({ method: "POST" })
  .validator(registerSaasSchema)
  .handler(async ({ data }) => {
    if (!isSaas()) {
      throw new Error("Registrasi masjid baru hanya tersedia pada mode SaaS.");
    }

    const slugCheck = validateMosqueSlug(data.slug);
    if (!slugCheck.ok) {
      throw new Error(slugCheck.message);
    }

    const headers = new Headers(getRequestHeaders());
    const existingSession = await getOptionalSession(headers);
    const db = getDb();

    const [dupSlug] = await db
      .select({ id: mosques.id })
      .from(mosques)
      .where(eq(mosques.slug, slugCheck.slug))
      .limit(1);
    if (dupSlug) {
      throw new Error(`Slug "${slugCheck.slug}" sudah digunakan masjid lain.`);
    }

    if (!existingSession) {
      if (!data.adminName || data.adminName.trim().length < 2) {
        throw new Error("Nama pengurus wajib diisi.");
      }
      if (!data.adminEmail || !data.adminPassword) {
        throw new Error("Email dan password wajib diisi untuk membuat akun baru.");
      }
      const normalized = normalizeEmail(data.adminEmail);
      const [dupUser] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, normalized))
        .limit(1);
      if (dupUser) {
        throw new Error(
          "Email sudah terdaftar. Silakan login terlebih dahulu untuk mendaftarkan masjid baru."
        );
      }
    }

    const result = await db.transaction(async (tx) => {
      const userId = existingSession
        ? existingSession.user.id
        : (
            await createCredentialUser(tx, {
              name: data.adminName!,
              email: data.adminEmail!,
              password: data.adminPassword!,
              mustChangePassword: false,
            })
          ).id;

      const [mosque] = await tx
        .insert(mosques)
        .values({
          slug: slugCheck.slug,
          name: data.mosqueName,
          address: data.mosqueAddress || null,
          email: existingSession
            ? existingSession.user.email
            : normalizeEmail(data.adminEmail!),
        })
        .returning();

      if (!mosque) throw new Error("Gagal membuat masjid baru.");

      await tx.insert(mosqueMembers).values({
        mosqueId: mosque.id,
        userId,
        role: "ADMIN_KETUA",
      });

      await seedNewMosqueDefaults(tx, mosque.id);

      await auditService.record(tx, {
        mosqueId: mosque.id,
        actorUserId: userId,
        action: "MOSQUE_CREATED",
        entityType: "MOSQUE",
        entityId: mosque.id,
        afterData: { name: mosque.name, slug: mosque.slug, mode: "saas" },
      });

      return mosque;
    });

    if (!existingSession) {
      await getAuth().api.signInEmail({
        body: {
          email: normalizeEmail(data.adminEmail!),
          password: data.adminPassword!,
        },
        headers,
      });
    }

    return { mosqueSlug: result.slug, mosqueName: result.name };
  });

export const completeFirstPasswordChangeFn = createServerFn({ method: "POST" })
  .validator(completeFirstPasswordSchema)
  .handler(async ({ data }) => {
    if (data.currentPassword === data.newPassword) {
      throw new Error("Password baru harus berbeda dari password sementara.");
    }

    const headers = new Headers(getRequestHeaders());
    const sessionResult = await requireSession(headers, {
      allowMustChangePassword: true,
    });

    await getAuth().api.changePassword({
      body: {
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
        revokeOtherSessions: true,
      },
      headers,
    });

    const db = getDb();
    await db
      .update(users)
      .set({ mustChangePassword: false, updatedAt: new Date() })
      .where(eq(users.id, sessionResult.user.id));

    const memberships = await getUserActiveMemberships(sessionResult.user.id);
    for (const m of memberships) {
      await auditService.record(db, {
        mosqueId: m.mosqueId,
        actorUserId: sessionResult.user.id,
        action: "PASSWORD_CHANGED",
        entityType: "USER",
        entityId: sessionResult.user.id,
        afterData: { mustChangePassword: false },
      });
    }

    return {
      ok: true,
      redirectSlug: memberships[0]?.mosqueSlug ?? null,
      mode: getEnv().DEPLOYMENT_MODE,
    };
  });
