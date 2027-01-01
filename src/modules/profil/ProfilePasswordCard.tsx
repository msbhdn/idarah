import { useForm } from "@tanstack/react-form";
import { useState } from "react";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { useServerAction } from "@/hooks/use-server-action";
import { changeUserPasswordFormSchema } from "./schemas";
import { changeUserPasswordFn } from "./server";

/** Kartu perubahan kata sandi akun pengguna aktif. */
export function ProfilePasswordCard() {
  const [formKey, setFormKey] = useState(0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Ganti Kata Sandi</CardTitle>
        <CardDescription>
          Mengganti kata sandi akan otomatis mengeluarkan sesi login Anda di perangkat lain.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ProfilePasswordForm key={formKey} onSuccess={() => setFormKey((k) => k + 1)} />
      </CardContent>
    </Card>
  );
}

function ProfilePasswordForm({ onSuccess }: { onSuccess: () => void }) {
  const { busy, run } = useServerAction();
  const defaultValues: z.input<typeof changeUserPasswordFormSchema> = {
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  };

  const form = useForm({
    defaultValues,
    validators: {
      onSubmit: changeUserPasswordFormSchema,
    },
    onSubmit: async ({ value }) => {
      const res = await run(
        () =>
          changeUserPasswordFn({
            data: {
              currentPassword: value.currentPassword,
              newPassword: value.newPassword,
            },
          }),
        { fallbackError: "Gagal mengganti kata sandi.", invalidate: false }
      );

      if (!res.ok) {
        toast.add({
          type: "error",
          title: "Gagal mengganti kata sandi",
          description: res.error,
        });
        return;
      }

      toast.add({
        type: "success",
        title: "Kata sandi berhasil diperbarui",
        description: "Kata sandi baru telah disimpan dan sesi perangkat lain dikeluarkan.",
      });
      onSuccess();
    },
  });

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
    >
      <FieldGroup className="gap-4">
        <form.Field name="currentPassword">
          {(field) => {
            const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
            return (
              <Field data-invalid={isInvalid}>
                <FieldLabel htmlFor="profile-current-password">Kata Sandi Saat Ini</FieldLabel>
                <Input
                  id="profile-current-password"
                  type="password"
                  autoComplete="current-password"
                  value={field.state.value}
                  disabled={busy}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  aria-invalid={isInvalid}
                />
                {isInvalid && <FieldError errors={field.state.meta.errors} />}
              </Field>
            );
          }}
        </form.Field>

        <form.Field name="newPassword">
          {(field) => {
            const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
            return (
              <Field data-invalid={isInvalid}>
                <FieldLabel htmlFor="profile-new-password">
                  Kata Sandi Baru (min. 8 karakter)
                </FieldLabel>
                <Input
                  id="profile-new-password"
                  type="password"
                  autoComplete="new-password"
                  value={field.state.value}
                  disabled={busy}
                  onBlur={field.handleBlur}
                  onChange={(e) => field.handleChange(e.target.value)}
                  aria-invalid={isInvalid}
                />
                {isInvalid && <FieldError errors={field.state.meta.errors} />}
              </Field>
            );
          }}
        </form.Field>

        <form.Field name="confirmPassword">
          {(field) => {
            const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
            return (
              <Field data-invalid={isInvalid}>
                <FieldLabel htmlFor="profile-confirm-password">Ulangi Kata Sandi Baru</FieldLabel>
                <Input
                  id="profile-confirm-password"
                  type="password"
                  autoComplete="new-password"
                  value={field.state.value}
                  disabled={busy}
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

      <div className="flex justify-end">
        <Button type="submit" disabled={busy}>
          {busy ? "Menyimpan..." : "Perbarui Kata Sandi"}
        </Button>
      </div>
    </form>
  );
}
