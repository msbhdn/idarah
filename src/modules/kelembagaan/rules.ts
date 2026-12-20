import type { MosqueRole } from "@/db/schema/core";
import type {
  BoardPeriodStatus,
  LegalDocumentCategory,
  WorkProgramStatus,
} from "@/db/schema/kelembagaan";

export const LEGAL_EXPIRY_WARNING_DAYS = 60;

export type LegalExpiryStatus = "VALID" | "EXPIRING_SOON" | "EXPIRED";

export const BOARD_PERIOD_STATUS_LABELS: Record<BoardPeriodStatus, string> = {
  DRAFT: "Draf",
  ACTIVE: "Aktif",
  ARCHIVED: "Arsip",
};

export const LEGAL_CATEGORY_LABELS: Record<LegalDocumentCategory, string> = {
  SK_DKM: "SK DKM",
  AKTA_WAKAF: "Akta Wakaf",
  SERTIFIKAT_TANAH: "Sertifikat Tanah",
  IMB_PBG: "IMB / PBG",
  NPWP: "NPWP",
  AD_ART: "AD / ART",
  REKENING_RESMI: "Rekening Resmi",
  LAINNYA: "Lainnya",
};

export const LEGAL_EXPIRY_STATUS_LABELS: Record<LegalExpiryStatus, string> = {
  VALID: "Berlaku",
  EXPIRING_SOON: "Segera Berakhir",
  EXPIRED: "Kedaluwarsa",
};

export const WORK_PROGRAM_STATUS_LABELS: Record<WorkProgramStatus, string> = {
  DRAFT: "Draf",
  SUBMITTED: "Diajukan",
  APPROVED: "Disetujui",
  IN_PROGRESS: "Berjalan",
  COMPLETED: "Selesai",
  CANCELLED: "Dibatalkan",
};

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function parseIsoDateUtcMs(dateStr: string): number {
  const parts = dateStr.split("-").map(Number);
  const year = parts[0] ?? 0;
  const month = parts[1] ?? 1;
  const day = parts[2] ?? 1;
  return Date.UTC(year, month - 1, day);
}

export function computeLegalExpiryStatus(
  expiresAt: string | null,
  today: Date = new Date()
): { status: LegalExpiryStatus; daysRemaining: number | null } {
  if (!expiresAt) {
    return { status: "VALID", daysRemaining: null };
  }
  const todayUtcMs = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate());
  const expiryUtcMs = parseIsoDateUtcMs(expiresAt);
  const daysRemaining = Math.floor((expiryUtcMs - todayUtcMs) / MS_PER_DAY);

  if (daysRemaining < 0) {
    return { status: "EXPIRED", daysRemaining };
  }
  if (daysRemaining <= LEGAL_EXPIRY_WARNING_DAYS) {
    return { status: "EXPIRING_SOON", daysRemaining };
  }
  return { status: "VALID", daysRemaining };
}

export function canTransitionBoardPeriod(
  from: BoardPeriodStatus,
  to: BoardPeriodStatus
): { ok: true } | { ok: false; message: string } {
  if (from === "DRAFT" && to === "ACTIVE") return { ok: true };
  if (from === "ACTIVE" && to === "ARCHIVED") return { ok: true };
  return {
    ok: false,
    message: `Transisi status periode dari ${BOARD_PERIOD_STATUS_LABELS[from]} ke ${BOARD_PERIOD_STATUS_LABELS[to]} tidak diizinkan.`,
  };
}

export function validateWorkProgramTransition(input: {
  from: WorkProgramStatus;
  to: WorkProgramStatus;
  role: MosqueRole;
  note?: string | null;
}): { ok: true } | { ok: false; message: string } {
  const { from, to, role } = input;
  const trimmedNote = input.note?.trim() ?? "";

  if (from === "COMPLETED" || from === "CANCELLED") {
    return {
      ok: false,
      message: `Program kerja berstatus ${WORK_PROGRAM_STATUS_LABELS[from]} tidak dapat diubah lagi.`,
    };
  }

  if (to === "CANCELLED") {
    if (role !== "ADMIN_KETUA") {
      return { ok: false, message: "Hanya Admin/Ketua yang dapat membatalkan program kerja." };
    }
    if (!trimmedNote) {
      return { ok: false, message: "Alasan pembatalan wajib diisi." };
    }
    return { ok: true };
  }

  if (from === "DRAFT" && to === "SUBMITTED") {
    if (role !== "KOORDINATOR_BIDANG" && role !== "ADMIN_KETUA") {
      return { ok: false, message: "Peran Anda tidak diizinkan mengajukan program kerja." };
    }
    return { ok: true };
  }

  if (from === "SUBMITTED" && to === "APPROVED") {
    if (role !== "ADMIN_KETUA") {
      return { ok: false, message: "Hanya Admin/Ketua yang dapat menyetujui program kerja." };
    }
    return { ok: true };
  }

  if (from === "SUBMITTED" && to === "DRAFT") {
    if (role !== "ADMIN_KETUA") {
      return { ok: false, message: "Hanya Admin/Ketua yang dapat mengembalikan revisi." };
    }
    if (!trimmedNote) {
      return { ok: false, message: "Catatan revisi wajib diisi." };
    }
    return { ok: true };
  }

  if (from === "APPROVED" && to === "IN_PROGRESS") {
    if (role !== "KOORDINATOR_BIDANG" && role !== "ADMIN_KETUA") {
      return { ok: false, message: "Peran Anda tidak diizinkan memulai program kerja." };
    }
    return { ok: true };
  }

  if (from === "IN_PROGRESS" && to === "COMPLETED") {
    if (role !== "KOORDINATOR_BIDANG" && role !== "ADMIN_KETUA") {
      return { ok: false, message: "Peran Anda tidak diizinkan menyelesaikan program kerja." };
    }
    return { ok: true };
  }

  return {
    ok: false,
    message: `Transisi status dari ${WORK_PROGRAM_STATUS_LABELS[from]} ke ${WORK_PROGRAM_STATUS_LABELS[to]} tidak valid.`,
  };
}

export function canEditWorkProgramDetails(status: WorkProgramStatus): boolean {
  return status === "DRAFT";
}

export function canUpdateWorkProgramProgress(status: WorkProgramStatus): boolean {
  return status === "APPROVED" || status === "IN_PROGRESS";
}

export function calculateBudgetItemTotal(quantity: number, unitPrice: number): number {
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new Error("Jumlah item harus bilangan bulat minimal 1.");
  }
  if (!Number.isInteger(unitPrice) || unitPrice < 0) {
    throw new Error("Harga satuan harus bilangan bulat minimal 0.");
  }
  const total = quantity * unitPrice;
  if (!Number.isSafeInteger(total)) {
    throw new Error("Total harga melebihi batas maksimum angka aman.");
  }
  return total;
}

const rupiahFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export function formatRupiah(amount: number): string {
  return rupiahFormatter.format(amount);
}
