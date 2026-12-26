import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Building2 } from "lucide-react";
import { ModeToggle } from "@/components/mode-toggle";
import { cn } from "@/lib/utils";

/** Compact Idarah brand mark and wordmark for public and authentication pages. */
export function PublicBrand({
  asLink = true,
  className,
}: {
  asLink?: boolean;
  className?: string;
}) {
  const classes = cn(
    "inline-flex items-center gap-2 font-bold text-lg tracking-tight text-foreground whitespace-nowrap",
    className
  );
  const content = (
    <>
      <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
        <Building2 className="size-4" aria-hidden="true" />
      </span>
      <span>Idarah</span>
    </>
  );

  if (!asLink) {
    return <span className={classes}>{content}</span>;
  }

  return (
    <Link to="/" aria-label="Idarah, beranda" className={classes}>
      {content}
    </Link>
  );
}

/** Single-row framed footer with optional note and legal navigation links. */
export function PublicFooter({
  note,
  showLegalLinks = true,
  leftSlot,
  extraLinks,
}: {
  note?: ReactNode;
  showLegalLinks?: boolean;
  leftSlot?: ReactNode;
  extraLinks?: ReactNode;
}) {
  const hasLinks = Boolean(extraLinks) || showLegalLinks;

  return (
    <footer className="border-t border-border bg-background">
      <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
        {note && <div className="mb-6 text-xs text-muted-foreground">{note}</div>}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>{leftSlot ?? <PublicBrand />}</div>
          {hasLinks && (
            <nav
              aria-label="Tautan footer"
              className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-muted-foreground"
            >
              {extraLinks}
              {showLegalLinks && (
                <>
                  <Link to="/terms" className="transition-colors hover:text-foreground">
                    Syarat &amp; Ketentuan
                  </Link>
                  <Link to="/privacy" className="transition-colors hover:text-foreground">
                    Kebijakan Privasi
                  </Link>
                </>
              )}
            </nav>
          )}
        </div>
      </div>
    </footer>
  );
}

/** Two-column split layout for authentication screens with a dot-grid editorial aside. */
export function AuthSplitLayout({
  children,
  aside,
  topRightSlot,
}: {
  children: ReactNode;
  aside: ReactNode;
  topRightSlot?: ReactNode;
}) {
  return (
    <div className="grid min-h-svh bg-background lg:grid-cols-2">
      <div className="flex flex-col px-6 py-6 sm:px-10 lg:px-12">
        <header className="flex items-center justify-between gap-4">
          <PublicBrand />
          <div className="flex items-center gap-2">
            {topRightSlot}
            <ModeToggle />
          </div>
        </header>
        <main className="mx-auto my-auto w-full max-w-md py-10">{children}</main>
      </div>
      <aside className="relative hidden flex-col justify-center overflow-hidden border-l border-border bg-muted/25 bg-dot-grid p-10 lg:flex xl:p-14">
        {aside}
      </aside>
    </div>
  );
}

/** Centered editorial shell for setup, invitation, password change, and not-found screens. */
export function AuthEditorialShell({
  children,
  maxWidth = "md",
  topRightSlot,
  showFooter = false,
}: {
  children: ReactNode;
  maxWidth?: "md" | "lg";
  topRightSlot?: ReactNode;
  showFooter?: boolean;
}) {
  return (
    <div className="flex min-h-svh flex-col bg-background">
      <header className="border-b border-border bg-background">
        <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <PublicBrand />
          <div className="flex items-center gap-2">
            {topRightSlot}
            <ModeToggle />
          </div>
        </div>
      </header>
      <main className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6">
        <div className={cn("w-full", maxWidth === "lg" ? "max-w-lg" : "max-w-md")}>{children}</div>
      </main>
      {showFooter && <PublicFooter />}
    </div>
  );
}
