import type { DbOrTx } from "./index";
import { congregantTags, funds, transactionCategories } from "./schema/index";

export const DEFAULT_FUNDS = [
  {
    name: "Kas Operasional Masjid",
    restrictionType: "UNRESTRICTED" as const,
    description: "Dana tidak terikat untuk operasional rutin masjid.",
  },
  {
    name: "Infak Jumat",
    restrictionType: "UNRESTRICTED" as const,
    description: "Penerimaan infak Jumat untuk kemakmuran masjid.",
  },
  {
    name: "Zakat",
    restrictionType: "RESTRICTED" as const,
    description: "Dana amanah zakat fitrah dan zakat mal khusus mustahik.",
  },
  {
    name: "Wakaf",
    restrictionType: "RESTRICTED" as const,
    description: "Dana amanah wakaf sesuai peruntukan ikrar wakaf.",
  },
  {
    name: "Dana Pembangunan",
    restrictionType: "RESTRICTED" as const,
    description: "Dana khusus pembangunan, renovasi, dan sarana masjid.",
  },
  {
    name: "Santunan Yatim & Dhuafa",
    restrictionType: "RESTRICTED" as const,
    description: "Dana amanah sosial untuk santunan yatim dan dhuafa.",
  },
  {
    name: "Tabungan Qurban",
    restrictionType: "RESTRICTED" as const,
    description: "Dana titipan dan tabungan ibadah qurban jamaah.",
  },
];

export const OPENING_BALANCE_CATEGORY_NAME = "Saldo Awal";

export const DEFAULT_TRANSACTION_CATEGORIES = [
  { type: "INCOME" as const, name: "Infak Jumat" },
  { type: "INCOME" as const, name: "Infak Harian / Kotak Amal" },
  { type: "INCOME" as const, name: "Donasi / Transfer" },
  { type: "INCOME" as const, name: "Zakat Fitrah / Mal" },
  { type: "INCOME" as const, name: "Wakaf" },
  { type: "INCOME" as const, name: OPENING_BALANCE_CATEGORY_NAME },
  { type: "EXPENSE" as const, name: "Operasional Listrik / Air / Internet" },
  { type: "EXPENSE" as const, name: "Honor Imam / Khatib / Marbot" },
  { type: "EXPENSE" as const, name: "Kebersihan & Perawatan" },
  { type: "EXPENSE" as const, name: "Kegiatan Dakwah" },
  { type: "EXPENSE" as const, name: "Penyaluran Zakat / Santunan" },
  { type: "EXPENSE" as const, name: "Pembangunan / Renovasi" },
];

export const DEFAULT_CONGREGANT_TAGS = [
  { name: "Mustahik", color: "#dc2626" },
  { name: "Muzakki", color: "#059669" },
  { name: "Donatur Tetap", color: "#0284c7" },
  { name: "Yatim", color: "#7c3aed" },
  { name: "Dhuafa", color: "#d97706" },
  { name: "Remaja Masjid", color: "#0f766e" },
  { name: "Marbot", color: "#475569" },
];

export async function seedNewMosqueDefaults(tx: DbOrTx, mosqueId: string): Promise<void> {
  await tx
    .insert(funds)
    .values(DEFAULT_FUNDS.map((f) => ({ ...f, mosqueId })))
    .onConflictDoNothing();

  await tx
    .insert(transactionCategories)
    .values(
      DEFAULT_TRANSACTION_CATEGORIES.map((c) => ({
        ...c,
        mosqueId,
        isDefault: true,
      }))
    )
    .onConflictDoNothing();

  await tx
    .insert(congregantTags)
    .values(DEFAULT_CONGREGANT_TAGS.map((t) => ({ ...t, mosqueId })))
    .onConflictDoNothing();
}
