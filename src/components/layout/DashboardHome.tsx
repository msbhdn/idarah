import { Link } from "@tanstack/react-router";
import { Building2, CheckCircle2, Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { MosqueRole } from "@/db/schema/core";
import { hasPermission, ROLE_LABELS } from "@/lib/rbac";

export function DashboardHome({
  mode,
  mosque,
  role,
}: {
  mode: "saas" | "self-host";
  mosque: { id: string; name: string; slug: string };
  role: MosqueRole;
}) {
  const pengurusPath =
    mode === "saas"
      ? `/app/${mosque.slug}/pengaturan/pengurus`
      : "/app/pengaturan/pengurus";

  const canReadUsers = hasPermission(role, "users:read");

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">
          Selamat Datang di {mosque.name}
        </h2>
        <p className="text-sm text-muted-foreground">
          Anda masuk sebagai <strong>{ROLE_LABELS[role]}</strong>. Fondasi Fase 0
          (autentikasi, isolasi tenant, RBAC, audit log, dan storage) sudah aktif.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Status Fondasi</CardDescription>
            <CardTitle className="flex items-center gap-2 text-base">
              <CheckCircle2 className="h-4 w-4 text-primary" />
              <span>Fase 0 Aktif</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Multi-tenancy, RBAC 5 peran, audit log append-only, dan StorageAdapter
            siap digunakan.
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Mode Aplikasi</CardDescription>
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="h-4 w-4 text-primary" />
              <span>{mode === "saas" ? "SaaS (Multi-Masjid)" : "Self-Host"}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="text-xs text-muted-foreground">
            Slug masjid: <code className="font-mono">{mosque.slug}</code>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Manajemen Pengurus</CardDescription>
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="h-4 w-4 text-primary" />
              <span>Tanpa Wajib SMTP</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Tambah pengurus lewat Link Undangan WhatsApp atau akun password
              sementara.
            </p>
            {canReadUsers ? (
              <Button asChild size="sm" variant="outline">
                <Link to={pengurusPath}>Kelola Pengurus</Link>
              </Button>
            ) : (
              <Badge variant="outline">Khusus Admin/Ketua &amp; Pengawas</Badge>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Roadmap Modul Berikutnya</CardTitle>
          <CardDescription>
            Seeding awal (7 pos dana ISAK 35, 11 kategori transaksi, 7 tag jamaah)
            telah dibuat otomatis untuk masjid ini.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-sm">
          {[
            { phase: "Fase 1", title: "Kelembagaan & Proker" },
            { phase: "Fase 2", title: "Keuangan & Publik Inti" },
            { phase: "Fase 3", title: "Administrasi & Arsip" },
            { phase: "Fase 4", title: "Pengawasan & Evaluasi" },
          ].map((item) => (
            <div
              key={item.phase}
              className="rounded-md border p-3 bg-muted/30 space-y-1"
            >
              <Badge variant="outline">{item.phase}</Badge>
              <div className="font-medium">{item.title}</div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
