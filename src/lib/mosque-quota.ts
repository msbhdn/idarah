import type { MosqueRole } from "@/db/schema/core";

/** Batas maksimal keanggotaan masjid aktif per akun pengguna pada mode SaaS. */
export const MAX_ACTIVE_MOSQUES_PER_USER = 3;

/**
 * Mengecek apakah akun pengguna memenuhi syarat peran untuk menambah masjid baru:
 * belum tergabung di masjid mana pun (`0` keanggotaan aktif) atau memiliki peran `ADMIN_KETUA`.
 */
export function canUserCreateAdditionalMosque(
  memberships: ReadonlyArray<{ role: MosqueRole }>
): boolean {
  return memberships.length === 0 || memberships.some((m) => m.role === "ADMIN_KETUA");
}
