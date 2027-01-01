import { and, count, eq } from "drizzle-orm";
import { getDb, type DbOrTx } from "@/db/index";
import { mosqueMembers, mosques, users, type MosqueRole } from "@/db/schema/core";
import { getAuth } from "@/lib/auth/index";
import { isSelfHost } from "@/lib/env";
import { hasPermission, type Permission } from "@/lib/rbac";

export { canUserCreateAdditionalMosque, MAX_ACTIVE_MOSQUES_PER_USER } from "@/lib/mosque-quota";

/** Daftar slug URL yang dicadangkan sistem agar tidak bentrok dengan route aplikasi. */
export const RESERVED_SLUGS = new Set([
  "app",
  "api",
  "login",
  "logout",
  "setup",
  "invite",
  "change-password",
  "register",
  "verify-email",
  "terms",
  "privacy",
  "about",
  "donate",
  "assets",
  "static",
  "public",
  "admin",
  "kelembagaan",
  "administrasi",
  "keuangan",
  "pengawasan",
  "pengaturan",
  "profil",
]);

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/**
 * Memvalidasi format dan ketersediaan slug publik masjid.
 * @param raw Slug mentah dari input pengguna.
 */
export function validateMosqueSlug(
  raw: string
): { ok: true; slug: string } | { ok: false; message: string } {
  const slug = raw.trim().toLowerCase();
  if (slug.length < 3 || slug.length > 64) {
    return {
      ok: false,
      message: "Slug masjid harus terdiri dari 3 hingga 64 karakter.",
    };
  }
  if (!SLUG_REGEX.test(slug)) {
    return {
      ok: false,
      message: "Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung (-).",
    };
  }
  if (RESERVED_SLUGS.has(slug)) {
    return {
      ok: false,
      message: `Slug "${slug}" dicadangkan sistem dan tidak dapat digunakan.`,
    };
  }
  return { ok: true, slug };
}

/** Error HTTP terstruktur dengan kode status dan kode error aplikasi. */
export class HttpError extends Error {
  /**
   * Membuat instance `HttpError`.
   * @param status Kode status HTTP.
   * @param code Kode error internal yang stabil.
   * @param message Pesan error yang dapat ditampilkan.
   */
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = "HttpError";
  }
}

/** Mengambil status inisialisasi awal masjid pada mode `self-host`. */
export async function getSelfHostStatus(): Promise<{
  initialized: boolean;
  mosqueCount: number;
}> {
  const db = getDb();
  const [row] = await db.select({ value: count() }).from(mosques);
  const mosqueCount = Number(row?.value ?? 0);
  return {
    initialized: mosqueCount > 0,
    mosqueCount,
  };
}

/**
 * Menyelesaikan tenant masjid aktif untuk halaman publik.
 * Pada mode `self-host`, slug diabaikan dan masjid aktif pertama dikembalikan.
 * @param slug Slug masjid untuk mode `saas`.
 */
export async function resolvePublicTenant(slug?: string) {
  const db = getDb();
  if (isSelfHost()) {
    const [mosque] = await db
      .select({
        id: mosques.id,
        slug: mosques.slug,
        name: mosques.name,
        address: mosques.address,
        phone: mosques.phone,
        email: mosques.email,
        logoFileId: mosques.logoFileId,
        publicSettings: mosques.publicSettings,
      })
      .from(mosques)
      .where(eq(mosques.isActive, true))
      .limit(1);
    return mosque ?? null;
  }

  if (!slug) return null;
  const [mosque] = await db
    .select({
      id: mosques.id,
      slug: mosques.slug,
      name: mosques.name,
      address: mosques.address,
      phone: mosques.phone,
      email: mosques.email,
      logoFileId: mosques.logoFileId,
      publicSettings: mosques.publicSettings,
    })
    .from(mosques)
    .where(and(eq(mosques.slug, slug.toLowerCase()), eq(mosques.isActive, true)))
    .limit(1);

  return mosque ?? null;
}

/**
 * Mengambil sesi pengguna saat ini jika tersedia tanpa melempar error.
 * @param headers Header HTTP dari request masuk.
 */
export async function getOptionalSession(headers: Headers) {
  return getAuth().api.getSession({ headers });
}

/**
 * Memastikan request memiliki sesi login yang sah dan password sementara sudah diganti.
 * @param headers Header HTTP dari request masuk.
 * @param options Pengaturan pengecualian wajib ganti password.
 * @throws {HttpError} Dengan status `401` jika belum login atau `403` jika wajib ganti password.
 */
export async function requireSession(
  headers: Headers,
  options?: { allowMustChangePassword?: boolean }
) {
  const sessionResult = await getAuth().api.getSession({ headers });
  if (!sessionResult) {
    throw new HttpError(401, "UNAUTHORIZED", "Silakan login terlebih dahulu.");
  }
  const mustChange = Boolean(
    (sessionResult.user as { mustChangePassword?: boolean }).mustChangePassword
  );
  if (mustChange && !options?.allowMustChangePassword) {
    throw new HttpError(
      403,
      "MUST_CHANGE_PASSWORD",
      "Anda wajib mengganti password sementara sebelum melanjutkan."
    );
  }
  return sessionResult;
}

/**
 * Mengambil daftar keanggotaan masjid aktif milik seorang pengguna.
 * @param userId ID pengguna.
 * @param dbOrTx Koneksi database atau transaksi Drizzle aktif.
 */
export async function getUserActiveMemberships(userId: string, dbOrTx: DbOrTx = getDb()) {
  return dbOrTx
    .select({
      memberId: mosqueMembers.id,
      mosqueId: mosques.id,
      mosqueSlug: mosques.slug,
      mosqueName: mosques.name,
      mosqueLogoFileId: mosques.logoFileId,
      role: mosqueMembers.role,
      departmentId: mosqueMembers.departmentId,
    })
    .from(mosqueMembers)
    .innerJoin(mosques, eq(mosqueMembers.mosqueId, mosques.id))
    .where(
      and(
        eq(mosqueMembers.userId, userId),
        eq(mosqueMembers.isActive, true),
        eq(mosques.isActive, true)
      )
    );
}

/**
 * Mengunci baris `users` dengan `FOR UPDATE` di dalam transaksi lalu mengembalikan
 * status verifikasi email dan daftar keanggotaan masjid aktif pengguna tersebut.
 */
export async function lockUserAndGetActiveMemberships(tx: DbOrTx, userId: string) {
  const [lockedUser] = await tx
    .select({
      id: users.id,
      emailVerified: users.emailVerified,
    })
    .from(users)
    .where(eq(users.id, userId))
    .for("update")
    .limit(1);

  const activeMemberships = lockedUser ? await getUserActiveMemberships(userId, tx) : [];
  return {
    user: lockedUser ?? null,
    activeMemberships,
  };
}

/**
 * Memverifikasi sesi, keberadaan masjid, keanggotaan aktif, dan izin opsional sebelum akses diberikan.
 * @param headers Header HTTP dari request masuk.
 * @param target Identitas masjid berdasarkan `mosqueId` atau `slug`.
 * @param permission Izin RBAC opsional yang wajib dimiliki anggota.
 * @throws {HttpError} Jika tidak terautentikasi, masjid tidak ditemukan, bukan anggota aktif, atau izin kurang.
 */
export async function requireMosqueAccess(
  headers: Headers,
  target: { slug?: string; mosqueId?: string },
  permission?: Permission
) {
  const { session, user } = await requireSession(headers);
  const db = getDb();

  let mosqueRow;
  if (target.mosqueId) {
    [mosqueRow] = await db
      .select()
      .from(mosques)
      .where(and(eq(mosques.id, target.mosqueId), eq(mosques.isActive, true)))
      .limit(1);
  } else if (isSelfHost()) {
    [mosqueRow] = await db.select().from(mosques).where(eq(mosques.isActive, true)).limit(1);
  } else if (target.slug) {
    [mosqueRow] = await db
      .select()
      .from(mosques)
      .where(and(eq(mosques.slug, target.slug.toLowerCase()), eq(mosques.isActive, true)))
      .limit(1);
  }

  if (!mosqueRow) {
    throw new HttpError(404, "MOSQUE_NOT_FOUND", "Masjid tidak ditemukan.");
  }

  const [member] = await db
    .select()
    .from(mosqueMembers)
    .where(
      and(
        eq(mosqueMembers.mosqueId, mosqueRow.id),
        eq(mosqueMembers.userId, user.id),
        eq(mosqueMembers.isActive, true)
      )
    )
    .limit(1);

  if (!member) {
    throw new HttpError(403, "FORBIDDEN", "Anda bukan pengurus aktif pada masjid ini.");
  }

  if (permission && !hasPermission(member.role as MosqueRole, permission)) {
    throw new HttpError(
      403,
      "INSUFFICIENT_PERMISSION",
      "Peran Anda tidak memiliki izin untuk tindakan ini."
    );
  }

  return {
    user,
    session,
    mosque: mosqueRow,
    member,
  };
}
