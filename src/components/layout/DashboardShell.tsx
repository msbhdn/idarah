import { Link, useRouter } from "@tanstack/react-router";
import { cn } from "cn";
import { ChevronDown, ExternalLink, LogOut, User } from "lucide-react";
import { useSyncExternalStore, type ReactNode } from "react";
import { AppSidebar } from "@/components/layout/AppSidebar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { MosqueRole } from "@/db/schema/core";
import { authClient } from "@/lib/auth/client";
import { ROLE_LABELS } from "@/lib/rbac";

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
  defaultSidebarOpen?: boolean;
  children: ReactNode;
}

function subscribeScroll(callback: () => void) {
  window.addEventListener("scroll", callback, { passive: true });
  return () => window.removeEventListener("scroll", callback);
}

function getScrollSnapshot() {
  return window.scrollY > 8;
}

function getServerScrollSnapshot() {
  return false;
}

export function DashboardShell({
  mode,
  mosque,
  role,
  userName,
  userEmail,
  memberships = [],
  defaultSidebarOpen = true,
  children,
}: DashboardShellProps) {
  const router = useRouter();
  const isScrolled = useSyncExternalStore(
    subscribeScroll,
    getScrollSnapshot,
    getServerScrollSnapshot
  );
  const publicPath = mode === "saas" ? `/${mosque.slug}` : "/";

  async function handleLogout() {
    await authClient.signOut();
    await router.navigate({ to: "/login" });
  }

  return (
    <TooltipProvider>
      <SidebarProvider defaultOpen={defaultSidebarOpen}>
        <AppSidebar mode={mode} mosque={mosque} role={role} memberships={memberships} />

        <SidebarInset className="bg-muted/30">
          <header
            className={cn(
              "sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-2 border-b bg-card px-4 transition-all duration-200 ease-out lg:static lg:px-6",
              isScrolled &&
                "border-border/80 bg-card/85 shadow-sm backdrop-blur-md lg:border-border lg:bg-card lg:shadow-none lg:backdrop-blur-none"
            )}
          >
            <SidebarTrigger className="lg:hidden" />

            <div className="ml-auto flex items-center gap-3">
              <span className="text-xs text-muted-foreground">
                Mode: {mode === "saas" ? "SaaS" : "Self-Host"}
              </span>
              <Separator orientation="vertical" />
              <DropdownMenu>
                <DropdownMenuTrigger render={<Button variant="ghost" size="sm" />}>
                  <User data-icon="inline-start" />
                  <span className="hidden max-w-36 truncate sm:inline">{userName}</span>
                  <ChevronDown data-icon="inline-end" />
                </DropdownMenuTrigger>
                <DropdownMenuContent className="min-w-56" align="end" side="bottom">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel className="flex flex-col gap-1 font-normal">
                      <span className="truncate text-sm font-medium text-foreground">
                        {userName}
                      </span>
                      <span className="truncate text-xs text-muted-foreground">{userEmail}</span>
                      <Badge variant="secondary" className="mt-1 w-fit text-[10px]">
                        {ROLE_LABELS[role]}
                      </Badge>
                    </DropdownMenuLabel>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    <DropdownMenuItem render={<Link to={publicPath} />}>
                      <ExternalLink />
                      <span>Halaman Publik Masjid</span>
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    <DropdownMenuItem variant="destructive" onClick={() => void handleLogout()}>
                      <LogOut />
                      <span>Keluar</span>
                    </DropdownMenuItem>
                  </DropdownMenuGroup>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </header>

          <main className="mx-auto w-full max-w-6xl flex-1 p-4 lg:p-6">{children}</main>
        </SidebarInset>
      </SidebarProvider>
    </TooltipProvider>
  );
}
