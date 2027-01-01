import type { MosqueRole } from "@/db/schema/core";

export interface PengurusDepartmentItem {
  id: string;
  name: string;
}

export interface PengurusMemberItem {
  memberId: string;
  userId: string;
  name: string;
  email: string;
  image: string | null;
  role: MosqueRole;
  departmentId: string | null;
  departmentName: string | null;
  isActive: boolean;
  mustChangePassword: boolean;
  joinedAt: string | Date;
}

export interface PengurusInvitationItem {
  id: string;
  role: MosqueRole;
  departmentId: string | null;
  departmentName: string | null;
  email: string | null;
  expiresAt: string | Date;
  createdAt: string | Date;
  invitedByName: string;
}

export interface PengurusPendingDirectItem {
  id: string;
  name: string;
  email: string;
  role: MosqueRole;
  departmentId: string | null;
  departmentName: string | null;
  resendCount: number;
  maxResends: number;
  lastSentAt: string | Date;
  expiresAt: string | Date;
  createdAt: string | Date;
}

export interface PengurusPageProps {
  slug?: string;
  mode: "saas" | "self-host";
  mosque: { id: string; name: string; slug: string };
  canManage: boolean;
  currentUserId: string;
  departments: PengurusDepartmentItem[];
  members: PengurusMemberItem[];
  invitations: PengurusInvitationItem[];
  pendingDirectAccounts: PengurusPendingDirectItem[];
}
