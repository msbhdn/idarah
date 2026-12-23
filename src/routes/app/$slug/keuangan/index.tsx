import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/app/$slug/keuangan/")({
  beforeLoad: ({ context, params }) => {
    if (context.active.role === "SEKRETARIS") {
      throw redirect({ to: "/app/$slug/keuangan/laporan", params: { slug: params.slug } });
    }
    throw redirect({ to: "/app/$slug/keuangan/transaksi", params: { slug: params.slug } });
  },
});
