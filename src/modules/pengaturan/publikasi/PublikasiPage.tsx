import { useForm } from "@tanstack/react-form";
import { Link } from "@tanstack/react-router";
import { ExternalLink, Info, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import type { PublicSettings } from "@/db/schema/core";
import { useServerAction } from "@/hooks/use-server-action";
import { publicSettingsFormSchema } from "../schemas";
import { updatePublicSettingsFn } from "../server";

const PUBLIC_SETTING_OPTIONS: ReadonlyArray<{
  key: keyof PublicSettings;
  title: string;
  description: string;
}> = [
  {
    key: "show_fund_balances",
    title: "Tampilkan Saldo Pos Dana (ISAK 35)",
    description: "Menampilkan saldo terpisah Dana Tidak Terikat dan Dana Terikat.",
  },
  {
    key: "show_verification_badge",
    title: "Tampilkan Badge Verifikasi Pengawas",
    description:
      "Menampilkan persentase transaksi tercatat tahun berjalan yang sudah diverifikasi Pengawas.",
  },
  {
    key: "show_recent_transactions",
    title: "Tampilkan Transaksi Terbaru",
    description:
      "Menampilkan 15 transaksi Pemasukan/Pengeluaran terbaru (mutasi internal transfer selalu disembunyikan).",
  },
  {
    key: "anonymize_donors",
    title: "Samarkan Nama Donatur",
    description: 'Menampilkan nama donatur Pemasukan sebagai "Hamba Allah" pada halaman publik.',
  },
  {
    key: "show_program_budget",
    title: "Tampilkan Anggaran Program Kerja",
    description:
      "Menampilkan estimasi RAB dan realisasi pengeluaran pada daftar Program Kerja publik.",
  },
];

interface PublikasiPageProps {
  slug?: string;
  mosqueSlug: string;
  publicSettings: PublicSettings;
  canEdit: boolean;
}

export function PublikasiPage({ slug, mosqueSlug, publicSettings, canEdit }: PublikasiPageProps) {
  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const formKey = JSON.stringify(publicSettings);
  return (
    <div className="space-y-4">
      {!canEdit && (
        <Alert>
          <Info />
          <AlertDescription>
            Hanya Admin / Ketua yang dapat mengubah preferensi publikasi dan privasi halaman publik.
          </AlertDescription>
        </Alert>
      )}
      {savedMessage && (
        <Alert>
          <AlertDescription>{savedMessage}</AlertDescription>
        </Alert>
      )}
      <PublikasiForm
        key={formKey}
        slug={slug}
        mosqueSlug={mosqueSlug}
        publicSettings={publicSettings}
        canEdit={canEdit}
        onSaved={(msg) => setSavedMessage(msg)}
        onClearSaved={() => setSavedMessage(null)}
      />
    </div>
  );
}

interface PublikasiFormProps extends PublikasiPageProps {
  onSaved: (message: string) => void;
  onClearSaved: () => void;
}

function PublikasiForm({
  slug,
  mosqueSlug,
  publicSettings,
  canEdit,
  onSaved,
  onClearSaved,
}: PublikasiFormProps) {
  const { busy, error, run } = useServerAction();

  const form = useForm({
    defaultValues: publicSettings,
    validators: {
      onSubmit: publicSettingsFormSchema,
    },
    onSubmit: async ({ value }) => {
      onClearSaved();
      const res = await run(
        async () => {
          await updatePublicSettingsFn({
            data: {
              slug,
              ...value,
            },
          });
        },
        { fallbackError: "Gagal menyimpan pengaturan publikasi." }
      );
      if (res.ok) {
        onSaved("Pengaturan publikasi & privasi berhasil disimpan.");
      }
    },
  });

  const publicPreviewLink = slug ? (
    <Button
      variant="outline"
      size="sm"
      nativeButton={false}
      render={
        <Link to="/$slug" params={{ slug: mosqueSlug }} target="_blank" rel="noopener noreferrer" />
      }
    >
      <ExternalLink />
      Lihat Halaman Publik
    </Button>
  ) : (
    <Button
      variant="outline"
      size="sm"
      nativeButton={false}
      render={<Link to="/" target="_blank" rel="noopener noreferrer" />}
    >
      <ExternalLink />
      Lihat Halaman Publik
    </Button>
  );

  return (
    <div className="space-y-4">
      {error && <Alert variant="destructive">{error}</Alert>}

      <Card className="border-amber-500/40 bg-amber-500/5">
        <CardHeader className="pb-2">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
            <div className="space-y-1">
              <CardTitle className="text-sm">Batas Privasi Permanen</CardTitle>
              <CardDescription className="text-foreground/80">
                Data Jamaah, Surat-Menyurat, Dokumen Legalitas privat, Audit Log, dan Temuan
                Internal <strong>tidak pernah</strong> ditampilkan di halaman publik, apa pun
                pengaturan di bawah ini.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
      </Card>

      <form
        noValidate
        className="space-y-6"
        onSubmit={(e) => {
          e.preventDefault();
          void form.handleSubmit();
        }}
      >
        <Card>
          <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="space-y-1">
              <CardTitle>Preferensi Transparansi Halaman Publik</CardTitle>
              <CardDescription>
                Atur informasi apa saja yang dapat diakses jamaah dan masyarakat umum tanpa login.
              </CardDescription>
            </div>
            {publicPreviewLink}
          </CardHeader>
          <CardContent>
            <FieldGroup className="gap-4">
              {PUBLIC_SETTING_OPTIONS.map((option) => (
                <form.Field key={option.key} name={option.key}>
                  {(field) => {
                    const inputId = `pub-${option.key}`;
                    return (
                      <Field
                        orientation="horizontal"
                        data-disabled={!canEdit}
                        className="rounded-lg border p-3.5"
                      >
                        <Checkbox
                          id={inputId}
                          checked={field.state.value}
                          disabled={!canEdit || busy}
                          onCheckedChange={(checked) => {
                            onClearSaved();
                            field.handleChange(checked === true);
                          }}
                        />
                        <FieldContent>
                          <FieldLabel htmlFor={inputId}>{option.title}</FieldLabel>
                          <FieldDescription>{option.description}</FieldDescription>
                        </FieldContent>
                      </Field>
                    );
                  }}
                </form.Field>
              ))}
            </FieldGroup>
          </CardContent>
        </Card>

        {canEdit && (
          <div className="flex justify-end">
            <Button type="submit" disabled={busy}>
              {busy ? "Menyimpan..." : "Simpan Pengaturan"}
            </Button>
          </div>
        )}
      </form>
    </div>
  );
}
