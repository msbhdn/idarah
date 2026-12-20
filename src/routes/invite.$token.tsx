import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { Building2 } from "lucide-react";
import { useState, type SubmitEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ROLE_LABELS } from "@/lib/rbac";
import { acceptInvitationFn, getInvitationPreviewFn } from "@/modules/pengurus/server";

export const Route = createFileRoute("/invite/$token")({
  loader: async ({ params }) => {
    return getInvitationPreviewFn({ data: { token: params.token } });
  },
  component: InviteAcceptPage,
});

function InviteAcceptPage() {
  const preview = Route.useLoaderData();
  const { token } = Route.useParams();
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState(preview.status === "VALID" ? (preview.lockedEmail ?? "") : "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (preview.status !== "VALID") {
    const message =
      preview.status === "USED"
        ? "Link undangan ini sudah pernah digunakan."
        : preview.status === "EXPIRED"
          ? "Link undangan ini sudah kedaluwarsa. Minta Admin/Ketua membuat link baru."
          : "Link undangan tidak ditemukan atau tidak valid.";
    return (
      <div className="min-h-screen bg-muted/30 flex items-center justify-center p-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle>Undangan Tidak Tersedia</CardTitle>
            <CardDescription>{message}</CardDescription>
          </CardHeader>
          <CardContent>
            <Button
              render={<Link to="/login" />}
              nativeButton={false}
              variant="outline"
              className="w-full"
            >
              Ke Halaman Login
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  async function handleAccept(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await acceptInvitationFn({
        data: {
          token,
          ...(preview.status === "VALID" && preview.loggedInUser ? {} : { name, email, password }),
        },
      });
      await router.invalidate();
      if (res.mode === "saas") {
        await router.navigate({ to: `/app/${res.mosqueSlug}` });
      } else {
        await router.navigate({ to: "/app" });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menerima undangan.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-muted/30 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center space-y-2">
          <div className="mx-auto h-10 w-10 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
            <Building2 className="h-5 w-5" />
          </div>
          <CardTitle>Undangan Pengurus</CardTitle>
          <CardDescription>
            Anda diundang bergabung ke <strong>{preview.mosqueName}</strong> sebagai{" "}
            <Badge variant="secondary">{ROLE_LABELS[preview.role]}</Badge>
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAccept} className="space-y-4">
            {error && <Alert variant="destructive">{error}</Alert>}

            {preview.loggedInUser ? (
              <Alert>
                Anda sedang masuk sebagai <strong>{preview.loggedInUser.name}</strong> (
                {preview.loggedInUser.email}). Klik tombol di bawah untuk menerima undangan.
              </Alert>
            ) : (
              <>
                <div className="space-y-1.5">
                  <Label htmlFor="iv-name">Nama Lengkap</Label>
                  <Input
                    id="iv-name"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="iv-email">Email</Label>
                  <Input
                    id="iv-email"
                    type="email"
                    required
                    readOnly={Boolean(preview.lockedEmail)}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="iv-pw">Password Baru (min. 8 karakter)</Label>
                  <Input
                    id="iv-pw"
                    type="password"
                    minLength={8}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
              </>
            )}

            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "Memproses..." : "Terima Undangan & Masuk"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
