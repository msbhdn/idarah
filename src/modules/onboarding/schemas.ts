import { z } from "zod";

const mosqueNameSchema = z.string().trim().min(3, "Nama masjid minimal 3 karakter").max(120);
const mosqueAddressSchema = z.string().trim().max(300);
const mosquePhoneSchema = z.string().trim().max(40);
const adminNameSchema = z.string().trim().min(2, "Nama admin minimal 2 karakter").max(100);
const guestAdminNameSchema = z.string().trim().min(2, "Nama pengurus minimal 2 karakter").max(100);
const emailSchema = z.email("Email tidak valid");
const passwordSchema = z.string().min(8, "Password minimal 8 karakter").max(128);
const acceptTermsSchema = z.boolean().refine((v) => v === true, {
  message: "Anda wajib menyetujui Syarat & Ketentuan serta Kebijakan Privasi.",
});

export const loginFormSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password wajib diisi"),
});

const setupSelfHostBaseFields = {
  mosqueName: mosqueNameSchema,
  mosqueAddress: mosqueAddressSchema,
  mosquePhone: mosquePhoneSchema,
  adminName: adminNameSchema,
  adminEmail: emailSchema,
  adminPassword: passwordSchema,
};

export const setupSelfHostFormSchema = z.object(setupSelfHostBaseFields);

export const setupSelfHostSchema = z.object({
  ...setupSelfHostBaseFields,
  mosqueAddress: mosqueAddressSchema.optional(),
  mosquePhone: mosquePhoneSchema.optional(),
});

const registerSaasBaseFields = {
  mosqueName: mosqueNameSchema,
  slug: z.string().trim().min(3).max(64),
  mosqueAddress: mosqueAddressSchema,
};

export const registerSaasFormSchema = z.object({
  ...registerSaasBaseFields,
  adminName: z.string().trim().max(100),
  adminEmail: z.string(),
  adminPassword: z.string(),
  acceptTerms: acceptTermsSchema,
  website: z.string().max(200).optional(),
  turnstileToken: z.string().max(4096).optional(),
});

export function createRegisterSaasFormSchema(isLoggedIn: boolean) {
  if (isLoggedIn) {
    return registerSaasFormSchema;
  }
  return registerSaasFormSchema.superRefine((val, ctx) => {
    const nameResult = guestAdminNameSchema.safeParse(val.adminName);
    if (!nameResult.success) {
      ctx.addIssue({
        code: "custom",
        path: ["adminName"],
        message: nameResult.error.issues[0]?.message ?? "Nama pengurus minimal 2 karakter",
      });
    }
    const emailResult = emailSchema.safeParse(val.adminEmail);
    if (!emailResult.success) {
      ctx.addIssue({
        code: "custom",
        path: ["adminEmail"],
        message: emailResult.error.issues[0]?.message ?? "Email tidak valid",
      });
    }
    const passwordResult = passwordSchema.safeParse(val.adminPassword);
    if (!passwordResult.success) {
      ctx.addIssue({
        code: "custom",
        path: ["adminPassword"],
        message: passwordResult.error.issues[0]?.message ?? "Password minimal 8 karakter",
      });
    }
  });
}

export const registerSaasSchema = z.object({
  ...registerSaasBaseFields,
  mosqueAddress: mosqueAddressSchema.optional(),
  adminName: z.string().trim().max(100).optional(),
  adminEmail: emailSchema.optional(),
  adminPassword: passwordSchema.optional(),
  acceptTerms: acceptTermsSchema,
  website: z.string().max(200).optional(),
  turnstileToken: z.string().max(4096).optional(),
});

export const resendVerificationSchema = z.object({
  email: emailSchema,
});

export const verifyEmailPreviewSchema = z.object({
  token: z.string().min(1),
});

export const checkSlugAvailabilitySchema = z.object({
  token: z.string().min(16).optional(),
  slug: z.string().trim().max(80),
});

export const completeEmailVerificationSchema = z.object({
  token: z.string().min(16),
  slugOverride: z.string().trim().max(64).optional(),
  password: passwordSchema.optional(),
});

export const completeDirectVerificationFormSchema = z
  .object({
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Konfirmasi kata sandi tidak cocok.",
  });

const completeFirstPasswordBaseFields = {
  currentPassword: z.string().min(1, "Password saat ini wajib diisi"),
  newPassword: z.string().min(8, "Password baru minimal 8 karakter").max(128),
};

export const completeFirstPasswordFormSchema = z
  .object({
    ...completeFirstPasswordBaseFields,
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Konfirmasi password baru tidak cocok.",
  })
  .refine((v) => v.currentPassword !== v.newPassword, {
    path: ["newPassword"],
    message: "Password baru harus berbeda dari password sementara.",
  });

export const completeFirstPasswordSchema = z.object(completeFirstPasswordBaseFields);
