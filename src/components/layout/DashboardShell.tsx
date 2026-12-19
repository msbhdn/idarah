import { Link, useRouter } from "@tanstack/react-router";
import { Building2, ExternalLink, LogOut, Menu, X } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { MosqueRole } from "@/db/schema/core";
import { authClient } from "@/lib/auth/client";
import { getAllowedNavItems, ROLE_LABELS } from "@/lib/rbac";

export interface DashboardShellProps {
  mode: "saas" | "self-host";
  mosque: {
    id: string;
    name: string;
    slug: string;
  };
  role: MosqueRole;
  userName: string;
  userEmail: string;
  memberships?: Array<{
    mosqueId: string;
    mosqueSlug: string;
    mosqueName: string;
    role: MosqueRole;
  }>;
  children: ReactNode;
}

export function DashboardShell({
  mode,
  mosque,
  role,
  userName,
  userEmail,
  memberships = [],
  children,
}: DashboardShellProps) {
  const router = useRouter();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const basePath = mode === "saas" ? `/app/${mosque.slug}` : "/app";
  const publicPath = mode === "saas" ? `/${mosque.slug}` : "/";
  const navItems = getAllowedNavItems(role);

  async function handleLogout() {
    await authClient.signOut();
    await router.navigate({ to: "/login" });
  }

  return (
    <div className="min-h-screen bg-muted/30 flex">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 border-r bg-card flex flex-col transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="h-16 px-4 border-b flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="h-8 w-8 rounded-md bg-primary text-primary-foreground flex items-center justify-center shrink-0">
              <Building2 className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <div className="font-semibold text-sm truncate">{mosque.name}</div>
              <div className="text-xs text-muted-foreground">Idarah DKM</div>
            </div>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="lg:hidden"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="h-4 w-4" />
          </Button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const href = `${basePath}${item.subPath}`;
            if (item.phase > 0) {
              return (
                <div
                  key={item.key}
                  className="flex items-center justify-between px-3 py-2 rounded-md text-sm text-muted-foreground/70 cursor-not-allowed"
                  title={`Tersedia pada Fase ${item.phase}`}
                >
                  <span className="truncate">{item.label}</span>
                  <Badge variant="outline" className="text-[10px] px-1.5 py-0">
                    F{item.phase}
                  </Badge>
                </div>
              );
            }
            return (
              <Link
                key={item.key}
                to={href}
                activeOptions={{ exact: item.subPath === "" }}
                onClick={() => setSidebarOpen(false)}
                className="flex items-center justify-between px-3 py-2 rounded-md text-sm font-medium text-foreground hover:bg-accent transition-colors [&.active]:bg-primary [&.active]:text-primary-foreground"
              >
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t space-y-2">
          <Link
            to={publicPath}
            className="flex items-center gap-2 px-3 py-2 rounded-md text-xs text-muted-foreground hover:bg-accent hover:text-foreground transition-colors"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            <span>Halaman Publik Masjid</span>
          </Link>
          <div className="px-3 py-2 rounded-md bg-muted/60">
            <div className="text-xs font-medium truncate">{userName}</div>
            <div className="text-[11px] text-muted-foreground truncate">
              {userEmail}
            </div>
            <div className="mt-1">
              <Badge variant="secondary" className="text-[10px]">
                {ROLE_LABELS[role]}
              </Badge>
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="w-full justify-start"
            onClick={handleLogout}
          >
            <LogOut className="h-4 w-4" />
            <span>Keluar</span>
          </Button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 border-b bg-card px-4 lg:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              variant="ghost"
              size="icon"
              className="lg:hidden"
              onClick={() => setSidebarOpen(true)}
            >
              <Menu className="h-5 w-5" />
            </Button>
            <div className="min-w-0">
              <h1 className="text-sm font-semibold truncate">{mosque.name}</h1>
              <p className="text-xs text-muted-foreground">
                Mode: {mode === "saas" ? "SaaS" : "Self-Host"} ·{" "}
                {ROLE_LABELS[role]}
              </p>
            </div>
          </div>

          {mode === "saas" && memberships.length > 1 && (
            <div className="flex items-center gap-2 shrink-0">
              <label className="text-xs text-muted-foreground hidden sm:inline">
                Masjid:
              </label>
              <select
                className="h-8 rounded-md border border-input bg-background px-2 text-xs"
                value={mosque.slug}
                onChange={(e) => {
                  router.navigate({ to: `/app/${e.target.value}` });
                }}
              >
                {memberships.map((m) => (
                  <option key={m.mosqueId} value={m.mosqueSlug}>
                    {m.mosqueName}
                  </option>
                ))}
              </select>
            </div>
          )}
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-6xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
