import { Link } from "@tanstack/react-router";
import { AlertTriangle, Calendar, CheckCircle2, ClipboardList, Users, Wallet } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { MosqueRole } from "@/db/schema/core";
import type { LegalDocumentCategory, WorkProgramStatus } from "@/db/schema/kelembagaan";
import { formatRupiah } from "@/lib/format";
import { hasPermission, ROLE_LABELS } from "@/lib/rbac";
import { LEGAL_CATEGORY_LABELS, type LegalExpiryStatus } from "@/modules/kelembagaan/rules";

export interface DashboardOverviewData {
  activePeriod: {
    id: string;
    name: string;
    startDate: string;
    endDate: string;
  } | null;
  activeDepartmentCount: number;
  legalAlerts: {
    expiredCount: number;
    expiringSoonCount: number;
    items: Array<{
      id: string;
      title: string;
      category: LegalDocumentCategory;
      expiresAt: string;
      status: LegalExpiryStatus;
      daysRemaining: number;
    }>;
  };
  programCounts: Record<WorkProgramStatus, number>;
  isDepartmentScoped: boolean;
  financeSummary: {
    totalBalance: number;
    unrestrictedBalance: number;
    restrictedBalance: number;
    unverifiedCount: number;
    needsClarificationCount: number;
    canViewTransactions: boolean;
  } | null;
}

export function DashboardHome({
  mode,
  mosque,
  role,
  overview,
}: {
  mode: "saas" | "self-host";
  mosque: { id: string; name: string; slug: string };
  role: MosqueRole;
  overview: DashboardOverviewData;
}) {
  const basePath = mode === "saas" ? `/app/${mosque.slug}` : "/app";
  const pengurusPath = `${basePath}/pengaturan/pengurus`;
  const periodePath = `${basePath}/kelembagaan/periode`;
  const legalitasPath = `${basePath}/kelembagaan/legalitas`;
  const prokerPath = `${basePath}/kelembagaan/proker`;
  const financePath = overview.financeSummary?.canViewTransactions
    ? `${basePath}/keuangan/transaksi`
    : `${basePath}/keuangan/dana`;

  const canReadUsers = hasPermission(role, "users:read");
  const totalPrograms = Object.values(overview.programCounts).reduce((a, b) => a + b, 0);
  const activeAlertCount =
    overview.legalAlerts.expiredCount + overview.legalAlerts.expiringSoonCount;
  const financeSummary = overview.financeSummary;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Selamat Datang di {mosque.name}</h2>
        <p className="text-sm text-muted-foreground">
          Anda masuk sebagai <strong>{ROLE_LABELS[role]}</strong>. Fondasi Fase 0, Modul 1
          (Perencanaan &amp; Kelembagaan), serta Modul 3 (Keuangan &amp; Publik Inti) sudah aktif.
        </p>
      </div>

      {activeAlertCount > 0 && (
        <Alert variant={overview.legalAlerts.expiredCount > 0 ? "destructive" : "default"}>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 mt-0.5 shrink-0" />
              <div>
                <p className="font-medium text-sm">
                  Peringatan Dokumen Legalitas: {overview.legalAlerts.expiredCount} kedaluwarsa,{" "}
                  {overview.legalAlerts.expiringSoonCount} segera berakhir (&le; 60 hari).
                </p>
                <p className="text-xs opacity-90">
                  {overview.legalAlerts.items
                    .map(
                      (it) =>
                        `${it.title} (${LEGAL_CATEGORY_LABELS[it.category]}: ${
                          it.daysRemaining < 0
                            ? `lewat ${Math.abs(it.daysRemaining)} hari`
                            : `${it.daysRemaining} hari lagi`
                        })`
                    )
                    .join(" · ")}
                </p>
              </div>
            </div>
            <Button
              render={<Link to={legalitasPath} />}
              nativeButton={false}
              size="sm"
              variant="outline"
              className="shrink-0"
            >
              Lihat Legalitas
            </Button>
          </div>
        </Alert>
      )}

      {financeSummary && (
        <div className="flex flex-col gap-4 rounded-2xl border border-secondary/60 bg-secondary/15 px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-medium text-foreground">
              <Wallet
                className="size-4 shrink-0 text-primary dark:text-secondary"
                aria-hidden="true"
              />
              <span>Total Saldo Keuangan</span>
            </div>
            <p className="text-xs text-muted-foreground tabular-nums">
              Tidak Terikat: {formatRupiah(financeSummary.unrestrictedBalance)} · Terikat:{" "}
              {formatRupiah(financeSummary.restrictedBalance)}
            </p>
            {financeSummary.canViewTransactions &&
              (financeSummary.unverifiedCount > 0 ||
                financeSummary.needsClarificationCount > 0) && (
                <p className="text-xs text-muted-foreground tabular-nums">
                  {financeSummary.unverifiedCount} belum diverifikasi ·{" "}
                  {financeSummary.needsClarificationCount} perlu klarifikasi
                </p>
              )}
          </div>
          <div className="flex flex-col gap-2 sm:items-end">
            <p className="text-2xl font-bold tracking-tight tabular-nums sm:text-3xl">
              {formatRupiah(financeSummary.totalBalance)}
            </p>
            <Button
              render={<Link to={financePath} />}
              nativeButton={false}
              size="sm"
              variant="outline"
              className="w-fit bg-background/80"
            >
              Buka Keuangan
            </Button>
          </div>
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Periode Aktif</CardDescription>
            <CardTitle className="flex items-center gap-2 text-base">
              <Calendar className="size-4 text-primary dark:text-secondary" aria-hidden="true" />
              <span>{overview.activePeriod ? overview.activePeriod.name : "Belum Diatur"}</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs text-muted-foreground tabular-nums">
              {overview.activeDepartmentCount} bidang aktif terdaftar.
            </p>
            <Button
              render={<Link to={periodePath} />}
              nativeButton={false}
              size="sm"
              variant="outline"
            >
              Kelola Periode
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>
              {overview.isDepartmentScoped ? "Program Kerja Bidang Anda" : "Program Kerja (Proker)"}
            </CardDescription>
            <CardTitle className="flex items-center gap-2 text-base tabular-nums">
              <ClipboardList
                className="size-4 text-primary dark:text-secondary"
                aria-hidden="true"
              />
              <span>{totalPrograms} Program</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs text-muted-foreground tabular-nums">
              {overview.programCounts.SUBMITTED} diajukan · {overview.programCounts.IN_PROGRESS}{" "}
              berjalan · {overview.programCounts.COMPLETED} selesai.
            </p>
            <Button
              render={<Link to={prokerPath} />}
              nativeButton={false}
              size="sm"
              variant="outline"
            >
              Buka Proker &amp; RAB
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Manajemen Pengurus</CardDescription>
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="size-4 text-primary dark:text-secondary" aria-hidden="true" />
              <span>Tanpa Wajib SMTP</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-xs text-muted-foreground">
              Tambah pengurus lewat Link Undangan WhatsApp atau akun password sementara.
            </p>
            {canReadUsers ? (
              <Button
                render={<Link to={pengurusPath} />}
                nativeButton={false}
                size="sm"
                variant="outline"
              >
                Kelola Pengurus
              </Button>
            ) : (
              <Badge variant="outline">Khusus Admin/Ketua &amp; Pengawas</Badge>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Roadmap Modul</CardTitle>
          <CardDescription>
            Status implementasi modul pada Idarah ({mode === "saas" ? "SaaS" : "Self-Host"}).
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
          {[
            { phase: "Fase 1", title: "Kelembagaan & Proker", active: true, status: "Aktif" },
            {
              phase: "Fase 2",
              title: "Keuangan & Publik Inti",
              active: true,
              status: "Aktif",
            },
            { phase: "Fase 3", title: "Administrasi & Arsip", active: false, status: null },
            { phase: "Fase 4", title: "Pengawasan & Evaluasi", active: false, status: null },
          ].map((item) => (
            <div
              key={item.phase}
              className={`space-y-1.5 rounded-xl border p-3.5 ${
                item.active ? "border-primary/40 bg-primary/5" : "bg-muted/30"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <Badge variant={item.active ? "default" : "outline"}>{item.phase}</Badge>
                {item.active && (
                  <div className="flex items-center gap-1 text-xs font-medium text-primary dark:text-secondary">
                    {item.status && item.status !== "Aktif" && <span>{item.status}</span>}
                    <CheckCircle2
                      className="size-4 text-primary dark:text-secondary"
                      aria-hidden="true"
                    />
                  </div>
                )}
              </div>
              <div className="font-medium">{item.title}</div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
