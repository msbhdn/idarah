import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronDown, List } from "lucide-react";
import { PublicBrand, PublicFooter } from "@/components/layout/PublicChrome";
import { ModeToggle } from "@/components/mode-toggle";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { formatLegalVersion, type LegalSection } from "./LegalMarkdown";

const LEGAL_NAV_ITEMS = [
  { to: "/terms" as const, id: "terms" as const, label: "Syarat & Ketentuan" },
  { to: "/privacy" as const, id: "privacy" as const, label: "Kebijakan Privasi" },
];

/** Shared editorial layout for Idarah legal documents (/terms and /privacy). */
export function LegalDocumentLayout({
  activeDoc,
  title,
  subtitle,
  version,
  sections,
  children,
}: {
  activeDoc: "terms" | "privacy";
  title: string;
  subtitle: string;
  version?: string;
  sections?: readonly Pick<LegalSection, "id" | "heading">[];
  children: ReactNode;
}) {
  const formattedVersion = version ? formatLegalVersion(version) : "";
  const tocItems = (sections ?? []).filter((section): section is { id: string; heading: string } =>
    Boolean(section.heading)
  );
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
                    isActive
                      ? "text-foreground underline decoration-secondary decoration-2 underline-offset-8"
                      : "text-muted-foreground hover:text-foreground"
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
          <h1 className="text-3xl font-bold tracking-tight text-balance sm:text-4xl">{title}</h1>
          <p className="text-base text-muted-foreground">{subtitle}</p>
          {formattedVersion && <p className="text-xs text-muted-foreground">{formattedVersion}</p>}
        </div>

        <nav aria-label="Pilih dokumen hukum" className="mb-8 flex flex-wrap gap-2 sm:hidden">
          {LEGAL_NAV_ITEMS.map((item) => {
            const isActive = item.id === activeDoc;
            return (
              <Button
                key={item.id}
                render={<Link to={item.to} />}
                nativeButton={false}
                variant={isActive ? "secondary" : "outline"}
                size="sm"
                className="rounded-full"
                aria-current={isActive ? "page" : undefined}
              >
                {item.label}
              </Button>
            );
          })}
        </nav>

        {tocItems.length > 0 && (
          <details className="group mb-10 rounded-xl border border-border bg-muted/30">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-xl px-4 py-3 text-sm font-medium text-foreground transition-colors hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden">
              <span className="inline-flex items-center gap-2">
                <List className="size-4 text-muted-foreground" aria-hidden="true" />
                <span>Isi dokumen</span>
                <span className="text-xs font-normal text-muted-foreground">
                  ({tocItems.length} bagian)
                </span>
              </span>
              <ChevronDown
                className="size-4 shrink-0 text-muted-foreground transition-transform duration-200 group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <nav aria-label="Isi dokumen" className="border-t border-border px-4 py-3">
              <ol className="-mb-1 list-none text-sm md:columns-2 md:gap-x-4">
                {tocItems.map((item) => (
                  <li key={item.id} className="break-inside-avoid pb-1">
                    <a
                      href={`#${item.id}`}
                      className="block py-1.5 text-muted-foreground transition-colors hover:underline hover:text-foreground"
                    >
                      {item.heading}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          </details>
        )}

        <article className="space-y-8 text-sm leading-relaxed text-foreground/90 sm:text-[15px] [&_code]:rounded [&_code]:bg-muted [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-[0.875em] [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:tracking-tight [&_h2]:text-foreground [&_h3]:mt-4 [&_h3]:mb-1.5 [&_h3]:font-semibold [&_ol]:mt-2 [&_ol]:list-decimal [&_ol]:space-y-1.5 [&_ol]:pl-5 [&_ol]:text-muted-foreground [&_p+p]:mt-3 [&_ul]:mt-2 [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5 [&_ul]:text-muted-foreground">
          {children}
        </article>
      </main>

      <PublicFooter />
    </div>
  );
}
