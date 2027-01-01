import { useForm } from "@tanstack/react-form";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import type { z } from "zod";
import { HeadingSmall } from "@/components/heading-small";
import { NumberInput } from "@/components/number-input";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldSet,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "@/components/ui/toast";
import type { FinancialAccountType, FundRestrictionType } from "@/db/schema/keuangan";
import { useServerAction } from "@/hooks/use-server-action";
import type { FinancialAccountItem } from "@/types/keuangan";
import { ACCOUNT_TYPE_LABELS, FUND_RESTRICTION_LABELS } from "../rules";
import { createAccountFormSchema, updateAccountFormSchema } from "../schemas";
import { createFinanceAccountFn, updateFinanceAccountFn } from "../server";

const ACCOUNT_TYPES = Object.keys(ACCOUNT_TYPE_LABELS) as FinancialAccountType[];

type ComboboxOption = { value: string; label: string };

const todayJakartaFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function getTodayJakartaIso(): string {
  return todayJakartaFormatter.format(new Date());
}

export interface ActiveFundOption {
  id: string;
  name: string;
  restrictionType: FundRestrictionType;
}

export type EditableAccountData = Pick<
  FinancialAccountItem,
  "id" | "name" | "accountType" | "accountNumber" | "accountHolder" | "isActive"
>;

interface AkunFormPageProps {
  slug?: string;
  mode: "create" | "edit";
  editing: EditableAccountData | null;
  notFound: boolean;
  activeFunds: ActiveFundOption[];
}

export function AkunFormPage({ slug, mode, editing, notFound, activeFunds }: AkunFormPageProps) {
  const navigate = useNavigate();

  function goBackToList(): Promise<void> {
    if (slug) {
      return navigate({ to: "/app/$slug/keuangan/akun", params: { slug } });
    }
    return navigate({ to: "/app/keuangan/akun" });
  }

  const title =
    mode === "edit" && editing
      ? `Edit Akun ${editing.name}`
      : mode === "edit"
        ? "Edit Akun Kas / Bank"
        : "Tambah Akun Kas / Bank";
  const description =
    mode === "edit"
      ? "Perbarui informasi atau status aktif akun penyimpanan dana."
      : "Daftarkan akun kas tunai, rekening bank, atau e-wallet/QRIS milik masjid.";

  const isMissingAccount = mode === "edit" && (notFound || !editing);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <div>
          <Button variant="ghost" size="sm" onClick={() => void goBackToList()}>
            <ArrowLeft data-icon="inline-start" />
            <span>Kembali ke Akun Kas</span>
          </Button>
        </div>
        <HeadingSmall title={title} description={description} />
      </div>

      {isMissingAccount ? (
        <Card>
          <CardContent className="flex flex-col items-start gap-4">
            <Alert variant="destructive">
              <AlertTriangle />
              <AlertTitle>Akun Kas Tidak Ditemukan</AlertTitle>
              <AlertDescription>
                Akun kas tidak ditemukan atau tidak tersedia pada masjid ini.
              </AlertDescription>
            </Alert>
            <Button variant="outline" onClick={() => void goBackToList()}>
              Kembali ke Daftar Akun Kas
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          {mode === "edit" && editing ? (
            <EditAkunFormBody
              key={editing.id}
              slug={slug}
              editing={editing}
              onCancel={() => void goBackToList()}
              onSuccess={goBackToList}
            />
          ) : (
            <CreateAkunFormBody
              key="new"
              slug={slug}
              activeFunds={activeFunds}
              onCancel={() => void goBackToList()}
              onSuccess={goBackToList}
            />
          )}
        </Card>
      )}
    </div>
  );
}

function CreateAkunFormBody({
  slug,
  activeFunds,
  onCancel,
  onSuccess,
}: {
  slug?: string;
  activeFunds: ActiveFundOption[];
  onCancel: () => void;
  onSuccess: () => Promise<void>;
}) {
  const router = useRouter();
  const { busy, run } = useServerAction();
  const [navigating, setNavigating] = useState(false);
  const submittingRef = useRef(false);
  const isSubmitting = busy || navigating;

  const fundOptions = useMemo<ComboboxOption[]>(
    () =>
      activeFunds.map((f) => ({
        value: f.id,
        label: `${f.name} (${FUND_RESTRICTION_LABELS[f.restrictionType]})`,
      })),
    [activeFunds]
  );

  const defaultValues: z.input<typeof createAccountFormSchema> = {
    name: "",
    accountType: "CASH",
    accountNumber: "",
    accountHolder: "",
    openingBalance: 0,
    openingFundId: activeFunds[0]?.id ?? "",
    openingDate: getTodayJakartaIso(),
  };

  const form = useForm({
    defaultValues,
    validators: { onSubmit: createAccountFormSchema },
    onSubmit: async ({ value }) => {
      if (submittingRef.current || navigating) return;
      submittingRef.current = true;
      const res = await run(
        () =>
          createFinanceAccountFn({
            data: {
              slug,
              name: value.name,
              accountType: value.accountType,
              accountNumber: value.accountNumber || null,
              accountHolder: value.accountHolder || null,
              openingBalance: value.openingBalance,
              openingFundId: value.openingBalance > 0 ? value.openingFundId : null,
              openingDate: value.openingBalance > 0 ? value.openingDate : null,
            },
          }),
        { fallbackError: "Gagal menambahkan akun kas.", invalidate: false }
      );
      if (res.ok) {
        setNavigating(true);
        toast.add({
          type: "success",
          title: "Akun kas ditambahkan",
          description: `Akun "${value.name}" berhasil ditambahkan.`,
        });
        try {
          await router.invalidate();
          await onSuccess();
        } catch {
          submittingRef.current = false;
          setNavigating(false);
        }
        return;
      }

      submittingRef.current = false;
      toast.add({
        type: "error",
        title: "Gagal menambahkan akun kas",
        description: res.error,
      });
    },
  });

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
    >
      <CardContent>
        <FieldSet className="min-w-0">
          <FieldGroup>
            <div className="grid gap-6 sm:grid-cols-2">
              <form.Field name="name">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="acc-name">Nama Akun</FieldLabel>
                      <Input
                        id="acc-name"
                        placeholder="Kas Tunai Sekretariat"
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

              <form.Field name="accountType">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="acc-type">Jenis Akun</FieldLabel>
                      <Select
                        items={ACCOUNT_TYPE_LABELS}
                        value={field.state.value}
                        onValueChange={(v) => {
                          if (v) field.handleChange(v as FinancialAccountType);
                        }}
                      >
                        <SelectTrigger id="acc-type" className="w-full" aria-invalid={isInvalid}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {ACCOUNT_TYPES.map((t) => (
                              <SelectItem key={t} value={t}>
                                <span className="max-w-full whitespace-normal">
                                  {ACCOUNT_TYPE_LABELS[t]}
                                </span>
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                      {isInvalid && <FieldError errors={field.state.meta.errors} />}
                    </Field>
                  );
                }}
              </form.Field>
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
              <form.Field name="accountNumber">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="acc-num">Nomor Rekening / Akun (Opsional)</FieldLabel>
                      <Input
                        id="acc-num"
                        placeholder="7123456789"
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

              <form.Field name="accountHolder">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="acc-holder">Atas Nama (Opsional)</FieldLabel>
                      <Input
                        id="acc-holder"
                        placeholder="DKM Al-Ikhlas"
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
            </div>

            <Separator />

            <div className="flex flex-col gap-6">
              <div>
                <p className="text-sm font-medium">Saldo Awal (Opsional)</p>
                <FieldDescription>
                  Saldo awal otomatis tercatat sebagai transaksi Penerimaan Kas berkategori
                  &quot;Saldo Awal&quot; agar total saldo akun selalu sama dengan total pos dana.
                </FieldDescription>
              </div>

              <form.Field name="openingBalance">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="acc-opening">Nominal Saldo Awal (Rp)</FieldLabel>
                      <NumberInput
                        id="acc-opening"
                        min={0}
                        value={field.state.value}
                        onBlur={field.handleBlur}
                        onValueChange={field.handleChange}
                        aria-invalid={isInvalid}
                      />
                      {isInvalid && <FieldError errors={field.state.meta.errors} />}
                    </Field>
                  );
                }}
              </form.Field>

              <form.Subscribe selector={(s) => s.values.openingBalance > 0}>
                {(hasOpeningBalance) =>
                  hasOpeningBalance && (
                    <>
                      <form.Field name="openingDate">
                        {(field) => {
                          const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                          return (
                            <Field data-invalid={isInvalid}>
                              <FieldLabel htmlFor="acc-opening-date">Tanggal Saldo Awal</FieldLabel>
                              <Input
                                id="acc-opening-date"
                                type="date"
                                className="max-w-full appearance-none"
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

                      <form.Field name="openingFundId">
                        {(field) => {
                          const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                          const selectedFund =
                            fundOptions.find((opt) => opt.value === field.state.value) ?? null;
                          return (
                            <Field data-invalid={isInvalid}>
                              <FieldLabel htmlFor="acc-opening-fund">
                                Pos Dana Saldo Awal
                              </FieldLabel>
                              <Combobox
                                items={fundOptions}
                                value={selectedFund}
                                onValueChange={(opt) => field.handleChange(opt?.value ?? "")}
                                isItemEqualToValue={(item, val) => item.value === val.value}
                                autoHighlight
                              >
                                <ComboboxInput
                                  id="acc-opening-fund"
                                  placeholder="Cari atau pilih pos dana aktif"
                                  onBlur={field.handleBlur}
                                  aria-invalid={isInvalid}
                                />
                                <ComboboxContent>
                                  <ComboboxEmpty>
                                    {activeFunds.length === 0
                                      ? "Belum ada pos dana aktif. Buat pos dana terlebih dahulu."
                                      : "Pos dana tidak ditemukan."}
                                  </ComboboxEmpty>
                                  <ComboboxList>
                                    {(item: ComboboxOption) => (
                                      <ComboboxItem key={item.value} value={item}>
                                        <span className="max-w-full whitespace-normal">
                                          {item.label}
                                        </span>
                                      </ComboboxItem>
                                    )}
                                  </ComboboxList>
                                </ComboboxContent>
                              </Combobox>
                              {activeFunds.length === 0 && (
                                <FieldDescription>
                                  Belum ada pos dana aktif. Buat pos dana terlebih dahulu sebelum
                                  mengisi saldo awal.
                                </FieldDescription>
                              )}
                              {isInvalid && <FieldError errors={field.state.meta.errors} />}
                            </Field>
                          );
                        }}
                      </form.Field>
                    </>
                  )
                }
              </form.Subscribe>
            </div>
          </FieldGroup>
        </FieldSet>
      </CardContent>

      <CardFooter className="flex-col-reverse gap-2 border-t pt-6 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          className="px-4"
          disabled={isSubmitting}
          onClick={onCancel}
        >
          Batal
        </Button>
        <Button type="submit" className="px-6" disabled={isSubmitting}>
          {isSubmitting && <Spinner data-icon="inline-start" />}
          <span>{isSubmitting ? "Menyimpan..." : "Simpan Akun"}</span>
        </Button>
      </CardFooter>
    </form>
  );
}

function EditAkunFormBody({
  slug,
  editing,
  onCancel,
  onSuccess,
}: {
  slug?: string;
  editing: EditableAccountData;
  onCancel: () => void;
  onSuccess: () => Promise<void>;
}) {
  const router = useRouter();
  const { busy, run } = useServerAction();
  const [navigating, setNavigating] = useState(false);
  const submittingRef = useRef(false);
  const isSubmitting = busy || navigating;

  const defaultValues: z.input<typeof updateAccountFormSchema> = {
    name: editing.name,
    accountType: editing.accountType,
    accountNumber: editing.accountNumber ?? "",
    accountHolder: editing.accountHolder ?? "",
    isActive: editing.isActive,
  };

  const form = useForm({
    defaultValues,
    validators: { onSubmit: updateAccountFormSchema },
    onSubmit: async ({ value }) => {
      if (submittingRef.current || navigating) return;
      submittingRef.current = true;
      const res = await run(
        () =>
          updateFinanceAccountFn({
            data: {
              slug,
              id: editing.id,
              name: value.name,
              accountType: value.accountType,
              accountNumber: value.accountNumber || null,
              accountHolder: value.accountHolder || null,
              isActive: value.isActive,
            },
          }),
        { fallbackError: "Gagal memperbarui akun kas.", invalidate: false }
      );
      if (res.ok) {
        setNavigating(true);
        toast.add({
          type: "success",
          title: "Akun kas diperbarui",
          description: `Akun "${value.name}" berhasil diperbarui.`,
        });
        try {
          await router.invalidate();
          await onSuccess();
        } catch {
          submittingRef.current = false;
          setNavigating(false);
        }
        return;
      }

      submittingRef.current = false;
      toast.add({
        type: "error",
        title: "Gagal memperbarui akun kas",
        description: res.error,
      });
    },
  });

  return (
    <form
      noValidate
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
    >
      <CardContent>
        <FieldSet className="min-w-0">
          <FieldGroup>
            <div className="grid gap-6 sm:grid-cols-2">
              <form.Field name="name">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="acc-edit-name">Nama Akun</FieldLabel>
                      <Input
                        id="acc-edit-name"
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

              <form.Field name="accountType">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="acc-edit-type">Jenis Akun</FieldLabel>
                      <Select
                        items={ACCOUNT_TYPE_LABELS}
                        value={field.state.value}
                        onValueChange={(v) => {
                          if (v) field.handleChange(v as FinancialAccountType);
                        }}
                      >
                        <SelectTrigger
                          id="acc-edit-type"
                          className="w-full"
                          aria-invalid={isInvalid}
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {ACCOUNT_TYPES.map((t) => (
                              <SelectItem key={t} value={t}>
                                <span className="max-w-full whitespace-normal">
                                  {ACCOUNT_TYPE_LABELS[t]}
                                </span>
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>
                      {isInvalid && <FieldError errors={field.state.meta.errors} />}
                    </Field>
                  );
                }}
              </form.Field>
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
              <form.Field name="accountNumber">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="acc-edit-num">
                        Nomor Rekening / Akun (Opsional)
                      </FieldLabel>
                      <Input
                        id="acc-edit-num"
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

              <form.Field name="accountHolder">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="acc-edit-holder">Atas Nama (Opsional)</FieldLabel>
                      <Input
                        id="acc-edit-holder"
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
            </div>

            <form.Field name="isActive">
              {(field) => (
                <Field orientation="horizontal">
                  <Checkbox
                    id="acc-edit-active"
                    checked={field.state.value}
                    onCheckedChange={(v) => field.handleChange(v === true)}
                  />
                  <FieldLabel htmlFor="acc-edit-active" className="cursor-pointer font-normal">
                    Akun aktif (dapat dipilih pada transaksi baru)
                  </FieldLabel>
                </Field>
              )}
            </form.Field>
          </FieldGroup>
        </FieldSet>
      </CardContent>

      <CardFooter className="flex-col-reverse gap-2 border-t pt-6 sm:flex-row sm:justify-end">
        <Button
          type="button"
          variant="outline"
          className="px-4"
          disabled={isSubmitting}
          onClick={onCancel}
        >
          Batal
        </Button>
        <Button type="submit" className="px-6" disabled={isSubmitting}>
          {isSubmitting && <Spinner data-icon="inline-start" />}
          <span>{isSubmitting ? "Menyimpan..." : "Simpan Perubahan"}</span>
        </Button>
      </CardFooter>
    </form>
  );
}
