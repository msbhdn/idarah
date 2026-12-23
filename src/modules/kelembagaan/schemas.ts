import { z } from "zod";

export const isoDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Format tanggal harus YYYY-MM-DD");

export const optionalIsoDateSchema = isoDateSchema.nullable().optional().or(z.literal(""));

export const optionalTextSchema = (max: number) => z.string().trim().max(max).nullable().optional();

export const legalCategorySchema = z.enum([
  "SK_DKM",
  "AKTA_WAKAF",
  "SERTIFIKAT_TANAH",
  "IMB_PBG",
  "NPWP",
  "AD_ART",
  "REKENING_RESMI",
  "LAINNYA",
]);

export const workProgramStatusSchema = z.enum([
  "DRAFT",
  "SUBMITTED",
  "APPROVED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
]);

export const tenantTargetSchema = z.object({
  slug: z.string().optional(),
});

export const tenantEntityIdSchema = tenantTargetSchema.extend({
  id: z.uuid(),
});

const hasValidDateRange = (v: { startDate?: string | null; endDate?: string | null }) =>
  !v.startDate || !v.endDate || v.endDate >= v.startDate;

const boardPeriodBaseFields = {
  name: z.string().trim().min(3, "Nama periode minimal 3 karakter").max(120),
  startDate: isoDateSchema,
  endDate: isoDateSchema,
};

export const boardPeriodFormSchema = z
  .object({
    ...boardPeriodBaseFields,
    decreeDocumentId: z.string(),
  })
  .refine(hasValidDateRange, {
    path: ["endDate"],
    message: "Tanggal selesai tidak boleh sebelum tanggal mulai.",
  });

export const createBoardPeriodSchema = tenantTargetSchema.extend({
  ...boardPeriodBaseFields,
  decreeDocumentId: z.uuid().nullable().optional(),
});

export const updateBoardPeriodSchema = createBoardPeriodSchema.extend({
  id: z.uuid(),
});

export const transitionBoardPeriodSchema = tenantEntityIdSchema.extend({
  toStatus: z.enum(["ACTIVE", "ARCHIVED"]),
});

const departmentBaseFields = {
  name: z.string().trim().min(2, "Nama bidang minimal 2 karakter").max(100),
  code: z.string().trim().max(20),
  description: z.string().trim().max(500),
  tupoksi: z.string().trim().max(5000),
  sortOrder: z.number().int().min(0).max(9999),
};

export const departmentFormSchema = z.object({
  ...departmentBaseFields,
  isActive: z.boolean(),
});

export const createDepartmentSchema = tenantTargetSchema.extend({
  name: departmentBaseFields.name,
  code: departmentBaseFields.code.nullable().optional(),
  description: departmentBaseFields.description.nullable().optional(),
  tupoksi: departmentBaseFields.tupoksi.nullable().optional(),
  sortOrder: departmentBaseFields.sortOrder.default(0),
});

export const updateDepartmentSchema = createDepartmentSchema.extend({
  id: z.uuid(),
  isActive: z.boolean(),
});

const positionBaseFields = {
  positionTitle: z.string().trim().min(2, "Judul jabatan minimal 2 karakter").max(120),
  fullName: z.string().trim().min(2, "Nama pengurus minimal 2 karakter").max(120),
  phone: z.string().trim().max(40),
  isPublic: z.boolean(),
  sortOrder: z.number().int().min(0).max(9999),
};

export const committeePositionFormSchema = z.object({
  ...positionBaseFields,
  departmentId: z.string(),
  userId: z.string(),
});

export const createPositionSchema = tenantTargetSchema.extend({
  boardPeriodId: z.uuid(),
  departmentId: z.uuid().nullable().optional(),
  userId: z.uuid().nullable().optional(),
  fullName: positionBaseFields.fullName,
  positionTitle: positionBaseFields.positionTitle,
  phone: positionBaseFields.phone.nullable().optional(),
  isPublic: positionBaseFields.isPublic.default(true),
  sortOrder: positionBaseFields.sortOrder.default(0),
});

export const updatePositionSchema = createPositionSchema.extend({
  id: z.uuid(),
});

const legalDocumentBaseFields = {
  category: legalCategorySchema,
  title: z.string().trim().min(2, "Judul dokumen minimal 2 karakter").max(200),
  documentNumber: z.string().trim().max(120),
  issuer: z.string().trim().max(160),
  issuedAt: optionalIsoDateSchema,
  expiresAt: optionalIsoDateSchema,
  notes: z.string().trim().max(2000),
};

export const legalDocumentFormSchema = z
  .object(legalDocumentBaseFields)
  .refine((v) => !v.issuedAt || !v.expiresAt || v.expiresAt >= v.issuedAt, {
    path: ["expiresAt"],
    message: "Tanggal kedaluwarsa tidak boleh sebelum tanggal terbit.",
  });

export const createLegalDocumentSchema = tenantTargetSchema.extend({
  ...legalDocumentBaseFields,
  documentNumber: legalDocumentBaseFields.documentNumber.nullable().optional(),
  issuer: legalDocumentBaseFields.issuer.nullable().optional(),
  fileId: z.uuid().nullable().optional(),
  notes: legalDocumentBaseFields.notes.nullable().optional(),
});

export const updateLegalDocumentSchema = createLegalDocumentSchema.extend({
  id: z.uuid(),
});

const workProgramBaseFields = {
  title: z.string().trim().min(3, "Judul program kerja minimal 3 karakter").max(160),
  description: z.string().trim().max(3000),
  targetOutput: z.string().trim().max(1000),
  startDate: optionalIsoDateSchema,
  endDate: optionalIsoDateSchema,
  budgetAmount: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
  isPublic: z.boolean(),
};

export const workProgramFormSchema = z
  .object({
    boardPeriodId: z.string().min(1, "Periode wajib dipilih"),
    departmentId: z.string().min(1, "Bidang wajib dipilih"),
    ...workProgramBaseFields,
  })
  .refine(hasValidDateRange, {
    path: ["endDate"],
    message: "Tanggal selesai tidak boleh sebelum tanggal mulai.",
  });

export const workProgramProgressFormSchema = z.object({
  progressPct: z.number().int().min(0, "Minimal 0%").max(100, "Maksimal 100%"),
  isPublic: workProgramBaseFields.isPublic,
});

export const workProgramNoteFormSchema = z.object({
  note: z.string().trim().min(1, "Catatan wajib diisi").max(1000),
});

export const createWorkProgramSchema = tenantTargetSchema.extend({
  boardPeriodId: z.uuid(),
  departmentId: z.uuid(),
  title: workProgramBaseFields.title,
  description: workProgramBaseFields.description.nullable().optional(),
  targetOutput: workProgramBaseFields.targetOutput.nullable().optional(),
  startDate: workProgramBaseFields.startDate,
  endDate: workProgramBaseFields.endDate,
  budgetAmount: workProgramBaseFields.budgetAmount.default(0),
  isPublic: workProgramBaseFields.isPublic.default(true),
});

export const updateWorkProgramSchema = tenantEntityIdSchema.extend({
  departmentId: z.uuid().optional(),
  title: workProgramBaseFields.title.optional(),
  description: workProgramBaseFields.description.nullable().optional(),
  targetOutput: workProgramBaseFields.targetOutput.nullable().optional(),
  startDate: workProgramBaseFields.startDate,
  endDate: workProgramBaseFields.endDate,
  budgetAmount: workProgramBaseFields.budgetAmount.optional(),
  progressPct: workProgramProgressFormSchema.shape.progressPct.optional(),
  isPublic: workProgramBaseFields.isPublic.optional(),
});

export const transitionWorkProgramSchema = tenantEntityIdSchema.extend({
  toStatus: workProgramStatusSchema,
  note: optionalTextSchema(1000),
});

const budgetItemBaseFields = {
  label: z.string().trim().min(2, "Nama item RAB minimal 2 karakter").max(160),
  quantity: z.number().int().min(1, "Jumlah minimal 1").max(1_000_000),
  unit: z.string().trim().min(1, "Satuan wajib diisi").max(40),
  unitPrice: z
    .number()
    .int()
    .min(0, "Harga satuan tidak boleh negatif")
    .max(Number.MAX_SAFE_INTEGER),
  notes: z.string().trim().max(500),
};

export const budgetItemFormSchema = z.object(budgetItemBaseFields);

export const upsertBudgetItemSchema = tenantTargetSchema.extend({
  id: z.uuid().optional(),
  workProgramId: z.uuid(),
  ...budgetItemBaseFields,
  notes: budgetItemBaseFields.notes.nullable().optional(),
});

export const deleteBudgetItemSchema = tenantTargetSchema.extend({
  workProgramId: z.uuid(),
  itemId: z.uuid(),
});
