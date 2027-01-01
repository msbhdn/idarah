import { Link, useRouter } from "@tanstack/react-router";
import { ChevronDown, ExternalLink, LogOut, User } from "lucide-react";
import { type ReactNode, useSyncExternalStore } from "react";
import { ModeToggle } from "@/components/mode-toggle";
import { UserAvatar } from "@/components/user-avatar";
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
import { toast } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import type { MosqueRole } from "@/db/schema/core";
import { authClient } from "@/lib/auth/client";
import { translateBetterAuthError } from "@/lib/auth/errors";
import { getTimeGreeting } from "@/lib/format";
import { ROLE_LABELS } from "@/lib/rbac";

function subscribeGreeting(onStoreChange: () => void) {
  const id = window.setInterval(onStoreChange, 60_000);
  return () => window.clearInterval(id);
}

function getClientGreeting() {
  return getTimeGreeting(new Date().getHours());
}

function getServerGreeting() {
  return "Selamat Datang";
}

export interface DashboardShellProps {
  mode: "saas" | "self-host";
  mosque: {
    id: string;
    name: string;
    slug: string;
    logoUrl?: string | null;
  };
  role: MosqueRole;
  userName: string;
  userEmail: string;
  userImage?: string | null;
  memberships?: Array<{
    mosqueId: string;
    mosqueSlug: string;
    mosqueName: string;
    mosqueLogoUrl?: string | null;
    role: MosqueRole;
  }>;
  defaultSidebarOpen?: boolean;
  children: ReactNode;
}

export function DashboardShell({
  mode,
  mosque,
  role,
  userName,
  userEmail,
  userImage,
  memberships = [],
  defaultSidebarOpen = true,
  children,
}: DashboardShellProps) {
  const router = useRouter();
  const publicPath = mode === "saas" ? `/${mosque.slug}` : "/";
  const profilePath = mode === "saas" ? `/app/${mosque.slug}/profil` : "/app/profil";
  const greeting = useSyncExternalStore(subscribeGreeting, getClientGreeting, getServerGreeting);

  async function handleLogout() {
    try {
      const res = await authClient.signOut();
      if (res?.error) {
        toast.add({
          type: "error",
          title: "Gagal keluar",
          description: translateBetterAuthError(res.error, "Gagal keluar dari akun."),
        });
        return;
      }
      await router.navigate({ to: "/login" });
    } catch (err) {
      toast.add({
        type: "error",
        title: "Gagal keluar",
        description: translateBetterAuthError(err, "Gagal keluar dari akun."),
      });
    }
  }

  return (
    <TooltipProvider>
      <SidebarProvider defaultOpen={defaultSidebarOpen}>
        <AppSidebar mode={mode} mosque={mosque} role={role} memberships={memberships} />

        <SidebarInset className="@container overflow-x-clip">
          <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-2 border-b bg-background px-4 transition-all duration-200 ease-out lg:px-6">
            <SidebarTrigger className="lg:hidden" />
            <div className="hidden md:grid">
              <p className="text-sm font-medium">{greeting},</p>
              <p className="text-xs text-muted-foreground">{userName}</p>
            </div>

            <div className="ml-auto flex items-center gap-3">
              <ModeToggle />
              <Separator orientation="vertical" />
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={<Button variant="ghost" aria-label="Menu akun pengguna" />}
                >
                  <UserAvatar name={userName} image={userImage} size="xs" />
                  <ChevronDown data-icon="inline-end" />
                </DropdownMenuTrigger>
                <DropdownMenuContent className="min-w-56" align="end" side="bottom">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel className="flex items-center gap-2.5 font-normal">
                      <UserAvatar name={userName} image={userImage} size="sm" />
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <span className="truncate text-sm font-medium text-foreground">
                          {userName}
                        </span>
                        <span className="truncate text-xs text-muted-foreground">{userEmail}</span>
                        <Badge variant="secondary" className="mt-1 w-fit text-[10px]">
                          {ROLE_LABELS[role]}
                        </Badge>
                      </div>
                    </DropdownMenuLabel>
                  </DropdownMenuGroup>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    <DropdownMenuItem render={<Link to={profilePath} />}>
                      <User />
                      <span>Profil Saya</span>
                    </DropdownMenuItem>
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
