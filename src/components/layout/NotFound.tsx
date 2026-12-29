import { Link } from "@tanstack/react-router";
import { AuthEditorialShell } from "@/components/layout/PublicChrome";
import { Button } from "@/components/ui/button";

export function NotFoundCard({
  title = "Halaman Tidak Ditemukan",
  description = "Alamat yang Anda tuju tidak tersedia atau sudah dipindahkan.",
}: {
  title?: string;
  description?: string;
}) {
  return (
    <AuthEditorialShell maxWidth="md">
      <div className="flex flex-col items-center gap-4 text-center">
        <p className="rounded-full border border-secondary/60 bg-secondary/20 px-3 py-0.5 font-mono text-xs font-medium uppercase tracking-widest text-foreground">
          404
        </p>
        <h1 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">{title}</h1>
        <p className="max-w-sm text-sm text-muted-foreground">{description}</p>
        <Button
          render={<Link to="/" />}
          nativeButton={false}
          variant="secondary"
          className="mt-2 h-10 rounded-full px-6"
        >
          Kembali ke Beranda
        </Button>
      </div>
    </AuthEditorialShell>
  );
}

export function DefaultNotFound() {
  return <NotFoundCard />;
}
