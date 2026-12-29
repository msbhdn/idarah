import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Building2, Mail, MapPin, Menu, Phone, ShieldCheck, X } from "lucide-react";
import { PublicFooter } from "@/components/layout/PublicChrome";
import { ModeToggle } from "@/components/mode-toggle";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
  const [menuOpen, setMenuOpen] = useState(false);

  const hasFinance = Boolean(
    finance.fundBalances || finance.verificationBadge || finance.recentTransactions
  );

  const navItems = [
    ...(hasFinance ? [{ href: "#keuangan", label: "Keuangan" }] : []),
    { href: "#pengurus", label: "Pengurus" },
    { href: "#proker", label: "Program Kerja" },
  ];

  const authTo = isLoggedIn ? "/app" : "/login";
  const authLabel = isLoggedIn ? "Buka Dashboard" : "Masuk Pengurus";

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-2.5 min-w-0">
            {mosque.logoUrl ? (
              <img
                src={mosque.logoUrl}
                alt={`Logo ${mosque.name}`}
                className="size-8 rounded-lg object-cover border border-border shrink-0"
              />
            ) : (
              <span className="size-8 rounded-lg border border-secondary/50 bg-secondary/25 text-foreground flex items-center justify-center shrink-0">
                <Building2 className="size-4" aria-hidden="true" />
              </span>
            )}
            <span className="truncate font-semibold tracking-tight">{mosque.name}</span>
          </div>

          <nav
            aria-label="Navigasi halaman masjid"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-muted-foreground"
          >
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="transition-colors hover:text-foreground whitespace-nowrap"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <ModeToggle />
            <Button
              render={<Link to={authTo} />}
              nativeButton={false}
              size="sm"
              variant="outline"
              className="hidden sm:inline-flex rounded-full px-4"
            >
              {authLabel}
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="md:hidden"
              aria-expanded={menuOpen}
              aria-controls="mosque-mobile-menu"
              aria-label="Toggle menu"
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              {menuOpen ? (
                <X className="size-5" aria-hidden="true" />
              ) : (
                <Menu className="size-5" aria-hidden="true" />
              )}
            </Button>
          </div>
        </div>

        {menuOpen && (
          <div id="mosque-mobile-menu" className="md:hidden border-t border-border bg-background">
            <nav
              aria-label="Navigasi seluler"
              className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-4 py-4 sm:px-6"
            >
              {navItems.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  {item.label}
                </a>
              ))}
              <div className="mt-3 border-t border-border pt-3 sm:hidden">
                <Button
                  render={<Link to={authTo} />}
                  nativeButton={false}
                  variant="outline"
                  className="w-full rounded-full"
                  onClick={() => setMenuOpen(false)}
                >
                  {authLabel}
                </Button>
              </div>
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1">
        <section className="bg-background">
          <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
            <Badge variant="secondary" className="rounded-full">
              Halaman Publik Transparan
            </Badge>

            <div className="mt-5 flex items-start gap-5">
              {mosque.logoUrl && (
                <img
                  src={mosque.logoUrl}
                  alt={`Logo ${mosque.name}`}
                  className="size-16 sm:size-20 rounded-2xl object-cover border border-border hidden sm:block shrink-0"
                />
              )}
              <div className="min-w-0 space-y-3">
                <h1 className="text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-tight text-balance">
                  {mosque.name}
                </h1>
                <p className="flex items-start gap-2 text-base text-muted-foreground">
                  <MapPin className="size-4 mt-1 shrink-0" aria-hidden="true" />
                  <span>
                    {mosque.address || "Profil publik masjid dikelola oleh pengurus DKM."}
                  </span>
                </p>
                {(mosque.phone || mosque.email) && (
                  <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground pt-1">
                    {mosque.phone && (
                      <span className="inline-flex items-center gap-1.5">
                        <Phone className="size-4 shrink-0" aria-hidden="true" />
                        {mosque.phone}
                      </span>
                    )}
                    {mosque.email && (
                      <span className="inline-flex items-center gap-1.5">
                        <Mail className="size-4 shrink-0" aria-hidden="true" />
                        {mosque.email}
                      </span>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>

        <PublicFinanceSection finance={finance} />

        <PublicCommitteeSection activePeriod={activePeriod} committee={committee} />

        <PublicProkerSection workPrograms={workPrograms} />
      </main>

      <PublicFooter
        note={
          <div className="flex items-start gap-2">
            <ShieldCheck
              className="size-4 text-primary dark:text-secondary shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <p>
              Demi privasi dan keamanan jamaah, Data Jamaah, Arsip Surat, Dokumen Legalitas privat,
              Audit Log, dan Temuan Internal tidak pernah ditampilkan di halaman publik.
            </p>
          </div>
        }
        leftSlot={
          <span className="text-sm font-medium text-muted-foreground">Dikelola dengan Idarah</span>
        }
        extraLinks={
          data.mode === "saas" ? (
            <Link to="/" className="hover:text-foreground transition-colors">
              Idarah
            </Link>
          ) : undefined
        }
        showLegalLinks={true}
      />
    </div>
  );
}
