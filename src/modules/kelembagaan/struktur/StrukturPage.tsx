import { useState } from "react";
import { Separator } from "@/components/ui/separator";
import type {
  ActiveMemberOption,
  CommitteePositionItem,
  DepartmentItem,
  PeriodOption,
} from "@/types/kelembagaan";
import { DepartmentFormDialog } from "./DepartmentFormDialog";
import { DepartmentSection } from "./DepartmentSection";
import { PositionFormDialog } from "./PositionFormDialog";
import { PositionSection } from "./PositionSection";

export function StrukturPage({
  slug,
  canEdit,
  departments,
  periods,
  selectedPeriodId,
  positions,
  activeMembers,
}: {
  slug?: string;
  canEdit: boolean;
  departments: DepartmentItem[];
  periods: PeriodOption[];
  selectedPeriodId: string | null;
  positions: CommitteePositionItem[];
  activeMembers: ActiveMemberOption[];
}) {
  const [deptOpen, setDeptOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<DepartmentItem | null>(null);

  const [posOpen, setPosOpen] = useState(false);
  const [editingPos, setEditingPos] = useState<CommitteePositionItem | null>(null);

  const selectedPeriod = periods.find((p) => p.id === selectedPeriodId) ?? null;
  const canEditSelectedPeriod =
    canEdit && selectedPeriod !== null && selectedPeriod.status !== "ARCHIVED";

  function openCreateDept() {
    setEditingDept(null);
    setDeptOpen(true);
  }

  function openEditDept(dept: DepartmentItem) {
    setEditingDept(dept);
    setDeptOpen(true);
  }

  function openCreatePos() {
    setEditingPos(null);
    setPosOpen(true);
  }

  function openEditPos(pos: CommitteePositionItem) {
    setEditingPos(pos);
    setPosOpen(true);
  }

  return (
    <div className="flex flex-col gap-8">
      <DepartmentSection
        departments={departments}
        canEdit={canEdit}
        onCreate={openCreateDept}
        onEdit={openEditDept}
      />

      <Separator />

      <PositionSection
        slug={slug}
        periods={periods}
        selectedPeriod={selectedPeriod}
        positions={positions}
        canEditSelectedPeriod={canEditSelectedPeriod}
        onCreate={openCreatePos}
        onEdit={openEditPos}
      />

      <DepartmentFormDialog
        open={deptOpen}
        onOpenChange={setDeptOpen}
        slug={slug}
        editing={editingDept}
        defaultSortOrder={departments.length}
      />

      <PositionFormDialog
        open={posOpen}
        onOpenChange={setPosOpen}
        slug={slug}
        editing={editingPos}
        selectedPeriod={selectedPeriod}
        departments={departments}
        activeMembers={activeMembers}
        defaultSortOrder={positions.length}
      />
    </div>
  );
}
