import { z } from "zod";

export const roleSchema = z.enum([
  "ADMIN_KETUA",
  "SEKRETARIS",
  "BENDAHARA",
  "KOORDINATOR_BIDANG",
  "PENGAWAS",
]);

export const tenantTargetSchema = z.object({
  slug: z.string().optional(),
});

const memberNameSchema = z.string().trim().min(2, "Nama minimal 2 karakter").max(100);
const memberEmailSchema = z.email("Email tidak valid");
const memberPasswordSchema = z.string().min(8, "Password minimal 8 karakter").max(128);
const expiresInDaysSchema = z.number().int().min(1).max(30);

export const createInvitationFormSchema = z.object({
  role: roleSchema,
  departmentId: z.string(),
  email: memberEmailSchema.or(z.literal("")),
  expiresInDays: expiresInDaysSchema,
});

export const createInvitationSchema = tenantTargetSchema.extend({
  role: roleSchema,
  departmentId: z.uuid().nullable().optional(),
  email: memberEmailSchema.optional().or(z.literal("")),
  expiresInDays: expiresInDaysSchema.default(7),
});

export const revokeInvitationSchema = tenantTargetSchema.extend({
  invitationId: z.uuid(),
});

export const pendingDirectAccountTargetSchema = tenantTargetSchema.extend({
  pendingId: z.uuid(),
});

export const acceptInvitationFormSchema = z.object({
  name: memberNameSchema,
  email: memberEmailSchema,
  password: memberPasswordSchema,
  website: z.string().max(200).optional(),
  turnstileToken: z.string().max(4096).optional(),
});

export const acceptInvitationSchema = z.object({
  token: z.string().min(16),
  name: z.string().trim().max(100).optional(),
  email: memberEmailSchema.optional(),
  password: memberPasswordSchema.optional(),
  website: z.string().max(200).optional(),
  turnstileToken: z.string().max(4096).optional(),
});

export const createDirectAccountFormSchema = z.object({
  name: memberNameSchema,
  email: memberEmailSchema,
  role: roleSchema,
  departmentId: z.string(),
});

export const createDirectAccountSchema = tenantTargetSchema.extend({
  name: memberNameSchema,
  email: memberEmailSchema,
  role: roleSchema,
  departmentId: z.uuid().nullable().optional(),
});

export const updateMemberSchema = tenantTargetSchema.extend({
  memberId: z.uuid(),
  role: roleSchema,
  departmentId: z.uuid().nullable().optional(),
  isActive: z.boolean(),
});

export const editMemberAccessFormSchema = z.object({
  role: roleSchema,
  departmentId: z.string(),
});

export const resetPasswordSchema = tenantTargetSchema.extend({
  memberId: z.uuid(),
});

export const invitationPreviewSchema = z.object({
  token: z.string().min(1),
});
