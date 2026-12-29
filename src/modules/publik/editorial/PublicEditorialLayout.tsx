import type { ReactNode } from "react";
import { Link, type LinkProps } from "@tanstack/react-router";
import { PublicBrand, PublicFooter } from "@/components/layout/PublicChrome";
import { ModeToggle } from "@/components/mode-toggle";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export interface PublicEditorialNavItem {
  to: NonNullable<LinkProps["to"]>;
  id: string;
  label: string;
}

/** Shell editorial publik yang dapat dipakai ulang untuk halaman informasi seperti /about dan /donate. */
export function PublicEditorialLayout({
  title,
  subtitle,
  navItems,
  activeNavId,
  navAriaLabel = "Navigasi halaman",
  children,
}: {
  title: string;
  subtitle?: string;
  navItems?: readonly PublicEditorialNavItem[];
  activeNavId?: string;
  navAriaLabel?: string;
  children: ReactNode;
}) {
  const hasNav = Boolean(navItems && navItems.length > 0);

  return (
    <div className="flex min-h-svh flex-col bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <PublicBrand />
          {hasNav && (
            <nav
              aria-label={navAriaLabel}
              className="hidden items-center gap-6 text-sm font-medium sm:flex"
            >
              {navItems?.map((item) => {
                const isActive = item.id === activeNavId;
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
          )}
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
          {subtitle && <p className="text-base text-muted-foreground">{subtitle}</p>}
        </div>

        {hasNav && (
          <nav
            aria-label={`Pilih ${navAriaLabel.toLowerCase()}`}
            className="mb-8 flex flex-wrap gap-2 sm:hidden"
          >
            {navItems?.map((item) => {
              const isActive = item.id === activeNavId;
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
        )}

        <div className="space-y-8">{children}</div>
      </main>

      <PublicFooter />
    </div>
  );
}
