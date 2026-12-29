import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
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
  const { busy, run } = useServerAction();

  async function handleConfirm() {
    if (!target) return;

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

    if (res.ok) {
      toast.add({
        type: "success",
        title:
          target.toStatus === "ACTIVE"
            ? "Periode kepengurusan diaktifkan"
            : "Periode kepengurusan diarsipkan",
        description:
          target.toStatus === "ACTIVE"
            ? `Periode "${target.period.name}" sekarang menjadi periode aktif.`
            : `Periode "${target.period.name}" telah diarsipkan.`,
      });
      onClose();
      return;
    }

    toast.add({
      type: "error",
      title: "Gagal mengubah status periode",
      description: res.error,
    });
  }

  return (
    <AlertDialog
      open={target !== null}
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {target?.toStatus === "ACTIVE"
              ? "Aktifkan Periode Kepengurusan?"
              : "Arsipkan Periode Kepengurusan?"}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {target?.toStatus === "ACTIVE"
              ? `Periode "${target.period.name}" akan menjadi periode aktif tunggal masjid ini.`
              : `Periode "${target?.period.name}" akan diarsipkan secara permanen dan tidak dapat diubah lagi.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy} className="px-4">
            Batal
          </AlertDialogCancel>
          <AlertDialogAction disabled={busy} className="px-4" onClick={() => void handleConfirm()}>
            {busy && <Spinner data-icon="inline-start" />}
            <span>
              {busy
                ? "Memproses..."
                : target?.toStatus === "ACTIVE"
                  ? "Ya, Aktifkan"
                  : "Ya, Arsipkan"}
            </span>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
