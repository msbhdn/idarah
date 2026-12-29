import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { LogoIcon } from "@/components/logo-icon";
import { LogoWordMark } from "@/components/logo-wordmark";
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
      <div className="flex aspect-square size-9 items-center justify-center rounded-md bg-primary">
        <LogoIcon className="size-5" fillColor="var(--primary-foreground)" />
      </div>
      <span>idarah</span>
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

type FooterLinkItem =
  | { label: string; to: "/"; hash: string }
  | { label: string; to: "/register" | "/login" | "/app"; hash?: undefined };

type FooterLinkGroup = {
  title: string;
  items: readonly FooterLinkItem[];
};

const FOOTER_PRODUCT_AND_PLATFORM_GROUPS: readonly FooterLinkGroup[] = [
  {
    title: "Produk",
    items: [
      { label: "Cara Kerja", to: "/", hash: "cara-kerja" },
      { label: "Modul", to: "/", hash: "modul" },
      { label: "Prinsip Amanah", to: "/", hash: "keunggulan" },
      { label: "FAQ", to: "/", hash: "faq" },
    ],
  },
  {
    title: "Platform",
    items: [
      { label: "Daftar Masjid", to: "/register" },
      { label: "Masuk Pengurus", to: "/login" },
      { label: "Dashboard", to: "/app" },
    ],
  },
];

const FOOTER_ABOUT_ITEMS = [
  { label: "Tentang Kami", to: "/about" as const },
  { label: "Dukung Kami", to: "/donate" as const },
] as const;

const CURRENT_YEAR = new Date().getFullYear();

/** Idarah wordmark and short description for the default footer brand column. */
export function PublicFooterBrand() {
  return (
    <div className="space-y-6 md:space-y-8">
      <Link to="/" aria-label="Idarah, beranda" className="block size-fit">
        <LogoWordMark className="w-42" />
      </Link>
      <p className="max-w-sm text-sm leading-relaxed text-balance text-muted-foreground">
        Aplikasi web administrasi DKM untuk membantu pengurus masjid mengelola organisasi secara
        transparan, tertib, dan amanah.
      </p>
    </div>
  );
}

/** Multi-column editorial footer with brand column, navigation groups, dashed divider, and legal links bar. */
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
  const isCustomFooter = Boolean(leftSlot || extraLinks);
  const hasCustomLinks = Boolean(extraLinks) || showLegalLinks;

  return (
    <footer className="border-t border-border bg-background py-10 sm:py-16">
      <div className="mx-auto w-full max-w-6xl space-y-12 px-4 sm:px-6 lg:px-8">
        {note && <div className="text-xs leading-relaxed text-muted-foreground">{note}</div>}

        <div className="grid gap-12 md:grid-cols-5">
          <div className="md:col-span-2">{leftSlot ?? <PublicFooterBrand />}</div>

          {!isCustomFooter ? (
            <nav aria-label="Tautan footer" className="grid gap-8 sm:grid-cols-3 md:col-span-3">
              {FOOTER_PRODUCT_AND_PLATFORM_GROUPS.map((group) => (
                <div key={group.title} className="space-y-4 text-sm">
                  <span className="block font-medium text-foreground">{group.title}</span>
                  <div className="flex flex-wrap gap-4 sm:flex-col">
                    {group.items.map((item) => (
                      <Link
                        key={item.label}
                        to={item.to}
                        hash={item.hash}
                        className="block text-muted-foreground transition-colors duration-150 hover:text-foreground"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
              <div className="space-y-4 text-sm">
                <span className="block font-medium text-foreground">Tentang</span>
                <div className="flex flex-wrap gap-4 sm:flex-col">
                  {FOOTER_ABOUT_ITEMS.map((item) => (
                    <Link
                      key={item.label}
                      to={item.to}
                      className="block text-muted-foreground transition-colors duration-150 hover:text-foreground"
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>
              </div>
            </nav>
          ) : (
            hasCustomLinks && (
              <nav
                aria-label="Tautan footer"
                className="flex flex-wrap items-start gap-x-6 gap-y-2 text-sm text-muted-foreground md:col-span-3 md:justify-end"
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
            )
          )}
        </div>

        <div
          aria-hidden="true"
          className="h-px bg-[linear-gradient(90deg,var(--color-foreground)_1px,transparent_1px)] bg-size-[6px_1px] bg-repeat-x opacity-25"
        />

        <div className="flex flex-wrap items-center justify-between gap-4">
          <span className="text-sm text-muted-foreground">
            &copy; {CURRENT_YEAR} Idarah. Hak cipta dilindungi.
          </span>
          {!isCustomFooter && showLegalLinks && (
            <div className="flex flex-wrap items-center gap-6 text-sm">
              <Link
                to="/terms"
                className="text-muted-foreground transition-colors duration-150 hover:text-foreground"
              >
                Syarat &amp; Ketentuan
              </Link>
              <Link
                to="/privacy"
                className="text-muted-foreground transition-colors duration-150 hover:text-foreground"
              >
                Kebijakan Privasi
              </Link>
            </div>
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
  asideClassName,
}: {
  children: ReactNode;
  aside: ReactNode;
  topRightSlot?: ReactNode;
  asideClassName?: string;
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
      <aside
        className={cn(
          "relative hidden flex-col justify-center overflow-hidden border-l border-border bg-muted/25 bg-dot-grid p-10 lg:flex xl:p-14",
          asideClassName
        )}
      >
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
