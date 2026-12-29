import { Link } from "@tanstack/react-router";
import { Building2, Mail, MapPin, Phone, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PublicCommitteeSection } from "./PublicCommitteeSection";
import { PublicFinanceSection } from "./PublicFinanceSection";
import { PublicProkerSection } from "./PublicProkerSection";
import type { PublicMosquePageData } from "./server";

export function PublicMosquePage({
  data,
  isLoggedIn = false,
}: {
  data: PublicMosquePageData;
  isLoggedIn?: boolean;
}) {
  const { mosque, activePeriod, committee, finance, workPrograms } = data;

  return (
    <div className="min-h-screen bg-muted/30 flex flex-col">
      <header className="border-b bg-card sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0 font-semibold">
            {mosque.logoUrl ? (
              <img
                src={mosque.logoUrl}
                alt={`Logo ${mosque.name}`}
                className="size-8 rounded-md object-cover border shrink-0"
              />
            ) : (
              <Building2 className="size-5 text-primary shrink-0" />
            )}
            <span className="truncate">{mosque.name}</span>
          </div>
          <Button
            render={<Link to={isLoggedIn ? "/app" : "/login"} />}
            nativeButton={false}
            size="sm"
            variant="outline"
            className="shrink-0"
          >
            {isLoggedIn ? "Buka Dashboard" : "Login Pengurus"}
          </Button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8 sm:py-10 flex flex-col gap-8 w-full flex-1">
        <Card>
          <CardHeader className="space-y-3">
            <Badge variant="secondary" className="w-fit">
              Halaman Publik Transparan
            </Badge>
            <div className="flex items-start gap-4">
              {mosque.logoUrl && (
                <img
                  src={mosque.logoUrl}
                  alt={`Logo ${mosque.name}`}
                  className="size-16 rounded-lg object-cover border hidden sm:block shrink-0"
                />
              )}
              <div className="space-y-1.5 min-w-0">
                <CardTitle className="text-2xl sm:text-3xl tracking-tight">{mosque.name}</CardTitle>
                <CardDescription className="flex items-start gap-1.5 text-sm">
                  <MapPin className="size-4 mt-0.5 shrink-0" />
                  <span>
                    {mosque.address || "Profil publik masjid dikelola oleh pengurus DKM."}
                  </span>
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          {(mosque.phone || mosque.email) && (
            <CardContent className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground pt-0">
              {mosque.phone && (
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="size-4" />
                  {mosque.phone}
                </span>
              )}
              {mosque.email && (
                <span className="inline-flex items-center gap-1.5">
                  <Mail className="size-4" />
                  {mosque.email}
                </span>
              )}
            </CardContent>
          )}
        </Card>

        <PublicFinanceSection finance={finance} />

        <PublicCommitteeSection activePeriod={activePeriod} committee={committee} />

        <PublicProkerSection workPrograms={workPrograms} />
      </main>

      <footer className="border-t bg-card mt-8">
        <div className="max-w-5xl mx-auto px-4 py-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-xs text-muted-foreground">
          <div className="flex items-start gap-2">
            <ShieldCheck className="size-4 text-primary shrink-0 mt-0.5" />
            <p>
              Demi privasi dan keamanan jamaah, Data Jamaah, Arsip Surat, Dokumen Legalitas privat,
              Audit Log, dan Temuan Internal tidak pernah ditampilkan di halaman publik.
            </p>
          </div>
          <span className="shrink-0">Dikelola dengan Idarah</span>
        </div>
      </footer>
    </div>
  );
}
