import { useForm } from "@tanstack/react-form";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { Building2 } from "lucide-react";
import type { z } from "zod";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useServerAction } from "@/hooks/use-server-action";
import { ROLE_LABELS } from "@/lib/rbac";
import { acceptInvitationFormSchema } from "@/modules/pengurus/schemas";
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

  return (
    <div className="min-h-screen bg-muted/30 flex items-center justify-center p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center flex flex-col gap-2">
          <div className="mx-auto size-10 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
            <Building2 className="size-5" />
          </div>
          <CardTitle>Undangan Pengurus</CardTitle>
          <CardDescription>
            Anda diundang bergabung ke <strong>{preview.mosqueName}</strong> sebagai{" "}
            <Badge variant="secondary">{ROLE_LABELS[preview.role]}</Badge>
          </CardDescription>
        </CardHeader>
        <CardContent>
          {preview.loggedInUser ? (
            <InviteLoggedInForm token={token} user={preview.loggedInUser} />
          ) : (
            <InviteGuestForm key={token} token={token} lockedEmail={preview.lockedEmail} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function InviteLoggedInForm({
  token,
  user,
}: {
  token: string;
  user: { name: string; email: string };
}) {
  const router = useRouter();
  const { busy, error, run } = useServerAction();

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void run(
          async () => {
            const res = await acceptInvitationFn({ data: { token } });
            await router.invalidate();
            if (res.mode === "saas") {
              await router.navigate({ to: `/app/${res.mosqueSlug}` });
            } else {
              await router.navigate({ to: "/app" });
            }
          },
          { fallbackError: "Gagal menerima undangan.", invalidate: false }
        );
      }}
    >
      {error && <Alert variant="destructive">{error}</Alert>}
      <Alert>
        Anda sedang masuk sebagai <strong>{user.name}</strong> ({user.email}). Klik tombol di bawah
        untuk menerima undangan.
      </Alert>
      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? "Memproses..." : "Terima Undangan & Masuk"}
      </Button>
    </form>
  );
}

function InviteGuestForm({ token, lockedEmail }: { token: string; lockedEmail: string | null }) {
  const router = useRouter();
  const { busy, error, run } = useServerAction();

  const defaultValues: z.input<typeof acceptInvitationFormSchema> = {
    name: "",
    email: lockedEmail ?? "",
    password: "",
  };

  const form = useForm({
    defaultValues,
    validators: {
      onSubmit: acceptInvitationFormSchema,
    },
    onSubmit: async ({ value }) => {
      await run(
        async () => {
          const res = await acceptInvitationFn({
            data: {
              token,
              name: value.name,
              email: value.email,
              password: value.password,
            },
          });
          await router.invalidate();
          if (res.mode === "saas") {
            await router.navigate({ to: `/app/${res.mosqueSlug}` });
          } else {
            await router.navigate({ to: "/app" });
          }
        },
        { fallbackError: "Gagal menerima undangan.", invalidate: false }
      );
    },
  });

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
    >
      {error && <Alert variant="destructive">{error}</Alert>}
      <FieldGroup className="gap-4">
        <form.Field name="name">
          {(field) => {
            const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
            return (
              <Field data-invalid={isInvalid}>
                <FieldLabel htmlFor="iv-name">Nama Lengkap</FieldLabel>
                <Input
                  id="iv-name"
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  aria-invalid={isInvalid}
                />
                {isInvalid && <FieldError errors={field.state.meta.errors} />}
              </Field>
            );
          }}
        </form.Field>
        <form.Field name="email">
          {(field) => {
            const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
            return (
              <Field data-invalid={isInvalid}>
                <FieldLabel htmlFor="iv-email">Email</FieldLabel>
                <Input
                  id="iv-email"
                  type="email"
                  readOnly={Boolean(lockedEmail)}
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  aria-invalid={isInvalid}
                />
                {isInvalid && <FieldError errors={field.state.meta.errors} />}
              </Field>
            );
          }}
        </form.Field>
        <form.Field name="password">
          {(field) => {
            const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
            return (
              <Field data-invalid={isInvalid}>
                <FieldLabel htmlFor="iv-pw">Password Baru (min. 8 karakter)</FieldLabel>
                <Input
                  id="iv-pw"
                  type="password"
                  value={field.state.value}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  aria-invalid={isInvalid}
                />
                {isInvalid && <FieldError errors={field.state.meta.errors} />}
              </Field>
            );
          }}
        </form.Field>
      </FieldGroup>
      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? "Memproses..." : "Terima Undangan & Masuk"}
      </Button>
    </form>
  );
}
