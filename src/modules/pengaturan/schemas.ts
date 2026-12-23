import { z } from "zod";
import { tenantTargetSchema } from "../kelembagaan/schemas";

export const mosqueProfileFormSchema = z.object({
  name: z.string().trim().min(3, "Nama masjid minimal 3 karakter").max(160),
  address: z.string().trim().max(500),
  phone: z.string().trim().max(40),
  email: z.union([z.literal(""), z.email("Format email tidak valid").max(160)]),
});

export const updateMosqueProfileSchema = tenantTargetSchema.extend({
  ...mosqueProfileFormSchema.shape,
  logoFileId: z.uuid().nullable().optional(),
});

export const publicSettingsFormSchema = z.object({
  show_fund_balances: z.boolean(),
  show_recent_transactions: z.boolean(),
  anonymize_donors: z.boolean(),
  show_verification_badge: z.boolean(),
  show_program_budget: z.boolean(),
});

export const updatePublicSettingsSchema = tenantTargetSchema.extend(publicSettingsFormSchema.shape);
