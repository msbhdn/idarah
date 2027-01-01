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
import type { PengurusMemberItem } from "@/types/pengurus";
import type { CredentialResult } from "./CredentialResultDialog";
import { resetMemberPasswordFn, updateMemberRoleOrStatusFn } from "./server";

export function ResetPasswordConfirmDialog({
  target,
  slug,
  onClose,
  onResult,
}: {
  target: PengurusMemberItem | null;
  slug?: string;
  onClose: () => void;
  onResult: (result: CredentialResult) => void;
}) {
  const { busy, run } = useServerAction();

  async function handleConfirm() {
    if (!target) return;

    const res = await run(
      () =>
        resetMemberPasswordFn({
          data: { slug, memberId: target.memberId },
        }),
      { fallbackError: "Gagal mereset password." }
    );

    if (res.ok) {
      toast.add({
        type: "success",
        title: "Password sementara dibuat",
        description: `Password sementara baru untuk ${res.data.name} berhasil dibuat.`,
      });
      onClose();
      onResult({
        title: "Password Sementara Baru",
        name: res.data.name,
        email: res.data.email,
        temporaryPassword: res.data.temporaryPassword,
      });
      return;
    }

    toast.add({
      type: "error",
      title: "Gagal mereset password",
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
          <AlertDialogTitle>Reset Password Pengurus</AlertDialogTitle>
          <AlertDialogDescription>
            {target
              ? `Password sementara baru akan dibuat untuk ${target.name} (${target.email}) dan seluruh sesi login aktif pengguna ini akan dicabut.`
              : ""}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy} className="px-4">
            Batal
          </AlertDialogCancel>
          <AlertDialogAction disabled={busy} className="px-4" onClick={() => void handleConfirm()}>
            {busy && <Spinner data-icon="inline-start" />}
            <span>{busy ? "Mereset..." : "Reset Password"}</span>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function ToggleMemberStatusDialog({
  target,
  slug,
  onClose,
}: {
  target: PengurusMemberItem | null;
  slug?: string;
  onClose: () => void;
}) {
  const { busy, run } = useServerAction();
  const isDeactivating = target?.isActive ?? false;

  async function handleConfirm() {
    if (!target) return;

    const nextActive = !target.isActive;
    const res = await run(
      () =>
        updateMemberRoleOrStatusFn({
          data: {
            slug,
            memberId: target.memberId,
            role: target.role,
            departmentId: target.departmentId,
            isActive: nextActive,
          },
        }),
      {
        fallbackError: target.isActive
          ? "Gagal menonaktifkan pengurus."
          : "Gagal mengaktifkan pengurus.",
      }
    );

    if (res.ok) {
      toast.add({
        type: "success",
        title: nextActive ? "Pengurus diaktifkan" : "Pengurus dinonaktifkan",
        description: nextActive
          ? `${target.name} kini aktif dan dapat mengakses masjid ini.`
          : `${target.name} telah dinonaktifkan dari masjid ini.`,
      });
      onClose();
      return;
    }

    toast.add({
      type: "error",
      title: target.isActive ? "Gagal menonaktifkan pengurus" : "Gagal mengaktifkan pengurus",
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
            {isDeactivating ? "Nonaktifkan Pengurus" : "Aktifkan Pengurus"}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {target
              ? isDeactivating
                ? `${target.name} (${target.email}) tidak akan lagi dapat mengakses masjid ini.`
                : `${target.name} (${target.email}) akan dapat mengakses masjid ini kembali.`
              : ""}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy} className="px-4">
            Batal
          </AlertDialogCancel>
          <AlertDialogAction
            variant={isDeactivating ? "destructive" : "default"}
            disabled={busy}
            className="px-4"
            onClick={() => void handleConfirm()}
          >
            {busy && <Spinner data-icon="inline-start" />}
            <span>{busy ? "Memproses..." : isDeactivating ? "Nonaktifkan" : "Aktifkan"}</span>
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
