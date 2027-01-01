import { z } from "zod";

/** Skema validasi formulir pembaruan nama profil pengguna. */
export const updateUserProfileFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Nama lengkap minimal 2 karakter")
    .max(100, "Nama lengkap maksimal 100 karakter"),
});

/** Skema validasi server untuk pembaruan profil dan foto pengguna. */
export const updateUserProfileSchema = updateUserProfileFormSchema.extend({
  avatarId: z.uuid().nullable().optional(),
});

/** Skema validasi formulir permintaan perubahan alamat email. */
export const requestEmailChangeFormSchema = z.object({
  newEmail: z.email("Format alamat email tidak valid"),
  currentPassword: z.string().min(1, "Kata sandi saat ini wajib diisi"),
});

/** Skema validasi server untuk permintaan perubahan alamat email. */
export const requestEmailChangeSchema = requestEmailChangeFormSchema;

const changeUserPasswordBaseFields = {
  currentPassword: z.string().min(1, "Kata sandi saat ini wajib diisi"),
  newPassword: z
    .string()
    .min(8, "Kata sandi baru minimal 8 karakter")
    .max(128, "Kata sandi baru maksimal 128 karakter"),
};

/** Skema validasi formulir perubahan kata sandi pengguna. */
export const changeUserPasswordFormSchema = z
  .object({
    ...changeUserPasswordBaseFields,
    confirmPassword: z.string(),
  })
  .refine((v) => v.newPassword === v.confirmPassword, {
    path: ["confirmPassword"],
    message: "Konfirmasi kata sandi baru tidak cocok.",
  })
  .refine((v) => v.currentPassword !== v.newPassword, {
    path: ["newPassword"],
    message: "Kata sandi baru harus berbeda dari kata sandi saat ini.",
  });

/** Skema validasi server untuk perubahan kata sandi pengguna. */
export const changeUserPasswordSchema = z.object(changeUserPasswordBaseFields);
