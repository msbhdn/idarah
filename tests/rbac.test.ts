import { describe, expect, test } from "bun:test";
import { assertDepartmentScope, getAllowedNavItems, hasPermission } from "@/lib/rbac";
import { RESERVED_SLUGS } from "@/lib/tenant";

describe("RBAC matrix (SPEC §3.3)", () => {
  test("ADMIN_KETUA manages users/settings/approvals but cannot verify tx or close findings", () => {
    expect(hasPermission("ADMIN_KETUA", "settings:update")).toBe(true);
    expect(hasPermission("ADMIN_KETUA", "users:create")).toBe(true);
    expect(hasPermission("ADMIN_KETUA", "program:create")).toBe(true);
    expect(hasPermission("ADMIN_KETUA", "program:approve")).toBe(true);
    expect(hasPermission("ADMIN_KETUA", "legal:delete")).toBe(true);
    expect(hasPermission("ADMIN_KETUA", "period_lock:unlock")).toBe(true);
    expect(hasPermission("ADMIN_KETUA", "audit_log:read")).toBe(true);
    expect(hasPermission("ADMIN_KETUA", "transaction:create")).toBe(false);
    expect(hasPermission("ADMIN_KETUA", "transaction:verify")).toBe(false);
    expect(hasPermission("ADMIN_KETUA", "finding:close")).toBe(false);
  });

  test("SEKRETARIS manages correspondence, congregants, activities, and cannot mutate finance", () => {
    expect(hasPermission("SEKRETARIS", "correspondence:create")).toBe(true);
    expect(hasPermission("SEKRETARIS", "legal:delete")).toBe(false);
    expect(hasPermission("SEKRETARIS", "congregant:delete")).toBe(true);
    expect(hasPermission("SEKRETARIS", "activity:create")).toBe(true);
    expect(hasPermission("SEKRETARIS", "finance_report:read_summary")).toBe(true);
    expect(hasPermission("SEKRETARIS", "transaction:read")).toBe(false);
    expect(hasPermission("SEKRETARIS", "users:create")).toBe(false);
    expect(hasPermission("SEKRETARIS", "audit_log:read")).toBe(false);
  });

  test("BENDAHARA manages finance & closes periods, cannot unlock or verify", () => {
    expect(hasPermission("BENDAHARA", "finance_master:create")).toBe(true);
    expect(hasPermission("BENDAHARA", "transaction:create")).toBe(true);
    expect(hasPermission("BENDAHARA", "transaction:void")).toBe(true);
    expect(hasPermission("BENDAHARA", "period_lock:close")).toBe(true);
    expect(hasPermission("BENDAHARA", "period_lock:unlock")).toBe(false);
    expect(hasPermission("BENDAHARA", "transaction:verify")).toBe(false);
    expect(hasPermission("BENDAHARA", "audit_log:read")).toBe(false);
  });

  test("KOORDINATOR_BIDANG only has own-department permissions and no congregant access", () => {
    expect(hasPermission("KOORDINATOR_BIDANG", "program:create_own")).toBe(true);
    expect(hasPermission("KOORDINATOR_BIDANG", "activity:update_own")).toBe(true);
    expect(hasPermission("KOORDINATOR_BIDANG", "correspondence:read_disposed")).toBe(true);
    expect(hasPermission("KOORDINATOR_BIDANG", "congregant:read")).toBe(false);
    expect(hasPermission("KOORDINATOR_BIDANG", "transaction:create")).toBe(false);
    expect(hasPermission("KOORDINATOR_BIDANG", "users:read")).toBe(false);
  });

  test("PENGAWAS verifies transactions, reads audit logs, evaluates, and closes findings", () => {
    expect(hasPermission("PENGAWAS", "users:read")).toBe(true);
    expect(hasPermission("PENGAWAS", "users:create")).toBe(false);
    expect(hasPermission("PENGAWAS", "transaction:verify")).toBe(true);
    expect(hasPermission("PENGAWAS", "transaction:create")).toBe(false);
    expect(hasPermission("PENGAWAS", "audit_log:read")).toBe(true);
    expect(hasPermission("PENGAWAS", "evaluation:create")).toBe(true);
    expect(hasPermission("PENGAWAS", "finding:close")).toBe(true);
  });

  test("assertDepartmentScope restricts KOORDINATOR_BIDANG to assigned department", () => {
    expect(() =>
      assertDepartmentScope({ role: "KOORDINATOR_BIDANG", departmentId: "dept-1" }, "dept-1")
    ).not.toThrow();

    expect(() =>
      assertDepartmentScope({ role: "KOORDINATOR_BIDANG", departmentId: "dept-1" }, "dept-2")
    ).toThrow();

    expect(() =>
      assertDepartmentScope({ role: "KOORDINATOR_BIDANG", departmentId: null }, "dept-1")
    ).toThrow();

    expect(() =>
      assertDepartmentScope({ role: "ADMIN_KETUA", departmentId: null }, "dept-2")
    ).not.toThrow();
  });

  test("getAllowedNavItems shows Pengurus only for ADMIN_KETUA and PENGAWAS", () => {
    expect(getAllowedNavItems("ADMIN_KETUA").some((i) => i.key === "pengurus")).toBe(true);
    expect(getAllowedNavItems("PENGAWAS").some((i) => i.key === "pengurus")).toBe(true);
    expect(getAllowedNavItems("BENDAHARA").some((i) => i.key === "pengurus")).toBe(false);
    expect(getAllowedNavItems("SEKRETARIS").some((i) => i.key === "pengurus")).toBe(false);
    expect(getAllowedNavItems("KOORDINATOR_BIDANG").some((i) => i.key === "pengurus")).toBe(false);
  });

  test("RESERVED_SLUGS protects module paths from SaaS slug collision", () => {
    expect(RESERVED_SLUGS.has("kelembagaan")).toBe(true);
    expect(RESERVED_SLUGS.has("administrasi")).toBe(true);
    expect(RESERVED_SLUGS.has("keuangan")).toBe(true);
    expect(RESERVED_SLUGS.has("pengawasan")).toBe(true);
    expect(RESERVED_SLUGS.has("pengaturan")).toBe(true);
    expect(RESERVED_SLUGS.has("profil")).toBe(true);
  });
});
