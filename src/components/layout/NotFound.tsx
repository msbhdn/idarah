import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function NotFoundCard({
  title = "Halaman Tidak Ditemukan",
  description = "Alamat yang Anda tuju tidak tersedia atau sudah dipindahkan.",
}: {
  title?: string;
  description?: string;
}) {
  return (
    <div className="min-h-screen bg-muted/30 flex items-center justify-center p-4">
      <Card className="w-full max-w-md text-center">
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent>
          <Button render={<Link to="/" />} nativeButton={false} variant="outline">
            Kembali ke Beranda
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}

export function DefaultNotFound() {
  return <NotFoundCard />;
}
