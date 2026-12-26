import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Menu, X } from "lucide-react";
import { PublicBrand } from "@/components/layout/PublicChrome";
import { ModeToggle } from "@/components/mode-toggle";
import { Button } from "@/components/ui/button";

const NAV_LINKS = [
  { href: "#cara-kerja", label: "Cara Kerja" },
  { href: "#modul", label: "Modul" },
  { href: "#keunggulan", label: "Prinsip Amanah" },
  { href: "#faq", label: "FAQ" },
] as const;

export function LandingNavbar({ user }: { user: { email: string } | null }) {
  const [menuOpen, setMenuOpen] = useState(false);

  return (
    <header className="sticky top-0 z-30 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <PublicBrand />

        <nav
          aria-label="Navigasi utama"
          className="hidden items-center gap-7 text-sm font-medium text-muted-foreground md:flex"
        >
          {NAV_LINKS.map((link) => (
            <a key={link.href} href={link.href} className="transition-colors hover:text-foreground">
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          <ModeToggle />

          <div className="hidden items-center gap-2 sm:flex">
            {user ? (
              <>
                <Button
                  render={<Link to="/register" />}
                  nativeButton={false}
                  variant="ghost"
                  size="sm"
                  className="rounded-full"
                >
                  Daftar Masjid
                </Button>
                <Button
                  render={<Link to="/app" />}
                  nativeButton={false}
                  size="sm"
                  className="rounded-full px-4"
                >
                  Dashboard Saya
                </Button>
              </>
            ) : (
              <>
                <Button
                  render={<Link to="/login" />}
                  nativeButton={false}
                  variant="ghost"
                  size="sm"
                  className="rounded-full"
                >
                  Masuk
                </Button>
                <Button
                  render={<Link to="/register" />}
                  nativeButton={false}
                  size="sm"
                  className="rounded-full px-4"
                >
                  Daftar Masjid
                </Button>
              </>
            )}
          </div>

          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            className="md:hidden"
            aria-expanded={menuOpen}
            aria-controls="landing-mobile-menu"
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
        <div id="landing-mobile-menu" className="border-t border-border bg-background md:hidden">
          <nav
            aria-label="Navigasi seluler"
            className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-4 py-4 sm:px-6"
          >
            {NAV_LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                {link.label}
              </a>
            ))}

            <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3 sm:hidden">
              {user ? (
                <>
                  <Button
                    render={<Link to="/app" />}
                    nativeButton={false}
                    className="w-full rounded-full"
                    onClick={() => setMenuOpen(false)}
                  >
                    Dashboard Saya
                  </Button>
                  <Button
                    render={<Link to="/register" />}
                    nativeButton={false}
                    variant="secondary"
                    className="w-full rounded-full"
                    onClick={() => setMenuOpen(false)}
                  >
                    Daftar Masjid
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    render={<Link to="/register" />}
                    nativeButton={false}
                    className="w-full rounded-full"
                    onClick={() => setMenuOpen(false)}
                  >
                    Daftar Masjid
                  </Button>
                  <Button
                    render={<Link to="/login" />}
                    nativeButton={false}
                    variant="secondary"
                    className="w-full rounded-full"
                    onClick={() => setMenuOpen(false)}
                  >
                    Masuk
                  </Button>
                </>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
