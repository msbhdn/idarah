import { describe, expect, test } from "bun:test";
import { DEFAULT_PUBLIC_SETTINGS, normalizePublicSettings } from "@/db/schema/core";
import {
  boardPeriodFormSchema,
  budgetItemFormSchema,
  legalDocumentFormSchema,
  workProgramFormSchema,
  workProgramNoteFormSchema,
  workProgramProgressFormSchema,
} from "@/modules/kelembagaan/schemas";
import {
  completeDirectVerificationFormSchema,
  completeFirstPasswordFormSchema,
  createRegisterSaasFormSchema,
  loginFormSchema,
  registerSaasSchema,
  setupSelfHostSchema,
} from "@/modules/onboarding/schemas";
import {
  mosqueProfileFormSchema,
  publicSettingsFormSchema,
  updateMosqueProfileSchema,
  updatePublicSettingsSchema,
} from "@/modules/pengaturan/schemas";
import {
  acceptInvitationFormSchema,
  createDirectAccountFormSchema,
  createInvitationFormSchema,
  editMemberAccessFormSchema,
  pendingDirectAccountTargetSchema,
} from "@/modules/pengurus/schemas";
import {
  createAccountFormSchema,
  createAccountSchema,
  createTransactionFormSchema,
  createTransactionSchema,
  transactionFormSchema,
  transaksiSearchSchema,
  unlockPeriodFormSchema,
  verifyTransactionFormSchema,
  voidTransactionFormSchema,
} from "@/modules/keuangan/schemas";

describe("kelembagaan schemas", () => {
  test("boardPeriodFormSchema validates date range and name", () => {
    const valid = boardPeriodFormSchema.safeParse({
      name: "Periode 2026-2029",
      startDate: "2026-01-01",
      endDate: "2029-12-31",
      decreeDocumentId: "__NONE__",
    });
    expect(valid.success).toBe(true);

    const invalidRange = boardPeriodFormSchema.safeParse({
      name: "Periode Salah",
      startDate: "2026-06-01",
      endDate: "2026-05-31",
      decreeDocumentId: "",
    });
    expect(invalidRange.success).toBe(false);
    if (!invalidRange.success) {
      expect(invalidRange.error.issues[0]?.path).toEqual(["endDate"]);
      expect(invalidRange.error.issues[0]?.message).toBe(
        "Tanggal selesai tidak boleh sebelum tanggal mulai."
      );
    }

    const shortName = boardPeriodFormSchema.safeParse({
      name: "ab",
      startDate: "2026-01-01",
      endDate: "2026-01-01",
      decreeDocumentId: "",
    });
    expect(shortName.success).toBe(false);
  });

  test("legalDocumentFormSchema allows blank optional dates and rejects expiresAt < issuedAt", () => {
    expect(
      legalDocumentFormSchema.safeParse({
        category: "SK_DKM",
        title: "SK Pengurus 2026",
        documentNumber: "001/SK/2026",
        issuer: "Kemenag",
        issuedAt: "",
        expiresAt: "",
        notes: "",
      }).success
    ).toBe(true);

    const invalidExpiry = legalDocumentFormSchema.safeParse({
      category: "SK_DKM",
      title: "SK Pengurus 2026",
      documentNumber: "",
      issuer: "",
      issuedAt: "2026-06-10",
      expiresAt: "2026-06-09",
      notes: "",
    });
    expect(invalidExpiry.success).toBe(false);
    if (!invalidExpiry.success) {
      expect(invalidExpiry.error.issues[0]?.path).toEqual(["expiresAt"]);
      expect(invalidExpiry.error.issues[0]?.message).toBe(
        "Tanggal kedaluwarsa tidak boleh sebelum tanggal terbit."
      );
    }
  });

  test("workProgramFormSchema validates date range and budgetAmount", () => {
    const base = {
      boardPeriodId: "period-1",
      departmentId: "dept-1",
      title: "Kajian Rutin",
      description: "Setiap Jumat",
      targetOutput: "12 sesi",
      startDate: "2026-01-01",
      endDate: "2026-12-31",
      budgetAmount: 500_000,
      isPublic: true,
    };
    expect(workProgramFormSchema.safeParse(base).success).toBe(true);

    expect(
      workProgramFormSchema.safeParse({
        ...base,
        startDate: "2026-05-01",
        endDate: "2026-04-01",
      }).success
    ).toBe(false);

    expect(workProgramFormSchema.safeParse({ ...base, budgetAmount: -1 }).success).toBe(false);
    expect(workProgramFormSchema.safeParse({ ...base, budgetAmount: 100.5 }).success).toBe(false);
  });

  test("budgetItemFormSchema rejects qty 0 and negative price", () => {
    const base = {
      label: "Konsumsi",
      quantity: 10,
      unit: "box",
      unitPrice: 25_000,
      notes: "",
    };
    expect(budgetItemFormSchema.safeParse(base).success).toBe(true);
    expect(budgetItemFormSchema.safeParse({ ...base, quantity: 0 }).success).toBe(false);
    expect(budgetItemFormSchema.safeParse({ ...base, unitPrice: -100 }).success).toBe(false);
  });

  test("workProgramProgressFormSchema and workProgramNoteFormSchema bounds", () => {
    expect(
      workProgramProgressFormSchema.safeParse({ progressPct: 0, isPublic: true }).success
    ).toBe(true);
    expect(
      workProgramProgressFormSchema.safeParse({ progressPct: 100, isPublic: false }).success
    ).toBe(true);
    expect(
      workProgramProgressFormSchema.safeParse({ progressPct: 101, isPublic: true }).success
    ).toBe(false);
    expect(workProgramNoteFormSchema.safeParse({ note: "   " }).success).toBe(false);
    expect(workProgramNoteFormSchema.safeParse({ note: "Perbaiki RAB" }).success).toBe(true);
  });
});

describe("pengurus schemas", () => {
  test("createInvitationFormSchema handles empty/bad email and expiresInDays bounds", () => {
    expect(
      createInvitationFormSchema.safeParse({
        role: "SEKRETARIS",
        departmentId: "",
        email: "",
        expiresInDays: 7,
      }).success
    ).toBe(true);

    expect(
      createInvitationFormSchema.safeParse({
        role: "SEKRETARIS",
        departmentId: "",
        email: "bukan-email",
        expiresInDays: 7,
      }).success
    ).toBe(false);

    expect(
      createInvitationFormSchema.safeParse({
        role: "BENDAHARA",
        departmentId: "",
        email: "bendahara@masjid.id",
        expiresInDays: 0,
      }).success
    ).toBe(false);

    expect(
      createInvitationFormSchema.safeParse({
        role: "BENDAHARA",
        departmentId: "",
        email: "bendahara@masjid.id",
        expiresInDays: 31,
      }).success
    ).toBe(false);
  });

  test("createDirectAccountFormSchema and acceptInvitationFormSchema", () => {
    expect(
      createDirectAccountFormSchema.safeParse({
        name: "Ahmad",
        email: "ahmad@masjid.id",
        role: "KOORDINATOR_BIDANG",
        departmentId: "dept-1",
      }).success
    ).toBe(true);
    expect(
      createDirectAccountFormSchema.safeParse({
        name: "A",
        email: "bad",
        role: "PENGAWAS",
        departmentId: "",
      }).success
    ).toBe(false);

    expect(
      acceptInvitationFormSchema.safeParse({
        name: "Budi",
        email: "budi@masjid.id",
        password: "password123",
      }).success
    ).toBe(true);
    expect(
      acceptInvitationFormSchema.safeParse({
        name: "Budi",
        email: "budi@masjid.id",
        password: "short",
      }).success
    ).toBe(false);
  });

  test("editMemberAccessFormSchema validates role and departmentId", () => {
    expect(
      editMemberAccessFormSchema.safeParse({
        role: "KOORDINATOR_BIDANG",
        departmentId: "dept-1",
      }).success
    ).toBe(true);
    expect(
      editMemberAccessFormSchema.safeParse({
        role: "ADMIN_KETUA",
        departmentId: "__NONE__",
      }).success
    ).toBe(true);
    expect(
      editMemberAccessFormSchema.safeParse({
        role: "SUPER_ADMIN",
        departmentId: "",
      }).success
    ).toBe(false);
  });

  test("pendingDirectAccountTargetSchema validates UUID pendingId with optional slug", () => {
    const validId = "550e8400-e29b-41d4-a716-446655440000";
    expect(
      pendingDirectAccountTargetSchema.safeParse({
        slug: "masjid-al-ikhlas",
        pendingId: validId,
      }).success
    ).toBe(true);
    expect(
      pendingDirectAccountTargetSchema.safeParse({
        pendingId: validId,
      }).success
    ).toBe(true);
    expect(
      pendingDirectAccountTargetSchema.safeParse({
        slug: "masjid-al-ikhlas",
        pendingId: "bukan-uuid",
      }).success
    ).toBe(false);
  });
});

describe("onboarding schemas", () => {
  test("loginFormSchema and setupSelfHostSchema", () => {
    expect(
      loginFormSchema.safeParse({ email: "admin@masjid.id", password: "secret" }).success
    ).toBe(true);
    expect(loginFormSchema.safeParse({ email: "bad", password: "" }).success).toBe(false);

    expect(
      setupSelfHostSchema.safeParse({
        mosqueName: "Masjid Al-Ikhlas",
        adminName: "Admin",
        adminEmail: "admin@masjid.id",
        adminPassword: "password123",
      }).success
    ).toBe(true);
    expect(
      setupSelfHostSchema.safeParse({
        mosqueName: "Ma",
        adminName: "A",
        adminEmail: "invalid",
        adminPassword: "123",
      }).success
    ).toBe(false);
  });

  test("completeFirstPasswordFormSchema checks confirm mismatch and same password", () => {
    expect(
      completeFirstPasswordFormSchema.safeParse({
        currentPassword: "oldpassword1",
        newPassword: "newpassword1",
        confirmPassword: "newpassword1",
      }).success
    ).toBe(true);

    const mismatch = completeFirstPasswordFormSchema.safeParse({
      currentPassword: "oldpassword1",
      newPassword: "newpassword1",
      confirmPassword: "newpassword2",
    });
    expect(mismatch.success).toBe(false);
    if (!mismatch.success) {
      expect(mismatch.error.issues[0]?.path).toEqual(["confirmPassword"]);
      expect(mismatch.error.issues[0]?.message).toBe("Konfirmasi password baru tidak cocok.");
    }

    const same = completeFirstPasswordFormSchema.safeParse({
      currentPassword: "samepassword1",
      newPassword: "samepassword1",
      confirmPassword: "samepassword1",
    });
    expect(same.success).toBe(false);
    if (!same.success) {
      expect(same.error.issues[0]?.path).toEqual(["newPassword"]);
      expect(same.error.issues[0]?.message).toBe(
        "Password baru harus berbeda dari password sementara."
      );
    }
  });

  test("completeDirectVerificationFormSchema validates length and confirmation match", () => {
    expect(
      completeDirectVerificationFormSchema.safeParse({
        password: "password123",
        confirmPassword: "password123",
      }).success
    ).toBe(true);

    expect(
      completeDirectVerificationFormSchema.safeParse({
        password: "short",
        confirmPassword: "short",
      }).success
    ).toBe(false);

    const mismatch = completeDirectVerificationFormSchema.safeParse({
      password: "password123",
      confirmPassword: "password456",
    });
    expect(mismatch.success).toBe(false);
    if (!mismatch.success) {
      expect(mismatch.error.issues[0]?.path).toEqual(["confirmPassword"]);
      expect(mismatch.error.issues[0]?.message).toBe("Konfirmasi kata sandi tidak cocok.");
    }
  });

  test("createRegisterSaasFormSchema enforces admin fields only when logged out", () => {
    const emptyAdmin = {
      mosqueName: "Masjid Nurul Huda",
      slug: "nurul-huda",
      mosqueAddress: "",
      adminName: "",
      adminEmail: "",
      adminPassword: "",
      acceptTerms: true,
    };

    expect(createRegisterSaasFormSchema(true).safeParse(emptyAdmin).success).toBe(true);

    const loggedInWithoutTerms = createRegisterSaasFormSchema(true).safeParse({
      ...emptyAdmin,
      acceptTerms: false,
    });
    expect(loggedInWithoutTerms.success).toBe(false);
    if (!loggedInWithoutTerms.success) {
      expect(loggedInWithoutTerms.error.issues.map((i) => i.path[0])).toContain("acceptTerms");
    }

    const guestResult = createRegisterSaasFormSchema(false).safeParse(emptyAdmin);
    expect(guestResult.success).toBe(false);
    if (!guestResult.success) {
      const paths = guestResult.error.issues.map((i) => i.path[0]);
      expect(paths).toContain("adminName");
      expect(paths).toContain("adminEmail");
      expect(paths).toContain("adminPassword");
    }

    const guestWithoutTerms = createRegisterSaasFormSchema(false).safeParse({
      ...emptyAdmin,
      adminName: "Pengurus Baru",
      adminEmail: "baru@masjid.id",
      adminPassword: "password123",
      acceptTerms: false,
    });
    expect(guestWithoutTerms.success).toBe(false);
    if (!guestWithoutTerms.success) {
      expect(guestWithoutTerms.error.issues.map((i) => i.path[0])).toContain("acceptTerms");
    }

    expect(
      createRegisterSaasFormSchema(false).safeParse({
        ...emptyAdmin,
        adminName: "Pengurus Baru",
        adminEmail: "baru@masjid.id",
        adminPassword: "password123",
        acceptTerms: true,
      }).success
    ).toBe(true);
  });

  test("registerSaasSchema requires acceptTerms to be true", () => {
    const base = {
      mosqueName: "Masjid Nurul Huda",
      slug: "nurul-huda",
    };
    expect(registerSaasSchema.safeParse({ ...base, acceptTerms: true }).success).toBe(true);
    expect(registerSaasSchema.safeParse({ ...base, acceptTerms: false }).success).toBe(false);
    expect(registerSaasSchema.safeParse(base).success).toBe(false);
  });
});

describe("keuangan schemas", () => {
  const uuidA = "11111111-1111-4111-8111-111111111111";
  const uuidB = "22222222-2222-4222-8222-222222222222";
  const uuidC = "33333333-3333-4333-8333-333333333333";
  const uuidD = "44444444-4444-4444-8444-444444444444";

  test("createAccountFormSchema & createAccountSchema validate opening balance rules", () => {
    expect(
      createAccountFormSchema.safeParse({
        name: "Kas Tunai",
        accountType: "CASH",
        accountNumber: "",
        accountHolder: "",
        openingBalance: 0,
        openingFundId: "",
        openingDate: "",
      }).success
    ).toBe(true);

    const missingFundAndDate = createAccountFormSchema.safeParse({
      name: "Bank BSI",
      accountType: "BANK",
      accountNumber: "700123456",
      accountHolder: "DKM Al-Ikhlas",
      openingBalance: 1_000_000,
      openingFundId: "",
      openingDate: "",
    });
    expect(missingFundAndDate.success).toBe(false);
    if (!missingFundAndDate.success) {
      const paths = missingFundAndDate.error.issues.map((i) => i.path[0]);
      expect(paths).toContain("openingFundId");
      expect(paths).toContain("openingDate");
    }

    expect(
      createAccountSchema.safeParse({
        name: "Bank BSI",
        accountType: "BANK",
        openingBalance: 500_000,
        openingFundId: "not-a-uuid",
        openingDate: "2026-01-01",
      }).success
    ).toBe(false);

    expect(
      createAccountSchema.safeParse({
        name: "Bank BSI",
        accountType: "BANK",
        openingBalance: 500_000,
        openingFundId: uuidA,
        openingDate: "2026-01-01",
      }).success
    ).toBe(true);
  });

  test("transactionFormSchema & createTransactionSchema enforce INCOME, EXPENSE, and TRANSFER rules", () => {
    const formBase = {
      type: "INCOME" as const,
      txDate: "2026-06-15",
      accountId: uuidA,
      destinationAccountId: "",
      fundId: uuidB,
      destinationFundId: "",
      categoryId: uuidC,
      amount: 250_000,
      description: "Infaq Jumat",
      workProgramId: "",
      counterpartyName: "Jamaah",
      restrictionTransferReason: "",
    };

    expect(transactionFormSchema.safeParse(formBase).success).toBe(true);
    expect(transactionFormSchema.safeParse({ ...formBase, categoryId: "" }).success).toBe(false);
    expect(
      transactionFormSchema.safeParse({ ...formBase, type: "EXPENSE", categoryId: uuidC }).success
    ).toBe(true);

    expect(
      transactionFormSchema.safeParse({
        ...formBase,
        type: "TRANSFER",
        categoryId: "",
        destinationAccountId: uuidA,
        destinationFundId: uuidB,
      }).success
    ).toBe(false);

    expect(
      transactionFormSchema.safeParse({
        ...formBase,
        type: "TRANSFER",
        categoryId: "",
        destinationAccountId: uuidD,
        destinationFundId: uuidB,
      }).success
    ).toBe(true);

    expect(
      createTransactionSchema.safeParse({
        type: "INCOME",
        txDate: "2026-06-15",
        accountId: uuidA,
        destinationAccountId: uuidD,
        fundId: uuidB,
        categoryId: uuidC,
        amount: 100_000,
        description: "Infaq",
      }).success
    ).toBe(false);

    expect(
      createTransactionSchema.safeParse({
        type: "TRANSFER",
        txDate: "2026-06-15",
        accountId: uuidA,
        destinationAccountId: uuidD,
        fundId: uuidB,
        destinationFundId: uuidB,
        categoryId: uuidC,
        amount: 100_000,
        description: "Setor kas",
      }).success
    ).toBe(false);

    expect(
      createTransactionSchema.safeParse({
        type: "TRANSFER",
        txDate: "2026-06-15",
        accountId: uuidA,
        destinationAccountId: uuidD,
        fundId: uuidB,
        destinationFundId: uuidB,
        workProgramId: uuidC,
        amount: 100_000,
        description: "Setor kas",
      }).success
    ).toBe(false);

    expect(
      createTransactionSchema.safeParse({
        type: "TRANSFER",
        txDate: "2026-06-15",
        accountId: uuidA,
        destinationAccountId: uuidD,
        fundId: uuidB,
        destinationFundId: uuidB,
        amount: 100_000,
        description: "Setor kas ke bank",
      }).success
    ).toBe(true);
  });

  test("createTransactionFormSchema requires reason for RESTRICTED -> UNRESTRICTED transfers", () => {
    const restrictedId = uuidB;
    const restrictedId2 = uuidC;
    const unrestrictedId = uuidD;
    const restrictionMap = new Map<string, "UNRESTRICTED" | "RESTRICTED">([
      [restrictedId, "RESTRICTED"],
      [restrictedId2, "RESTRICTED"],
      [unrestrictedId, "UNRESTRICTED"],
    ]);
    const schema = createTransactionFormSchema(restrictionMap);
    const expectedMessage =
      "Pemindahan dari Dana Terikat ke Dana Tidak Terikat wajib menyertakan alasan minimal 5 karakter.";

    const baseTransfer = {
      type: "TRANSFER" as const,
      txDate: "2026-06-15",
      accountId: uuidA,
      destinationAccountId: uuidA,
      categoryId: "",
      amount: 150_000,
      description: "Mutasi antar pos dana",
      workProgramId: "",
      counterpartyName: "",
      restrictionTransferReason: "",
    };

    const emptyReason = schema.safeParse({
      ...baseTransfer,
      fundId: restrictedId,
      destinationFundId: unrestrictedId,
      restrictionTransferReason: "",
    });
    expect(emptyReason.success).toBe(false);
    if (!emptyReason.success) {
      expect(emptyReason.error.issues[0]?.path).toEqual(["restrictionTransferReason"]);
      expect(emptyReason.error.issues[0]?.message).toBe(expectedMessage);
    }

    const shortReason = schema.safeParse({
      ...baseTransfer,
      fundId: restrictedId,
      destinationFundId: unrestrictedId,
      restrictionTransferReason: "  abcd ",
    });
    expect(shortReason.success).toBe(false);
    if (!shortReason.success) {
      expect(shortReason.error.issues[0]?.path).toEqual(["restrictionTransferReason"]);
      expect(shortReason.error.issues[0]?.message).toBe(expectedMessage);
    }

    expect(
      schema.safeParse({
        ...baseTransfer,
        fundId: restrictedId,
        destinationFundId: unrestrictedId,
        restrictionTransferReason: "Talangan operasional disetujui DKM",
      }).success
    ).toBe(true);

    expect(
      schema.safeParse({
        ...baseTransfer,
        fundId: unrestrictedId,
        destinationFundId: restrictedId,
        restrictionTransferReason: "",
      }).success
    ).toBe(true);

    expect(
      schema.safeParse({
        ...baseTransfer,
        fundId: restrictedId,
        destinationFundId: restrictedId2,
        restrictionTransferReason: "",
      }).success
    ).toBe(true);
  });

  test("voidTransactionFormSchema, verifyTransactionFormSchema, and unlockPeriodFormSchema", () => {
    expect(voidTransactionFormSchema.safeParse({ reason: " ab " }).success).toBe(false);
    expect(voidTransactionFormSchema.safeParse({ reason: "Salah input nominal" }).success).toBe(
      true
    );

    expect(
      verifyTransactionFormSchema.safeParse({ verificationStatus: "VERIFIED", note: "" }).success
    ).toBe(true);

    const needsClarification = verifyTransactionFormSchema.safeParse({
      verificationStatus: "NEEDS_CLARIFICATION",
      note: "ok",
    });
    expect(needsClarification.success).toBe(false);
    if (!needsClarification.success) {
      expect(needsClarification.error.issues[0]?.path).toEqual(["note"]);
    }

    expect(
      verifyTransactionFormSchema.safeParse({
        verificationStatus: "NEEDS_CLARIFICATION",
        note: "Lampiran nota kurang jelas",
      }).success
    ).toBe(true);

    expect(unlockPeriodFormSchema.safeParse({ reason: "1234" }).success).toBe(false);
    expect(
      unlockPeriodFormSchema.safeParse({ reason: "Ada koreksi transaksi akhir bulan" }).success
    ).toBe(true);
  });

  test("transaksiSearchSchema parses valid params, trims q, and catches invalid values", () => {
    expect(
      transaksiSearchSchema.parse({
        page: "2",
        pageSize: "50",
        q: "  infaq jumat  ",
        type: "INCOME",
        fundId: uuidA,
        accountId: uuidB,
        verificationStatus: "NEEDS_CLARIFICATION",
        status: "POSTED",
      })
    ).toEqual({
      page: 2,
      pageSize: 50,
      q: "infaq jumat",
      type: "INCOME",
      fundId: uuidA,
      accountId: uuidB,
      verificationStatus: "NEEDS_CLARIFICATION",
      status: "POSTED",
    });

    expect(
      transaksiSearchSchema.parse({
        page: "0",
        pageSize: "30",
        q: "a".repeat(121),
        type: "INVALID",
        fundId: "bukan-uuid",
        accountId: "123",
        verificationStatus: "UNKNOWN",
        status: "DELETED",
      })
    ).toEqual({
      page: undefined,
      pageSize: undefined,
      q: undefined,
      type: undefined,
      fundId: undefined,
      accountId: undefined,
      verificationStatus: undefined,
      status: undefined,
    });
  });
});

describe("pengaturan schemas and public settings normalization", () => {
  test("DEFAULT_PUBLIC_SETTINGS and normalizePublicSettings preserve defaults for legacy rows", () => {
    expect(DEFAULT_PUBLIC_SETTINGS.show_program_budget).toBe(false);
    expect(normalizePublicSettings(null)).toEqual(DEFAULT_PUBLIC_SETTINGS);
    expect(normalizePublicSettings(undefined)).toEqual(DEFAULT_PUBLIC_SETTINGS);
    expect(normalizePublicSettings({ show_fund_balances: false })).toEqual({
      ...DEFAULT_PUBLIC_SETTINGS,
      show_fund_balances: false,
      show_program_budget: false,
    });
    expect(normalizePublicSettings({ show_program_budget: true }).show_program_budget).toBe(true);
  });

  test("mosqueProfileFormSchema and updateMosqueProfileSchema validate fields and logoFileId", () => {
    expect(
      mosqueProfileFormSchema.safeParse({
        name: "Masjid Al-Ikhlas",
        address: "Jl. Merdeka No. 1",
        phone: "08123456789",
        email: "",
      }).success
    ).toBe(true);

    expect(
      mosqueProfileFormSchema.safeParse({
        name: "ab",
        address: "",
        phone: "",
        email: "info@masjid.id",
      }).success
    ).toBe(false);

    expect(
      mosqueProfileFormSchema.safeParse({
        name: "Masjid Al-Ikhlas",
        address: "",
        phone: "",
        email: "bukan-email",
      }).success
    ).toBe(false);

    expect(
      updateMosqueProfileSchema.safeParse({
        slug: "al-ikhlas",
        name: "Masjid Al-Ikhlas",
        address: "",
        phone: "",
        email: "info@masjid.id",
        logoFileId: "550e8400-e29b-41d4-a716-446655440000",
      }).success
    ).toBe(true);

    expect(
      updateMosqueProfileSchema.safeParse({
        name: "Masjid Al-Ikhlas",
        address: "",
        phone: "",
        email: "",
        logoFileId: null,
      }).success
    ).toBe(true);

    expect(
      updateMosqueProfileSchema.safeParse({
        name: "Masjid Al-Ikhlas",
        address: "",
        phone: "",
        email: "",
        logoFileId: "not-a-uuid",
      }).success
    ).toBe(false);
  });

  test("publicSettingsFormSchema and updatePublicSettingsSchema require all booleans", () => {
    const valid = {
      show_fund_balances: true,
      show_recent_transactions: false,
      anonymize_donors: true,
      show_verification_badge: true,
      show_program_budget: false,
    };
    expect(publicSettingsFormSchema.safeParse(valid).success).toBe(true);
    expect(updatePublicSettingsSchema.safeParse({ slug: "al-ikhlas", ...valid }).success).toBe(
      true
    );
    expect(
      publicSettingsFormSchema.safeParse({
        show_fund_balances: true,
        show_recent_transactions: false,
        anonymize_donors: true,
        show_verification_badge: true,
      }).success
    ).toBe(false);
  });
});
