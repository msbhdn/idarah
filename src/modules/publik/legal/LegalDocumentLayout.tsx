import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { PublicBrand, PublicFooter } from "@/components/layout/PublicChrome";
import { ModeToggle } from "@/components/mode-toggle";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const LEGAL_NAV_ITEMS = [
  { to: "/terms" as const, id: "terms" as const, label: "Syarat & Ketentuan" },
  { to: "/privacy" as const, id: "privacy" as const, label: "Kebijakan Privasi" },
];

/** Shared editorial layout for Idarah legal documents (/terms and /privacy). */
export function LegalDocumentLayout({
  activeDoc,
  title,
  subtitle,
  lastUpdated,
  children,
}: {
  activeDoc: "terms" | "privacy";
  title: string;
  subtitle: string;
  lastUpdated: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-svh flex-col bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <PublicBrand />
          <nav
            aria-label="Dokumen hukum"
            className="hidden items-center gap-6 text-sm font-medium sm:flex"
          >
            {LEGAL_NAV_ITEMS.map((item) => {
              const isActive = item.id === activeDoc;
              return (
                <Link
                  key={item.id}
                  to={item.to}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "transition-colors",
                    isActive ? "text-foreground" : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
          <div className="flex items-center gap-2">
            <ModeToggle />
            <Button
              render={<Link to="/" />}
              nativeButton={false}
              variant="outline"
              size="sm"
              className="rounded-full"
            >
              Beranda
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6 sm:py-16">
        <div className="mb-10 space-y-3 border-b border-border pb-8">
          <p className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
            Dokumen Hukum
          </p>
          <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">{title}</h1>
          <p className="text-base text-muted-foreground">{subtitle}</p>
          <p className="text-xs text-muted-foreground">Terakhir diperbarui: {lastUpdated}</p>
        </div>

        <nav aria-label="Pilih dokumen hukum" className="mb-8 flex flex-wrap gap-2 sm:hidden">
          {LEGAL_NAV_ITEMS.map((item) => {
            const isActive = item.id === activeDoc;
            return (
              <Button
                key={item.id}
                render={<Link to={item.to} />}
                nativeButton={false}
                variant={isActive ? "default" : "outline"}
                size="sm"
                className="rounded-full"
                aria-current={isActive ? "page" : undefined}
              >
                {item.label}
              </Button>
            );
          })}
        </nav>

        <article className="space-y-8 text-sm leading-relaxed text-foreground/90 sm:text-[15px] [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:text-foreground [&_p+p]:mt-3 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5 [&_ul]:text-muted-foreground">
          {children}
        </article>
      </main>

      <PublicFooter />
    </div>
  );
}
