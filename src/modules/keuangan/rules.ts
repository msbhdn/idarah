import type { WorkProgramStatus } from "@/db/schema/kelembagaan";
import type {
  FinancialAccountType,
  FinancialTxStatus,
  FinancialTxType,
  FundRestrictionType,
  PeriodLockStatus,
  VerificationStatus,
} from "@/db/schema/keuangan";

export const ACCOUNT_TYPE_LABELS: Record<FinancialAccountType, string> = {
  CASH: "Kas Tunai",
  BANK: "Rekening Bank",
  EWALLET: "E-Wallet / QRIS",
};

export const FUND_RESTRICTION_LABELS: Record<FundRestrictionType, string> = {
  UNRESTRICTED: "Dana Tidak Terikat",
  RESTRICTED: "Dana Terikat",
};

export const TX_TYPE_LABELS: Record<FinancialTxType, string> = {
  INCOME: "Penerimaan",
  EXPENSE: "Pengeluaran",
  TRANSFER: "Transfer / Mutasi",
};

export const TX_STATUS_LABELS: Record<FinancialTxStatus, string> = {
  POSTED: "Tercatat",
  VOIDED: "Dibatalkan (Void)",
};

export const VERIFICATION_STATUS_LABELS: Record<VerificationStatus, string> = {
  UNVERIFIED: "Belum Diverifikasi",
  VERIFIED: "Terverifikasi",
  NEEDS_CLARIFICATION: "Perlu Klarifikasi",
};

export const PERIOD_LOCK_STATUS_LABELS: Record<PeriodLockStatus, string> = {
  LOCKED: "Terkunci",
  UNLOCKED: "Dibuka Kembali",
};

export const MONTH_LABELS: Record<number, string> = {
  1: "Januari",
  2: "Februari",
  3: "Maret",
  4: "April",
  5: "Mei",
  6: "Juni",
  7: "Juli",
  8: "Agustus",
  9: "September",
  10: "Oktober",
  11: "November",
  12: "Desember",
};

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const jakartaYearMonthFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
});

/** Formats a sequential transaction number as `TX-YYYY-NNNN`. */
export function formatTxNumber(year: number, seq: number): string {
  return `TX-${year}-${String(seq).padStart(4, "0")}`;
}

/** Extracts numeric `{ year, month }` from a `YYYY-MM-DD` date string. */
export function extractYearMonth(isoDate: string): { year: number; month: number } {
  if (!ISO_DATE_RE.test(isoDate)) {
    throw new Error("Format tanggal harus YYYY-MM-DD.");
  }
  const year = Number(isoDate.slice(0, 4));
  const month = Number(isoDate.slice(5, 7));
  if (month < 1 || month > 12) {
    throw new Error("Bulan pada tanggal tidak valid.");
  }
  return { year, month };
}

/** Returns the current `{ year, month }` in `Asia/Jakarta`. */
export function getCurrentJakartaYearMonth(now: Date = new Date()): {
  year: number;
  month: number;
} {
  const parts = jakartaYearMonthFormatter.formatToParts(now);
  const year = Number(parts.find((p) => p.type === "year")?.value);
  const month = Number(parts.find((p) => p.type === "month")?.value);
  return { year, month };
}

/** Returns true if `(year, month)` is strictly after the current `Asia/Jakarta` month. */
export function isFutureMonth(year: number, month: number, now: Date = new Date()): boolean {
  const current = getCurrentJakartaYearMonth(now);
  return year > current.year || (year === current.year && month > current.month);
}

/** Returns true when a transaction is `POSTED` and not yet verified. */
export function canEditTransaction(tx: {
  status: FinancialTxStatus;
  verificationStatus: VerificationStatus;
}): boolean {
  return (
    tx.status === "POSTED" &&
    (tx.verificationStatus === "UNVERIFIED" || tx.verificationStatus === "NEEDS_CLARIFICATION")
  );
}

/** Returns true when a work program status allows linking to financial transactions. */
export function isLinkableWorkProgramStatus(status: WorkProgramStatus): boolean {
  return status === "APPROVED" || status === "IN_PROGRESS" || status === "COMPLETED";
}

/** Validates transfer source/destination rules and restricted-to-unrestricted reason requirement. */
export function validateTransferRule(input: {
  accountId: string;
  destinationAccountId: string;
  fundId: string;
  destinationFundId: string;
  sourceFundRestriction: FundRestrictionType;
  destinationFundRestriction: FundRestrictionType;
  transferReason?: string | null;
}): { ok: true; isRestrictedToUnrestricted: boolean } | { ok: false; message: string } {
  if (input.accountId === input.destinationAccountId && input.fundId === input.destinationFundId) {
    return {
      ok: false,
      message: "Akun tujuan dan pos dana tujuan tidak boleh sama persis dengan sumber.",
    };
  }

  const isRestrictedToUnrestricted =
    input.sourceFundRestriction === "RESTRICTED" &&
    input.destinationFundRestriction === "UNRESTRICTED";

  if (
    isRestrictedToUnrestricted &&
    (!input.transferReason || input.transferReason.trim().length < 5)
  ) {
    return {
      ok: false,
      message:
        "Pemindahan dari Dana Terikat ke Dana Tidak Terikat wajib menyertakan alasan minimal 5 karakter.",
    };
  }

  return { ok: true, isRestrictedToUnrestricted };
}

/** Minimal transaction projection required for pure balance computation. */
export interface BalanceTxInput {
  type: FinancialTxType;
  status: FinancialTxStatus;
  accountId: string;
  destinationAccountId: string | null;
  fundId: string;
  destinationFundId: string | null;
  amount: number;
}

function computeBalances(
  entities: ReadonlyArray<{ id: string }>,
  transactions: ReadonlyArray<BalanceTxInput>,
  getSourceId: (tx: BalanceTxInput) => string,
  getDestinationId: (tx: BalanceTxInput) => string | null
): Map<string, number> {
  const balances = new Map<string, number>();
  for (const entity of entities) {
    balances.set(entity.id, 0);
  }

  for (const tx of transactions) {
    if (tx.status !== "POSTED") {
      continue;
    }
    const sourceId = getSourceId(tx);
    if (tx.type === "INCOME") {
      balances.set(sourceId, (balances.get(sourceId) ?? 0) + tx.amount);
    } else if (tx.type === "EXPENSE") {
      balances.set(sourceId, (balances.get(sourceId) ?? 0) - tx.amount);
    } else {
      const destinationId = getDestinationId(tx) ?? sourceId;
      balances.set(sourceId, (balances.get(sourceId) ?? 0) - tx.amount);
      balances.set(destinationId, (balances.get(destinationId) ?? 0) + tx.amount);
    }
  }

  return balances;
}

/** Computes net posted balance per financial account. */
export function computeAccountBalances(
  accounts: ReadonlyArray<{ id: string }>,
  transactions: ReadonlyArray<BalanceTxInput>
): Map<string, number> {
  return computeBalances(
    accounts,
    transactions,
    (tx) => tx.accountId,
    (tx) => tx.destinationAccountId
  );
}

/** Computes net posted balance per fund. */
export function computeFundBalances(
  funds: ReadonlyArray<{ id: string }>,
  transactions: ReadonlyArray<BalanceTxInput>
): Map<string, number> {
  return computeBalances(
    funds,
    transactions,
    (tx) => tx.fundId,
    (tx) => tx.destinationFundId
  );
}

export const TX_PAGE_SIZES = [10, 20, 50] as const;
export type TxPageSize = (typeof TX_PAGE_SIZES)[number];
export const DEFAULT_TX_PAGE_SIZE: TxPageSize = 20;

/** Computes clamped pagination metadata and 1-based item range for a list query. */
export function computePaginationMeta(totalCount: number, requestedPage: number, pageSize: number) {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const page = Math.min(Math.max(1, Math.trunc(requestedPage)), totalPages);
  const startItem = totalCount === 0 ? 0 : (page - 1) * pageSize + 1;
  const endItem = totalCount === 0 ? 0 : Math.min(page * pageSize, totalCount);
  return { page, pageSize, totalCount, totalPages, startItem, endItem };
}

/** Builds page buttons with ellipses, filling single-page gaps instead of collapsing them. */
export function buildPaginationItems(
  currentPage: number,
  totalPages: number
): Array<number | "ellipsis"> {
  if (totalPages <= 7) {
    return Array.from({ length: Math.max(0, totalPages) }, (_, i) => i + 1);
  }
  const safePage = Math.min(Math.max(1, Math.trunc(currentPage)), totalPages);
  const included = new Set<number>([1, totalPages]);
  for (let p = Math.max(2, safePage - 1); p <= Math.min(totalPages - 1, safePage + 1); p++) {
    included.add(p);
  }
  const ordered = [...included].sort((a, b) => a - b);
  const items: Array<number | "ellipsis"> = [];
  for (let i = 0; i < ordered.length; i++) {
    const page = ordered[i]!;
    const prev = ordered[i - 1];
    if (prev !== undefined) {
      const gap = page - prev;
      if (gap === 2) {
        items.push(prev + 1);
      } else if (gap > 2) {
        items.push("ellipsis");
      }
    }
    items.push(page);
  }
  return items;
}
