import type {
  BoardPeriodStatus,
  LegalDocumentCategory,
  WorkProgramStatus,
} from "@/db/schema/kelembagaan";
import type { LegalExpiryStatus } from "@/modules/kelembagaan/rules";

export interface LegalDocumentItem {
  id: string;
  category: LegalDocumentCategory;
  title: string;
  documentNumber: string | null;
  issuer: string | null;
  issuedAt: string | null;
  expiresAt: string | null;
  fileId: string | null;
  fileName: string | null;
  fileMimeType: string | null;
  fileSizeBytes: number | null;
  notes: string | null;
  expiryStatus: LegalExpiryStatus;
  daysRemaining: number | null;
}

export interface BoardPeriodItem {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  status: BoardPeriodStatus;
  decreeDocumentId: string | null;
  decreeTitle: string | null;
  decreeNumber: string | null;
}

export interface LegalDocOption {
  id: string;
  title: string;
  documentNumber: string | null;
  category: LegalDocumentCategory;
}

export interface BudgetItem {
  id: string;
  workProgramId: string;
  label: string;
  quantity: number;
  unit: string;
  unitPrice: number;
  totalPrice: number;
  notes: string | null;
}

export interface WorkProgramItem {
  id: string;
  boardPeriodId: string;
  periodName: string;
  periodStatus: BoardPeriodStatus;
  departmentId: string;
  departmentName: string;
  title: string;
  description: string | null;
  targetOutput: string | null;
  startDate: string | null;
  endDate: string | null;
  budgetAmount: number;
  realizedAmount: number;
  progressPct: number;
  status: WorkProgramStatus;
  revisionNote: string | null;
  isPublic: boolean;
  createdByName: string | null;
  approvedByName: string | null;
  budgetItems: BudgetItem[];
}

export interface DepartmentItem {
  id: string;
  name: string;
  code: string | null;
  description: string | null;
  tupoksi: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface PeriodOption {
  id: string;
  name: string;
  status: BoardPeriodStatus;
  startDate: string;
  endDate: string;
}

export interface CommitteePositionItem {
  id: string;
  boardPeriodId: string;
  departmentId: string | null;
  departmentName: string | null;
  userId: string | null;
  linkedUserName: string | null;
  linkedUserEmail: string | null;
  fullName: string;
  positionTitle: string;
  phone: string | null;
  isPublic: boolean;
  sortOrder: number;
}

export interface ActiveMemberOption {
  userId: string;
  name: string;
  email: string;
}
