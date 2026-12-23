import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/app/keuangan/")({
  beforeLoad: ({ context }) => {
    if (context.active.role === "SEKRETARIS") {
      throw redirect({ to: "/app/keuangan/laporan" });
    }
    throw redirect({ to: "/app/keuangan/transaksi" });
  },
});
