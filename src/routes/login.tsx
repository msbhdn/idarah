import { createFileRoute, Link, redirect, useRouter } from "@tanstack/react-router";
import { Building2 } from "lucide-react";
import { useState, type SubmitEvent } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authClient } from "@/lib/auth/client";
import { getAppBootStateFn } from "@/modules/onboarding/server";

export const Route = createFileRoute("/login")({
  loader: async () => {
    const boot = await getAppBootStateFn();
    if (boot.mode === "self-host" && !boot.initialized) {
      throw redirect({ to: "/setup" });
    }
    if (boot.user) {
      if (boot.user.mustChangePassword) {
        throw redirect({ to: "/change-password" });
      }
      if (boot.mode === "self-host") {
        throw redirect({ to: "/app" });
      }
      if (boot.memberships.length === 1) {
        throw redirect({
          to: "/app/$slug",
          params: { slug: boot.memberships[0]!.mosqueSlug },
        });
      }
      throw redirect({ to: "/app" });
    }
    return { mode: boot.mode };
  },
  component: LoginPage,
});

function LoginPage() {
  const { mode } = Route.useLoaderData();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: SubmitEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res = await authClient.signIn.email({
        email: email.trim().toLowerCase(),
        password,
      });
      if (res.error) {
        setError(res.error.message || "Email atau password salah.");
        return;
      }
      await router.invalidate();
      const boot = await getAppBootStateFn();
      if (boot.user?.mustChangePassword) {
        await router.navigate({ to: "/change-password" });
        return;
      }
      if (boot.mode === "saas" && boot.memberships.length === 1) {
        await router.navigate({ to: `/app/${boot.memberships[0]!.mosqueSlug}` });
        return;
      }
      await router.navigate({ to: "/app" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal masuk.");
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
          <CardTitle>Login Pengurus Idarah</CardTitle>
          <CardDescription>
            Masuk dengan email dan password yang terdaftar oleh DKM.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && <Alert variant="destructive">{error}</Alert>}
            <div className="space-y-1.5">
              <Label htmlFor="l-email">Email</Label>
              <Input
                id="l-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="l-password">Password</Label>
              <Input
                id="l-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "Memeriksa..." : "Masuk"}
            </Button>
          </form>
          <div className="mt-4 text-center text-xs text-muted-foreground">
            <Link to="/" className="underline hover:text-foreground">
              {mode === "saas"
                ? "Kembali ke halaman pendaftaran masjid"
                : "Kembali ke halaman publik masjid"}
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
