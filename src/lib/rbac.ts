import type { MosqueRole } from "@/db/schema/core";

export type Permission =
  | "settings:read"
  | "settings:update"
  | "users:create"
  | "users:read"
  | "users:update"
  | "users:delete"
  | "period:create"
  | "period:read"
  | "period:update"
  | "period:approve"
  | "legal:create"
  | "legal:read"
  | "legal:update"
  | "legal:delete"
  | "program:create"
  | "program:create_own"
  | "program:read"
  | "program:read_own"
  | "program:update"
  | "program:update_own"
  | "program:approve"
  | "correspondence:create"
  | "correspondence:read"
  | "correspondence:read_disposed"
  | "correspondence:update"
  | "correspondence:approve"
  | "congregant:create"
  | "congregant:read"
  | "congregant:update"
  | "congregant:delete"
  | "activity:create"
  | "activity:create_own"
  | "activity:read"
  | "activity:read_own"
  | "activity:update"
  | "activity:update_own"
  | "finance_master:create"
  | "finance_master:read"
  | "finance_master:update"
  | "transaction:create"
  | "transaction:read"
  | "transaction:read_own_program"
  | "transaction:update"
  | "transaction:void"
  | "transaction:verify"
  | "period_lock:close"
  | "period_lock:read"
  | "period_lock:unlock"
  | "finance_report:read"
  | "finance_report:read_summary"
  | "finance_report:read_own_program"
  | "finance_report:export"
  | "oversight_dashboard:read"
  | "oversight_dashboard:read_own"
  | "audit_log:read"
  | "evaluation:create"
  | "evaluation:read"
  | "evaluation:read_own"
  | "evaluation:update"
  | "finding:create"
  | "finding:read"
  | "finding:read_own"
  | "finding:update"
  | "finding:update_own"
  | "finding:close";

export const ROLE_LABELS: Record<MosqueRole, string> = {
  ADMIN_KETUA: "Admin / Ketua",
  SEKRETARIS: "Sekretaris",
  BENDAHARA: "Bendahara",
  KOORDINATOR_BIDANG: "Koordinator Bidang",
  PENGAWAS: "Pengawas",
};

export const ROLE_PERMISSIONS: Record<MosqueRole, readonly Permission[]> = {
  ADMIN_KETUA: [
    "settings:read",
    "settings:update",
    "users:create",
    "users:read",
    "users:update",
    "users:delete",
    "period:create",
    "period:read",
    "period:update",
    "period:approve",
    "legal:create",
    "legal:read",
    "legal:update",
    "legal:delete",
    "program:create",
    "program:read",
    "program:update",
    "program:approve",
    "correspondence:read",
    "correspondence:approve",
    "congregant:read",
    "activity:read",
    "activity:update",
    "finance_master:read",
    "transaction:read",
    "period_lock:read",
    "period_lock:unlock",
    "finance_report:read",
    "finance_report:export",
    "oversight_dashboard:read",
    "audit_log:read",
    "evaluation:read",
    "finding:read",
    "finding:update",
  ],
  SEKRETARIS: [
    "settings:read",
    "period:create",
    "period:read",
    "period:update",
    "legal:create",
    "legal:read",
    "legal:update",
    "program:read",
    "correspondence:create",
    "correspondence:read",
    "correspondence:update",
    "congregant:create",
    "congregant:read",
    "congregant:update",
    "congregant:delete",
    "activity:create",
    "activity:read",
    "activity:update",
    "finance_master:read",
    "finance_report:read_summary",
    "oversight_dashboard:read",
    "evaluation:read",
    "finding:read",
    "finding:update",
  ],
  BENDAHARA: [
    "settings:read",
    "period:read",
    "legal:read",
    "program:read",
    "correspondence:read",
    "congregant:read",
    "activity:read",
    "finance_master:create",
    "finance_master:read",
    "finance_master:update",
    "transaction:create",
    "transaction:read",
    "transaction:update",
    "transaction:void",
    "period_lock:close",
    "period_lock:read",
    "finance_report:read",
    "finance_report:export",
    "oversight_dashboard:read",
    "evaluation:read",
    "finding:read",
    "finding:update",
  ],
  KOORDINATOR_BIDANG: [
    "settings:read",
    "period:read",
    "legal:read",
    "program:create_own",
    "program:read_own",
    "program:update_own",
    "correspondence:read_disposed",
    "activity:create_own",
    "activity:read_own",
    "activity:update_own",
    "finance_master:read",
    "transaction:read_own_program",
    "finance_report:read_own_program",
    "oversight_dashboard:read_own",
    "evaluation:read_own",
    "finding:read_own",
    "finding:update_own",
  ],
  PENGAWAS: [
    "settings:read",
    "users:read",
    "period:read",
    "legal:read",
    "program:read",
    "correspondence:read",
    "congregant:read",
    "activity:read",
    "finance_master:read",
    "transaction:read",
    "transaction:verify",
    "period_lock:read",
    "finance_report:read",
    "finance_report:export",
    "oversight_dashboard:read",
    "audit_log:read",
    "evaluation:create",
    "evaluation:read",
    "evaluation:update",
    "finding:create",
    "finding:read",
    "finding:update",
    "finding:close",
  ],
};

const ROLE_PERMISSION_SETS: Record<MosqueRole, ReadonlySet<Permission>> = {
  ADMIN_KETUA: new Set(ROLE_PERMISSIONS.ADMIN_KETUA),
  SEKRETARIS: new Set(ROLE_PERMISSIONS.SEKRETARIS),
  BENDAHARA: new Set(ROLE_PERMISSIONS.BENDAHARA),
  KOORDINATOR_BIDANG: new Set(ROLE_PERMISSIONS.KOORDINATOR_BIDANG),
  PENGAWAS: new Set(ROLE_PERMISSIONS.PENGAWAS),
};

export function hasPermission(role: MosqueRole, permission: Permission): boolean {
  return ROLE_PERMISSION_SETS[role].has(permission);
}

export function assertDepartmentScope(
  member: { role: MosqueRole; departmentId: string | null },
  targetDepartmentId: string | null
): void {
  if (member.role !== "KOORDINATOR_BIDANG") return;
  if (!member.departmentId || member.departmentId !== targetDepartmentId) {
    throw new Error("Akses ditolak: di luar bidang yang ditugaskan.");
  }
}

export interface NavItem {
  key: string;
  label: string;
  subPath: string;
  phase: 0 | 1 | 2 | 3 | 4;
  permission?: Permission;
}

const ALL_NAV_ITEMS: readonly NavItem[] = [
  { key: "dashboard", label: "Ringkasan", subPath: "", phase: 0 },
  {
    key: "kelembagaan",
    label: "Kelembagaan & Proker",
    subPath: "/kelembagaan",
    phase: 1,
    permission: "period:read",
  },
  {
    key: "administrasi",
    label: "Administrasi & Arsip",
    subPath: "/administrasi",
    phase: 3,
    permission: "correspondence:read",
  },
  {
    key: "keuangan",
    label: "Keuangan",
    subPath: "/keuangan",
    phase: 2,
    permission: "finance_master:read",
  },
  {
    key: "pengawasan",
    label: "Pengawasan & Audit",
    subPath: "/pengawasan",
    phase: 4,
    permission: "oversight_dashboard:read",
  },
  {
    key: "pengurus",
    label: "Pengurus & Undangan",
    subPath: "/pengaturan/pengurus",
    phase: 0,
    permission: "users:read",
  },
];

export function getAllowedNavItems(role: MosqueRole): NavItem[] {
  return ALL_NAV_ITEMS.filter((item) => {
    if (!item.permission) return true;
    if (hasPermission(role, item.permission)) return true;
    if (item.key === "administrasi" && hasPermission(role, "correspondence:read_disposed")) {
      return true;
    }
    if (item.key === "pengawasan" && hasPermission(role, "oversight_dashboard:read_own")) {
      return true;
    }
    return false;
  });
}
