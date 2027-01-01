import { describe, expect, test } from "bun:test";
import {
  changeUserPasswordFormSchema,
  changeUserPasswordSchema,
  requestEmailChangeFormSchema,
  updateUserProfileFormSchema,
  updateUserProfileSchema,
} from "@/modules/profil/schemas";

const VALID_UUID = "550e8400-e29b-41d4-a716-446655440000";

describe("profil schemas", () => {
  test("updateUserProfileFormSchema validates trimmed name length", () => {
    const valid = updateUserProfileFormSchema.safeParse({ name: "  Ahmad Fauzi  " });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.name).toBe("Ahmad Fauzi");
    }

    const tooShort = updateUserProfileFormSchema.safeParse({ name: " A " });
    expect(tooShort.success).toBe(false);
    if (!tooShort.success) {
      expect(tooShort.error.issues[0]?.message).toBe("Nama lengkap minimal 2 karakter");
    }

    const tooLong = updateUserProfileFormSchema.safeParse({ name: "a".repeat(101) });
    expect(tooLong.success).toBe(false);
    if (!tooLong.success) {
      expect(tooLong.error.issues[0]?.message).toBe("Nama lengkap maksimal 100 karakter");
    }

    expect(updateUserProfileFormSchema.safeParse({ name: "a".repeat(100) }).success).toBe(true);
  });

  test("updateUserProfileSchema accepts valid UUID, null, or omitted avatarId and rejects invalid UUID", () => {
    expect(updateUserProfileSchema.safeParse({ name: "Ahmad" }).success).toBe(true);
    expect(updateUserProfileSchema.safeParse({ name: "Ahmad", avatarId: null }).success).toBe(true);
    expect(updateUserProfileSchema.safeParse({ name: "Ahmad", avatarId: VALID_UUID }).success).toBe(
      true
    );

    const invalid = updateUserProfileSchema.safeParse({
      name: "Ahmad",
      avatarId: "not-a-uuid",
    });
    expect(invalid.success).toBe(false);
  });

  test("requestEmailChangeFormSchema validates email format and required current password", () => {
    expect(
      requestEmailChangeFormSchema.safeParse({
        newEmail: "baru@masjid.id",
        currentPassword: "secret",
      }).success
    ).toBe(true);

    const badEmail = requestEmailChangeFormSchema.safeParse({
      newEmail: "bukan-email",
      currentPassword: "secret",
    });
    expect(badEmail.success).toBe(false);
    if (!badEmail.success) {
      expect(badEmail.error.issues[0]?.message).toBe("Format alamat email tidak valid");
    }

    const emptyPassword = requestEmailChangeFormSchema.safeParse({
      newEmail: "baru@masjid.id",
      currentPassword: "",
    });
    expect(emptyPassword.success).toBe(false);
    if (!emptyPassword.success) {
      expect(emptyPassword.error.issues[0]?.message).toBe("Kata sandi saat ini wajib diisi");
    }
  });

  test("changeUserPasswordFormSchema and changeUserPasswordSchema validate password rules", () => {
    expect(
      changeUserPasswordFormSchema.safeParse({
        currentPassword: "old-password",
        newPassword: "new-password-123",
        confirmPassword: "new-password-123",
      }).success
    ).toBe(true);

    const emptyCurrent = changeUserPasswordFormSchema.safeParse({
      currentPassword: "",
      newPassword: "new-password-123",
      confirmPassword: "new-password-123",
    });
    expect(emptyCurrent.success).toBe(false);
    if (!emptyCurrent.success) {
      expect(emptyCurrent.error.issues[0]?.message).toBe("Kata sandi saat ini wajib diisi");
    }

    const tooShort = changeUserPasswordFormSchema.safeParse({
      currentPassword: "old-password",
      newPassword: "short",
      confirmPassword: "short",
    });
    expect(tooShort.success).toBe(false);
    if (!tooShort.success) {
      expect(tooShort.error.issues[0]?.message).toBe("Kata sandi baru minimal 8 karakter");
    }

    const tooLong = changeUserPasswordFormSchema.safeParse({
      currentPassword: "old-password",
      newPassword: "a".repeat(129),
      confirmPassword: "a".repeat(129),
    });
    expect(tooLong.success).toBe(false);
    if (!tooLong.success) {
      expect(tooLong.error.issues[0]?.message).toBe("Kata sandi baru maksimal 128 karakter");
    }

    const mismatch = changeUserPasswordFormSchema.safeParse({
      currentPassword: "old-password",
      newPassword: "new-password-123",
      confirmPassword: "different-password",
    });
    expect(mismatch.success).toBe(false);
    if (!mismatch.success) {
      expect(mismatch.error.issues[0]?.path).toEqual(["confirmPassword"]);
      expect(mismatch.error.issues[0]?.message).toBe("Konfirmasi kata sandi baru tidak cocok.");
    }

    const samePassword = changeUserPasswordFormSchema.safeParse({
      currentPassword: "same-password",
      newPassword: "same-password",
      confirmPassword: "same-password",
    });
    expect(samePassword.success).toBe(false);
    if (!samePassword.success) {
      expect(samePassword.error.issues[0]?.path).toEqual(["newPassword"]);
      expect(samePassword.error.issues[0]?.message).toBe(
        "Kata sandi baru harus berbeda dari kata sandi saat ini."
      );
    }

    expect(
      changeUserPasswordSchema.safeParse({
        currentPassword: "old-password",
        newPassword: "new-password-123",
      }).success
    ).toBe(true);
  });
});
