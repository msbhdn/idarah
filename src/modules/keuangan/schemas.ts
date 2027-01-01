import { z } from "zod";
import { isoDateSchema, tenantEntityIdSchema, tenantTargetSchema } from "../kelembagaan/schemas";

export const accountTypeSchema = z.enum(["CASH", "BANK", "EWALLET"]);
export const fundRestrictionSchema = z.enum(["UNRESTRICTED", "RESTRICTED"]);
export const txCategoryTypeSchema = z.enum(["INCOME", "EXPENSE"]);
export const financialTxTypeSchema = z.enum(["INCOME", "EXPENSE", "TRANSFER"]);
export const verificationDecisionSchema = z.enum(["VERIFIED", "NEEDS_CLARIFICATION"]);

const accountBaseFields = {
  name: z.string().trim().min(2, "Nama akun minimal 2 karakter").max(100),
  accountType: accountTypeSchema,
  accountNumber: z.string().trim().max(60),
  accountHolder: z.string().trim().max(120),
};

const openingBalanceSchema = z
  .number()
  .int()
  .min(0, "Saldo awal tidak boleh negatif")
  .max(Number.MAX_SAFE_INTEGER);

function validateOpeningBalanceDetails(
  val: {
    openingBalance: number;
    openingFundId?: string | null;
    openingDate?: string | null;
  },
  ctx: z.RefinementCtx
) {
  if (val.openingBalance <= 0) {
    return;
  }
  if (!val.openingFundId || val.openingFundId.trim().length === 0) {
    ctx.addIssue({
      code: "custom",
      path: ["openingFundId"],
      message: "Pos dana saldo awal wajib dipilih.",
    });
  }
  if (!val.openingDate || !isoDateSchema.safeParse(val.openingDate).success) {
    ctx.addIssue({
      code: "custom",
      path: ["openingDate"],
      message: "Tanggal saldo awal wajib diisi (YYYY-MM-DD).",
    });
  }
}

export const createAccountFormSchema = z
  .object({
    ...accountBaseFields,
    openingBalance: openingBalanceSchema,
    openingFundId: z.string(),
    openingDate: isoDateSchema.or(z.literal("")),
  })
  .superRefine(validateOpeningBalanceDetails);

export const updateAccountFormSchema = z.object({
  ...accountBaseFields,
  isActive: z.boolean(),
});

export const createAccountSchema = tenantTargetSchema
  .extend({
    ...accountBaseFields,
    accountNumber: accountBaseFields.accountNumber.nullable().optional(),
    accountHolder: accountBaseFields.accountHolder.nullable().optional(),
    openingBalance: openingBalanceSchema.default(0),
    openingFundId: z.uuid().nullable().optional().or(z.literal("")),
    openingDate: isoDateSchema.nullable().optional().or(z.literal("")),
  })
  .superRefine(validateOpeningBalanceDetails);

export const updateAccountSchema = tenantEntityIdSchema.extend({
  ...accountBaseFields,
  accountNumber: accountBaseFields.accountNumber.nullable().optional(),
  accountHolder: accountBaseFields.accountHolder.nullable().optional(),
  isActive: z.boolean(),
});

const fundBaseFields = {
  name: z.string().trim().min(2, "Nama pos dana minimal 2 karakter").max(100),
  restrictionType: fundRestrictionSchema,
  description: z.string().trim().max(500),
  isActive: z.boolean(),
};

export const fundFormSchema = z.object(fundBaseFields);

export const createFundSchema = tenantTargetSchema.extend({
  ...fundBaseFields,
  description: fundBaseFields.description.nullable().optional(),
  isActive: fundBaseFields.isActive.default(true),
});

export const updateFundSchema = tenantEntityIdSchema.extend({
  ...fundBaseFields,
  description: fundBaseFields.description.nullable().optional(),
});

const categoryBaseFields = {
  type: txCategoryTypeSchema,
  name: z.string().trim().min(2, "Nama kategori minimal 2 karakter").max(100),
  isActive: z.boolean(),
};

export const categoryFormSchema = z.object(categoryBaseFields);

export const createCategorySchema = tenantTargetSchema.extend({
  ...categoryBaseFields,
  isActive: categoryBaseFields.isActive.default(true),
});

export const updateCategorySchema = tenantEntityIdSchema.extend({
  type: txCategoryTypeSchema.optional(),
  name: categoryBaseFields.name,
  isActive: categoryBaseFields.isActive,
});

const txAmountSchema = z
  .number()
  .int()
  .min(1, "Nominal transaksi minimal Rp 1")
  .max(Number.MAX_SAFE_INTEGER);

const txDescriptionSchema = z.string().trim().min(2, "Keterangan minimal 2 karakter").max(500);
const txCounterpartySchema = z.string().trim().max(160);
const txRestrictionReasonSchema = z.string().trim().max(500);

const hasNonEmpty = (value: string | null | undefined): boolean =>
  Boolean(value && value.trim().length > 0);

export const transactionFormSchema = z
  .object({
    type: financialTxTypeSchema,
    txDate: isoDateSchema,
    accountId: z.string().min(1, "Akun wajib dipilih"),
    destinationAccountId: z.string(),
    fundId: z.string().min(1, "Pos dana wajib dipilih"),
    destinationFundId: z.string(),
    categoryId: z.string(),
    amount: txAmountSchema,
    description: txDescriptionSchema,
    workProgramId: z.string(),
    counterpartyName: txCounterpartySchema,
    restrictionTransferReason: txRestrictionReasonSchema,
  })
  .superRefine((val, ctx) => {
    if (val.type === "TRANSFER") {
      if (!hasNonEmpty(val.destinationAccountId)) {
        ctx.addIssue({
          code: "custom",
          path: ["destinationAccountId"],
          message: "Akun tujuan wajib dipilih.",
        });
      }
      if (!hasNonEmpty(val.destinationFundId)) {
        ctx.addIssue({
          code: "custom",
          path: ["destinationFundId"],
          message: "Pos dana tujuan wajib dipilih.",
        });
      }
      if (
        hasNonEmpty(val.destinationAccountId) &&
        hasNonEmpty(val.destinationFundId) &&
        val.accountId === val.destinationAccountId &&
        val.fundId === val.destinationFundId
      ) {
        ctx.addIssue({
          code: "custom",
          path: ["destinationAccountId"],
          message: "Akun tujuan dan pos dana tujuan tidak boleh sama persis dengan sumber.",
        });
      }
    } else if (!hasNonEmpty(val.categoryId)) {
      ctx.addIssue({
        code: "custom",
        path: ["categoryId"],
        message: "Kategori wajib dipilih.",
      });
    }
  });

/** Creates a transaction form schema that validates the ISAK 35 reason for restricted-to-unrestricted transfers. */
export function createTransactionFormSchema(
  fundRestrictionById: ReadonlyMap<string, "UNRESTRICTED" | "RESTRICTED">
) {
  return transactionFormSchema.superRefine((val, ctx) => {
    if (
      val.type === "TRANSFER" &&
      fundRestrictionById.get(val.fundId) === "RESTRICTED" &&
      fundRestrictionById.get(val.destinationFundId) === "UNRESTRICTED" &&
      val.restrictionTransferReason.trim().length < 5
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["restrictionTransferReason"],
        message:
          "Pemindahan dari Dana Terikat ke Dana Tidak Terikat wajib menyertakan alasan minimal 5 karakter.",
      });
    }
  });
}

const transactionServerFields = {
  type: financialTxTypeSchema,
  txDate: isoDateSchema,
  accountId: z.uuid(),
  destinationAccountId: z.uuid().nullable().optional().or(z.literal("")),
  fundId: z.uuid(),
  destinationFundId: z.uuid().nullable().optional().or(z.literal("")),
  categoryId: z.uuid().nullable().optional().or(z.literal("")),
  amount: txAmountSchema,
  description: txDescriptionSchema,
  workProgramId: z.uuid().nullable().optional().or(z.literal("")),
  counterpartyName: txCounterpartySchema.nullable().optional(),
  restrictionTransferReason: txRestrictionReasonSchema.nullable().optional(),
  attachmentFileId: z.uuid().nullable().optional(),
};

function validateTransactionServerFields(
  val: {
    type: "INCOME" | "EXPENSE" | "TRANSFER";
    accountId: string;
    destinationAccountId?: string | null;
    fundId: string;
    destinationFundId?: string | null;
    categoryId?: string | null;
    workProgramId?: string | null;
  },
  ctx: z.RefinementCtx
) {
  if (val.type === "TRANSFER") {
    if (!hasNonEmpty(val.destinationAccountId)) {
      ctx.addIssue({
        code: "custom",
        path: ["destinationAccountId"],
        message: "Akun tujuan wajib dipilih.",
      });
    }
    if (!hasNonEmpty(val.destinationFundId)) {
      ctx.addIssue({
        code: "custom",
        path: ["destinationFundId"],
        message: "Pos dana tujuan wajib dipilih.",
      });
    }
    if (
      hasNonEmpty(val.destinationAccountId) &&
      hasNonEmpty(val.destinationFundId) &&
      val.accountId === val.destinationAccountId &&
      val.fundId === val.destinationFundId
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["destinationAccountId"],
        message: "Akun tujuan dan pos dana tujuan tidak boleh sama persis dengan sumber.",
      });
    }
    if (hasNonEmpty(val.categoryId)) {
      ctx.addIssue({
        code: "custom",
        path: ["categoryId"],
        message: "Transaksi transfer tidak boleh memiliki kategori.",
      });
    }
    if (hasNonEmpty(val.workProgramId)) {
      ctx.addIssue({
        code: "custom",
        path: ["workProgramId"],
        message: "Transaksi transfer tidak boleh ditautkan ke program kerja.",
      });
    }
  } else {
    if (!hasNonEmpty(val.categoryId)) {
      ctx.addIssue({
        code: "custom",
        path: ["categoryId"],
        message: "Kategori wajib dipilih.",
      });
    }
    if (hasNonEmpty(val.destinationAccountId)) {
      ctx.addIssue({
        code: "custom",
        path: ["destinationAccountId"],
        message: "Akun tujuan hanya berlaku untuk transfer.",
      });
    }
    if (hasNonEmpty(val.destinationFundId)) {
      ctx.addIssue({
        code: "custom",
        path: ["destinationFundId"],
        message: "Pos dana tujuan hanya berlaku untuk transfer.",
      });
    }
  }
}

export const createTransactionSchema = tenantTargetSchema
  .extend(transactionServerFields)
  .superRefine(validateTransactionServerFields);

export const updateTransactionSchema = tenantEntityIdSchema
  .extend(transactionServerFields)
  .superRefine(validateTransactionServerFields);

export const voidTransactionFormSchema = z.object({
  reason: z.string().trim().min(3, "Alasan pembatalan minimal 3 karakter").max(500),
});

export const voidTransactionSchema = tenantEntityIdSchema.extend({
  reason: voidTransactionFormSchema.shape.reason,
});

function validateVerificationNote(
  val: { verificationStatus: "VERIFIED" | "NEEDS_CLARIFICATION"; note?: string | null },
  ctx: z.RefinementCtx
) {
  if (val.verificationStatus === "NEEDS_CLARIFICATION" && (val.note?.trim().length ?? 0) < 3) {
    ctx.addIssue({
      code: "custom",
      path: ["note"],
      message: "Catatan klarifikasi wajib diisi minimal 3 karakter.",
    });
  }
}

export const verifyTransactionFormSchema = z
  .object({
    verificationStatus: verificationDecisionSchema,
    note: z.string().trim().max(500),
  })
  .superRefine(validateVerificationNote);

export const verifyTransactionSchema = tenantEntityIdSchema
  .extend({
    verificationStatus: verificationDecisionSchema,
    note: z.string().trim().max(500).nullable().optional(),
  })
  .superRefine(validateVerificationNote);

export const periodYearMonthSchema = z.object({
  year: z.number().int().min(2000).max(2100),
  month: z.number().int().min(1).max(12),
});

export const closePeriodSchema = tenantTargetSchema.extend(periodYearMonthSchema.shape);

export const unlockPeriodFormSchema = z.object({
  reason: z.string().trim().min(5, "Alasan buka kunci minimal 5 karakter").max(500),
});

export const unlockPeriodSchema = closePeriodSchema.extend({
  reason: unlockPeriodFormSchema.shape.reason,
});

export const txPageSizeSchema = z.union([z.literal(10), z.literal(20), z.literal(50)]);

export const transaksiSearchSchema = z.object({
  page: z.coerce.number().int().min(1).optional().catch(undefined),
  pageSize: z.coerce
    .number()
    .int()
    .refine((v): v is 10 | 20 | 50 => v === 10 || v === 20 || v === 50)
    .optional()
    .catch(undefined),
  q: z.string().trim().max(120).optional().catch(undefined),
  type: financialTxTypeSchema.optional().catch(undefined),
  fundId: z.uuid().optional().catch(undefined),
  accountId: z.uuid().optional().catch(undefined),
  verificationStatus: z
    .enum(["UNVERIFIED", "VERIFIED", "NEEDS_CLARIFICATION"])
    .optional()
    .catch(undefined),
  status: z.enum(["POSTED", "VOIDED"]).optional().catch(undefined),
});

export type TransaksiSearchParams = z.infer<typeof transaksiSearchSchema>;
