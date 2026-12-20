import { describe, expect, test } from "bun:test";
import {
  calculateBudgetItemTotal,
  canTransitionBoardPeriod,
  computeLegalExpiryStatus,
  validateWorkProgramTransition,
} from "@/modules/kelembagaan/rules";

describe("computeLegalExpiryStatus", () => {
  const today = new Date("2026-06-01T12:00:00Z");

  test("returns VALID with null daysRemaining when expiresAt is null", () => {
    expect(computeLegalExpiryStatus(null, today)).toEqual({
      status: "VALID",
      daysRemaining: null,
    });
  });

  test("returns VALID at 61 days remaining", () => {
    expect(computeLegalExpiryStatus("2026-08-01", today)).toEqual({
      status: "VALID",
      daysRemaining: 61,
    });
  });

  test("returns EXPIRING_SOON at 60 days remaining", () => {
    expect(computeLegalExpiryStatus("2026-07-31", today)).toEqual({
      status: "EXPIRING_SOON",
      daysRemaining: 60,
    });
  });

  test("returns EXPIRING_SOON on expiry day (0 days remaining)", () => {
    expect(computeLegalExpiryStatus("2026-06-01", today)).toEqual({
      status: "EXPIRING_SOON",
      daysRemaining: 0,
    });
  });

  test("returns EXPIRED when past expiry date (-1 day)", () => {
    expect(computeLegalExpiryStatus("2026-05-31", today)).toEqual({
      status: "EXPIRED",
      daysRemaining: -1,
    });
  });
});

describe("canTransitionBoardPeriod", () => {
  test("allows DRAFT -> ACTIVE and ACTIVE -> ARCHIVED", () => {
    expect(canTransitionBoardPeriod("DRAFT", "ACTIVE").ok).toBe(true);
    expect(canTransitionBoardPeriod("ACTIVE", "ARCHIVED").ok).toBe(true);
  });

  test("rejects skipping or reversing transitions", () => {
    expect(canTransitionBoardPeriod("DRAFT", "ARCHIVED").ok).toBe(false);
    expect(canTransitionBoardPeriod("ACTIVE", "DRAFT").ok).toBe(false);
    expect(canTransitionBoardPeriod("ARCHIVED", "ACTIVE").ok).toBe(false);
    expect(canTransitionBoardPeriod("ARCHIVED", "DRAFT").ok).toBe(false);
  });
});

describe("validateWorkProgramTransition", () => {
  test("allows DRAFT -> SUBMITTED for KOORDINATOR_BIDANG and ADMIN_KETUA only", () => {
    expect(
      validateWorkProgramTransition({ from: "DRAFT", to: "SUBMITTED", role: "KOORDINATOR_BIDANG" })
        .ok
    ).toBe(true);
    expect(
      validateWorkProgramTransition({ from: "DRAFT", to: "SUBMITTED", role: "ADMIN_KETUA" }).ok
    ).toBe(true);
    expect(
      validateWorkProgramTransition({ from: "DRAFT", to: "SUBMITTED", role: "SEKRETARIS" }).ok
    ).toBe(false);
    expect(
      validateWorkProgramTransition({ from: "DRAFT", to: "SUBMITTED", role: "BENDAHARA" }).ok
    ).toBe(false);
    expect(
      validateWorkProgramTransition({ from: "DRAFT", to: "SUBMITTED", role: "PENGAWAS" }).ok
    ).toBe(false);
  });

  test("restricts SUBMITTED -> APPROVED to ADMIN_KETUA", () => {
    expect(
      validateWorkProgramTransition({ from: "SUBMITTED", to: "APPROVED", role: "ADMIN_KETUA" }).ok
    ).toBe(true);
    expect(
      validateWorkProgramTransition({
        from: "SUBMITTED",
        to: "APPROVED",
        role: "KOORDINATOR_BIDANG",
      }).ok
    ).toBe(false);
  });

  test("requires revision note when returning SUBMITTED -> DRAFT", () => {
    expect(
      validateWorkProgramTransition({
        from: "SUBMITTED",
        to: "DRAFT",
        role: "ADMIN_KETUA",
        note: "   ",
      }).ok
    ).toBe(false);
    expect(
      validateWorkProgramTransition({
        from: "SUBMITTED",
        to: "DRAFT",
        role: "ADMIN_KETUA",
        note: "Mohon perinci biaya konsumsi",
      }).ok
    ).toBe(true);
    expect(
      validateWorkProgramTransition({
        from: "SUBMITTED",
        to: "DRAFT",
        role: "KOORDINATOR_BIDANG",
        note: "Revisi sendiri",
      }).ok
    ).toBe(false);
  });

  test("allows APPROVED -> IN_PROGRESS -> COMPLETED for coordinator and admin", () => {
    expect(
      validateWorkProgramTransition({
        from: "APPROVED",
        to: "IN_PROGRESS",
        role: "KOORDINATOR_BIDANG",
      }).ok
    ).toBe(true);
    expect(
      validateWorkProgramTransition({
        from: "IN_PROGRESS",
        to: "COMPLETED",
        role: "KOORDINATOR_BIDANG",
      }).ok
    ).toBe(true);
    expect(
      validateWorkProgramTransition({ from: "IN_PROGRESS", to: "COMPLETED", role: "PENGAWAS" }).ok
    ).toBe(false);
  });

  test("CANCELLED requires ADMIN_KETUA and non-empty reason", () => {
    expect(
      validateWorkProgramTransition({
        from: "APPROVED",
        to: "CANCELLED",
        role: "ADMIN_KETUA",
        note: "",
      }).ok
    ).toBe(false);
    expect(
      validateWorkProgramTransition({
        from: "APPROVED",
        to: "CANCELLED",
        role: "KOORDINATOR_BIDANG",
        note: "Dana tidak tersedia",
      }).ok
    ).toBe(false);
    expect(
      validateWorkProgramTransition({
        from: "IN_PROGRESS",
        to: "CANCELLED",
        role: "ADMIN_KETUA",
        note: "Jadwal ditunda ke periode depan",
      }).ok
    ).toBe(true);
  });

  test("blocks transitions from terminal states COMPLETED and CANCELLED", () => {
    expect(
      validateWorkProgramTransition({
        from: "COMPLETED",
        to: "CANCELLED",
        role: "ADMIN_KETUA",
        note: "Tes",
      }).ok
    ).toBe(false);
    expect(
      validateWorkProgramTransition({ from: "CANCELLED", to: "DRAFT", role: "ADMIN_KETUA" }).ok
    ).toBe(false);
  });
});

describe("calculateBudgetItemTotal", () => {
  test("computes valid integer totals including values above 32-bit int", () => {
    expect(calculateBudgetItemTotal(10, 25000)).toBe(250000);
    expect(calculateBudgetItemTotal(1, 0)).toBe(0);
    expect(calculateBudgetItemTotal(1000, 5_000_000)).toBe(5_000_000_000);
  });

  test("rejects zero/negative quantity, negative price, and non-integers", () => {
    expect(() => calculateBudgetItemTotal(0, 1000)).toThrow();
    expect(() => calculateBudgetItemTotal(-2, 1000)).toThrow();
    expect(() => calculateBudgetItemTotal(1.5, 1000)).toThrow();
    expect(() => calculateBudgetItemTotal(1, -100)).toThrow();
    expect(() => calculateBudgetItemTotal(1, 100.5)).toThrow();
  });
});
