import { useForm } from "@tanstack/react-form";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { AlertCircle, Building2 } from "lucide-react";
import type { z } from "zod";
import { AuthEditorialShell } from "@/components/layout/PublicChrome";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { useServerAction } from "@/hooks/use-server-action";
import { ROLE_LABELS } from "@/lib/rbac";
import { acceptInvitationFormSchema } from "@/modules/pengurus/schemas";
import { acceptInvitationFn, getInvitationPreviewFn } from "@/modules/pengurus/server";

export const Route = createFileRoute("/invite/$token")({
  head: () => ({
    meta: [{ title: "Undangan Pengurus - Idarah" }],
  }),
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
      <AuthEditorialShell maxWidth="md">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="flex size-11 items-center justify-center rounded-2xl bg-destructive/10 text-destructive">
            <AlertCircle className="size-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">
              Undangan Tidak Tersedia
            </h1>
            <p className="text-sm text-muted-foreground">{message}</p>
          </div>
          <Button
            render={<Link to="/login" />}
            nativeButton={false}
            variant="outline"
            className="mt-2 h-11 w-full rounded-full"
          >
            Ke Halaman Login
          </Button>
        </div>
      </AuthEditorialShell>
    );
  }

  return (
    <AuthEditorialShell maxWidth="md">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="flex size-11 items-center justify-center rounded-2xl border border-secondary/50 bg-secondary/25 text-foreground">
          <Building2 className="size-5" aria-hidden="true" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-2xl font-bold tracking-tight text-balance sm:text-3xl">
            Undangan Pengurus
          </h1>
          <p className="text-sm text-muted-foreground">
            Anda diundang bergabung ke <strong>{preview.mosqueName}</strong> sebagai{" "}
            <Badge variant="secondary">{ROLE_LABELS[preview.role]}</Badge>
          </p>
        </div>
      </div>

      <div className="mt-8">
        {preview.loggedInUser ? (
          <InviteLoggedInForm token={token} user={preview.loggedInUser} />
        ) : (
          <InviteGuestForm key={token} token={token} lockedEmail={preview.lockedEmail} />
        )}
      </div>
    </AuthEditorialShell>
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
      <Button type="submit" className="h-11 w-full rounded-full" disabled={busy}>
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
      <FieldGroup className="gap-5">
        <form.Field name="name">
          {(field) => {
            const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
            return (
              <Field className="gap-2" data-invalid={isInvalid}>
                <FieldLabel htmlFor="iv-name">Nama Lengkap</FieldLabel>
                <Input
                  id="iv-name"
                  placeholder="Nama lengkap pengurus"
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
              <Field className="gap-2" data-invalid={isInvalid}>
                <FieldLabel htmlFor="iv-email">Email</FieldLabel>
                <Input
                  id="iv-email"
                  type="email"
                  placeholder="pengurus@masjid.or.id"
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
              <Field className="gap-2" data-invalid={isInvalid}>
                <FieldLabel htmlFor="iv-pw">Password Baru (min. 8 karakter)</FieldLabel>
                <Input
                  id="iv-pw"
                  type="password"
                  placeholder="Buat password minimal 8 karakter"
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
      <Button type="submit" className="h-11 w-full rounded-full" disabled={busy}>
        {busy ? "Memproses..." : "Terima Undangan & Masuk"}
      </Button>
    </form>
  );
}
