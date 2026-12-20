import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { Building2 } from "lucide-react";
import { NotFoundCard } from "@/components/layout/NotFound";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getPublicMosqueFn } from "@/modules/onboarding/server";

export const Route = createFileRoute("/$slug")({
  loader: async ({ params }) => {
    const res = await getPublicMosqueFn({ data: { slug: params.slug } });
    if (res.mode !== "saas" || !res.mosque) {
      throw notFound();
    }
    return { mosque: res.mosque };
  },
  notFoundComponent: MosqueNotFoundPage,
  component: PublicMosqueSlugPage,
});

function MosqueNotFoundPage() {
  return (
    <NotFoundCard
      title="Masjid Tidak Ditemukan"
      description="Halaman publik masjid yang Anda cari tidak terdaftar atau sedang tidak aktif."
    />
  );
}

function PublicMosqueSlugPage() {
  const { mosque } = Route.useLoaderData();

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="border-b bg-card">
        <div className="max-w-4xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold">
            <Building2 className="h-5 w-5 text-primary" />
            <span>{mosque.name}</span>
          </div>
          <Button render={<Link to="/login" />} nativeButton={false} size="sm" variant="outline">
            Login Pengurus
          </Button>
        </div>
      </header>
      <main className="max-w-4xl mx-auto px-4 py-12">
        <Card>
          <CardHeader>
            <Badge variant="secondary" className="w-fit">
              Halaman Publik Transparan
            </Badge>
            <CardTitle className="text-2xl mt-2">{mosque.name}</CardTitle>
            <CardDescription>
              {mosque.address || "Profil publik masjid dikelola oleh pengurus DKM."}
            </CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            {mosque.phone && <p>Telepon: {mosque.phone}</p>}
            {mosque.email && <p>Email: {mosque.email}</p>}
            <p className="pt-2">
              Data jamaah, arsip surat, dokumen legalitas privat, audit log, dan temuan internal
              tidak pernah ditampilkan di halaman publik.
            </p>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
