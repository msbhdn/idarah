import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useServerAction } from "@/hooks/use-server-action";
import type { BoardPeriodItem } from "@/types/kelembagaan";
import { transitionBoardPeriodFn } from "../server";

export type PeriodeTransitionTarget = {
  period: BoardPeriodItem;
  toStatus: "ACTIVE" | "ARCHIVED";
};

export function PeriodeTransitionDialog({
  target,
  slug,
  onClose,
}: {
  target: PeriodeTransitionTarget | null;
  slug?: string;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={target !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {target?.toStatus === "ACTIVE"
              ? "Aktifkan Periode Kepengurusan?"
              : "Arsipkan Periode Kepengurusan?"}
          </DialogTitle>
          <DialogDescription>
            {target?.toStatus === "ACTIVE"
              ? `Periode "${target.period.name}" akan menjadi periode aktif tunggal masjid ini.`
              : `Periode "${target?.period.name}" akan diarsipkan secara permanen dan tidak dapat diubah lagi.`}
          </DialogDescription>
        </DialogHeader>
        {target && (
          <PeriodeTransitionBody
            key={`${target.period.id}-${target.toStatus}`}
            target={target}
            slug={slug}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function PeriodeTransitionBody({
  target,
  slug,
  onClose,
}: {
  target: PeriodeTransitionTarget;
  slug?: string;
  onClose: () => void;
}) {
  const { busy, error, run } = useServerAction();

  async function handleConfirm() {
    const res = await run(
      () =>
        transitionBoardPeriodFn({
          data: {
            slug,
            id: target.period.id,
            toStatus: target.toStatus,
          },
        }),
      { fallbackError: "Gagal mengubah status periode." }
    );
    if (res.ok) onClose();
  }

  return (
    <div className="flex flex-col gap-4">
      {error && <Alert variant="destructive">{error}</Alert>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button disabled={busy} onClick={() => void handleConfirm()}>
          {busy ? "Memproses..." : target.toStatus === "ACTIVE" ? "Ya, Aktifkan" : "Ya, Arsipkan"}
        </Button>
      </div>
    </div>
  );
}
