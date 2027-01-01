import { Link, useRouter, useRouterState } from "@tanstack/react-router";
import {
  Building2,
  Check,
  ChevronsUpDown,
  ExternalLink,
  FileText,
  Landmark,
  LayoutDashboard,
  Plus,
  Settings,
  ShieldCheck,
  Users,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import type { MosqueRole } from "@/db/schema/core";
import { MAX_ACTIVE_MOSQUES_PER_USER } from "@/lib/mosque-quota";
import { getAllowedNavItems, ROLE_LABELS, type NavItem } from "@/lib/rbac";

const NAV_ITEM_ICONS: Record<string, LucideIcon> = {
  dashboard: LayoutDashboard,
  kelembagaan: Landmark,
  keuangan: Wallet,
  administrasi: FileText,
  pengawasan: ShieldCheck,
  pengaturan_masjid: Settings,
  pengurus: Users,
};

const NAV_GROUPS: ReadonlyArray<{ label: string; keys: readonly string[] }> = [
  { label: "Utama", keys: ["dashboard"] },
  { label: "Modul DKM", keys: ["kelembagaan", "keuangan", "administrasi", "pengawasan"] },
  { label: "Pengaturan", keys: ["pengaturan_masjid", "pengurus"] },
];

export interface AppSidebarProps {
  mode: "saas" | "self-host";
  mosque: {
    id: string;
    name: string;
    slug: string;
    logoUrl?: string | null;
  };
  role: MosqueRole;
  memberships: Array<{
    mosqueId: string;
    mosqueSlug: string;
    mosqueName: string;
    mosqueLogoUrl?: string | null;
    role: MosqueRole;
  }>;
}

function MosqueBrandIcon({ name, logoUrl }: { name: string; logoUrl?: string | null }) {
  if (logoUrl) {
    return (
      <img
        src={logoUrl}
        alt={`Logo ${name}`}
        className="aspect-square size-8 shrink-0 rounded-lg border border-border object-cover"
      />
    );
  }
  return (
    <div className="flex aspect-square size-8 items-center justify-center rounded-lg bg-sidebar-primary text-sidebar-primary-foreground">
      <Building2 className="size-4" />
    </div>
  );
}

export function AppSidebar({ mode, mosque, role, memberships }: AppSidebarProps) {
  const router = useRouter();
  const { setOpenMobile } = useSidebar();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const basePath = mode === "saas" ? `/app/${mosque.slug}` : "/app";
  const publicPath = mode === "saas" ? `/${mosque.slug}` : "/";
  const allowedItems = getAllowedNavItems(role);
  const itemsByKey = new Map<string, NavItem>(allowedItems.map((item) => [item.key, item]));

  const visibleGroups = NAV_GROUPS.map((group) => ({
    label: group.label,
    items: group.keys
      .map((key) => itemsByKey.get(key))
      .filter((item): item is NavItem => item !== undefined),
  })).filter((group) => group.items.length > 0);

  const canAddMosque = mode === "saas" && role === "ADMIN_KETUA";
  const showMosqueSwitcher = mode === "saas" && (memberships.length > 1 || canAddMosque);

  function isItemActive(item: NavItem): boolean {
    if (item.key === "pengaturan_masjid") {
      const profilHref = `${basePath}/pengaturan/profil`;
      const publikasiHref = `${basePath}/pengaturan/publikasi`;
      return (
        pathname === profilHref ||
        pathname.startsWith(`${profilHref}/`) ||
        pathname === publikasiHref ||
        pathname.startsWith(`${publikasiHref}/`)
      );
    }
    const href = `${basePath}${item.subPath}`;
    if (item.subPath === "") {
      return pathname === href || pathname === `${href}/`;
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  }

  return (
    <Sidebar variant="sidebar" collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            {showMosqueSwitcher ? (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <SidebarMenuButton
                      size="lg"
                      tooltip={mosque.name}
                      className="data-popup-open:bg-sidebar-accent data-popup-open:text-sidebar-accent-foreground"
                    />
                  }
                >
                  <MosqueBrandIcon name={mosque.name} logoUrl={mosque.logoUrl} />
                  <div className="grid flex-1 text-left text-sm leading-tight">
                    <span className="truncate font-semibold">{mosque.name}</span>
                    <span className="truncate text-xs text-sidebar-foreground/70">Idarah DKM</span>
                  </div>
                  <ChevronsUpDown className="ml-auto" />
                </DropdownMenuTrigger>
                <DropdownMenuContent className="min-w-56" align="start" side="bottom">
                  <DropdownMenuGroup>
                    <DropdownMenuLabel>Pilih Masjid</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    {memberships.map((m) => (
                      <DropdownMenuItem
                        key={m.mosqueId}
                        onClick={() => {
                          setOpenMobile(false);
                          void router.navigate({
                            to: "/app/$slug",
                            params: { slug: m.mosqueSlug },
                          });
                        }}
                      >
                        <div className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate font-medium">{m.mosqueName}</span>
                          <span className="truncate text-xs text-muted-foreground">
                            {ROLE_LABELS[m.role]}
                          </span>
                        </div>
                        {m.mosqueSlug === mosque.slug && <Check className="ml-auto shrink-0" />}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuGroup>
                  {canAddMosque && (
                    <>
                      <DropdownMenuSeparator />
                      <DropdownMenuGroup>
                        <DropdownMenuItem
                          onClick={() => {
                            setOpenMobile(false);
                            void router.navigate({ to: "/register" });
                          }}
                        >
                          <Plus />
                          <span>Daftar Masjid Baru</span>
                          <span className="ml-auto text-xs text-muted-foreground">
                            {memberships.length}/{MAX_ACTIVE_MOSQUES_PER_USER}
                          </span>
                        </DropdownMenuItem>
                      </DropdownMenuGroup>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <SidebarMenuButton
                size="lg"
                tooltip={mosque.name}
                render={<Link to={basePath} onClick={() => setOpenMobile(false)} />}
              >
                <MosqueBrandIcon name={mosque.name} logoUrl={mosque.logoUrl} />
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">{mosque.name}</span>
                  <span className="truncate text-xs text-sidebar-foreground/70">Idarah DKM</span>
                </div>
              </SidebarMenuButton>
            )}
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        {visibleGroups.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const Icon = NAV_ITEM_ICONS[item.key] ?? LayoutDashboard;
                  const href = `${basePath}${item.subPath}`;
                  if (item.phase > 2) {
                    return (
                      <SidebarMenuItem key={item.key}>
                        <SidebarMenuButton
                          disabled
                          tooltip={`${item.label} (Tersedia pada Fase ${item.phase})`}
                        >
                          <Icon />
                          <span>{item.label}</span>
                        </SidebarMenuButton>
                        <SidebarMenuBadge>F{item.phase}</SidebarMenuBadge>
                      </SidebarMenuItem>
                    );
                  }
                  return (
                    <SidebarMenuItem key={item.key}>
                      <SidebarMenuButton
                        isActive={isItemActive(item)}
                        tooltip={item.label}
                        render={<Link to={href} onClick={() => setOpenMobile(false)} />}
                      >
                        <Icon />
                        <span>{item.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter className="border-t mt-auto">
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton
              tooltip="Halaman Publik Masjid"
              render={<Link to={publicPath} onClick={() => setOpenMobile(false)} />}
            >
              <ExternalLink />
              <span>Halaman Publik Masjid</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
        <div className="hidden items-center justify-end lg:flex group-data-[collapsible=icon]:justify-center">
          <SidebarTrigger />
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
