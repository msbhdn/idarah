import { createFileRoute, Link } from "@tanstack/react-router";
import { HeartHandshake } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getSiteUrlFromMatches } from "@/lib/seo";
import {
  EditorialMarkdown,
  parseEditorialMarkdown,
} from "@/modules/publik/editorial/EditorialMarkdown";
import {
  PublicEditorialLayout,
  type PublicEditorialNavItem,
} from "@/modules/publik/editorial/PublicEditorialLayout";
import { buildEditorialPageHead } from "@/modules/publik/seo";
import aboutRaw from "@/modules/publik/tentang/about.md?raw";

const TENTANG_NAV_ITEMS: readonly PublicEditorialNavItem[] = [
  { to: "/about", id: "about", label: "Tentang Kami" },
  { to: "/donate", id: "donate", label: "Dukung Kami" },
];

const aboutDoc = parseEditorialMarkdown(aboutRaw);

export const Route = createFileRoute("/about")({
  head: ({ matches }) =>
    buildEditorialPageHead({
      siteUrl: getSiteUrlFromMatches(matches),
      path: "/about",
      title: "Tentang Kami - Idarah",
      description: aboutDoc.meta.subtitle,
      jsonLdType: "AboutPage",
    }),
  component: AboutPage,
});

function AboutPage() {
  return (
    <PublicEditorialLayout
      title={aboutDoc.meta.title}
      subtitle={aboutDoc.meta.subtitle}
      navItems={TENTANG_NAV_ITEMS}
      activeNavId="about"
      navAriaLabel="Informasi Idarah"
    >
      <EditorialMarkdown sections={aboutDoc.sections} />

      <div className="border-t border-border pt-6">
        <Button render={<Link to="/donate" />} nativeButton={false}>
          <HeartHandshake className="size-4" aria-hidden="true" />
          Dukung Keberlangsungan Idarah
        </Button>
      </div>
    </PublicEditorialLayout>
  );
}
