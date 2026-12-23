import { useForm } from "@tanstack/react-form";
import type { z } from "zod";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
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
import type { FinancialAccountType, FundRestrictionType } from "@/db/schema/keuangan";
import { useServerAction } from "@/hooks/use-server-action";
import type { FinancialAccountItem } from "@/types/keuangan";
import { ACCOUNT_TYPE_LABELS, FUND_RESTRICTION_LABELS } from "../rules";
import { createAccountFormSchema, updateAccountFormSchema } from "../schemas";
import { createFinanceAccountFn, updateFinanceAccountFn } from "../server";

const ACCOUNT_TYPES = Object.keys(ACCOUNT_TYPE_LABELS) as FinancialAccountType[];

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

interface AkunFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slug?: string;
  editing: FinancialAccountItem | null;
  activeFunds: ActiveFundOption[];
}

export function AkunFormDialog({
  open,
  onOpenChange,
  slug,
  editing,
  activeFunds,
}: AkunFormDialogProps) {
  const key = `${open ? "open" : "closed"}-${editing?.id ?? "new"}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{editing ? "Edit Akun Kas / Bank" : "Tambah Akun Kas / Bank"}</DialogTitle>
          <DialogDescription>
            {editing
              ? "Perbarui informasi atau status aktif akun penyimpanan dana."
              : "Daftarkan akun kas tunai, rekening bank, atau e-wallet/QRIS milik masjid."}
          </DialogDescription>
        </DialogHeader>
        {editing ? (
          <EditAkunFormBody
            key={key}
            slug={slug}
            editing={editing}
            onClose={() => onOpenChange(false)}
          />
        ) : (
          <CreateAkunFormBody
            key={key}
            slug={slug}
            activeFunds={activeFunds}
            onClose={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function CreateAkunFormBody({
  slug,
  activeFunds,
  onClose,
}: {
  slug?: string;
  activeFunds: ActiveFundOption[];
  onClose: () => void;
}) {
  const { busy, error, run } = useServerAction();

  const fundItems: Record<string, string> = Object.fromEntries(
    activeFunds.map((f) => [f.id, `${f.name} (${FUND_RESTRICTION_LABELS[f.restrictionType]})`])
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
        { fallbackError: "Gagal menambahkan akun kas." }
      );
      if (res.ok) onClose();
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
        <div className="grid gap-3 sm:grid-cols-2">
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
                            {ACCOUNT_TYPE_LABELS[t]}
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

        <div className="grid gap-3 sm:grid-cols-2">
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

        <div className="flex flex-col gap-3">
          <div>
            <p className="text-sm font-medium">Saldo Awal (Opsional)</p>
            <FieldDescription>
              Saldo awal otomatis tercatat sebagai transaksi Pemasukan berkategori &quot;Saldo
              Awal&quot; agar total saldo akun selalu sama dengan total pos dana.
            </FieldDescription>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <form.Field name="openingBalance">
              {(field) => {
                const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                return (
                  <Field data-invalid={isInvalid}>
                    <FieldLabel htmlFor="acc-opening">Nominal Saldo Awal (Rp)</FieldLabel>
                    <Input
                      id="acc-opening"
                      type="number"
                      min={0}
                      step={1}
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) => field.handleChange(Number(e.target.value) || 0)}
                      aria-invalid={isInvalid}
                    />
                    {isInvalid && <FieldError errors={field.state.meta.errors} />}
                  </Field>
                );
              }}
            </form.Field>

            <form.Field name="openingDate">
              {(field) => {
                const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                return (
                  <Field data-invalid={isInvalid}>
                    <FieldLabel htmlFor="acc-opening-date">Tanggal Saldo Awal</FieldLabel>
                    <Input
                      id="acc-opening-date"
                      type="date"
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

          <form.Field name="openingFundId">
            {(field) => {
              const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
              return (
                <Field data-invalid={isInvalid}>
                  <FieldLabel htmlFor="acc-opening-fund">Pos Dana Saldo Awal</FieldLabel>
                  <Select
                    items={fundItems}
                    value={field.state.value}
                    onValueChange={(v) => {
                      if (v) field.handleChange(v);
                    }}
                  >
                    <SelectTrigger
                      id="acc-opening-fund"
                      className="w-full"
                      aria-invalid={isInvalid}
                    >
                      <SelectValue placeholder="Pilih pos dana aktif" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {activeFunds.map((f) => (
                          <SelectItem key={f.id} value={f.id}>
                            {f.name} ({FUND_RESTRICTION_LABELS[f.restrictionType]})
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
      </FieldGroup>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? "Menyimpan..." : "Simpan Akun"}
        </Button>
      </div>
    </form>
  );
}

function EditAkunFormBody({
  slug,
  editing,
  onClose,
}: {
  slug?: string;
  editing: FinancialAccountItem;
  onClose: () => void;
}) {
  const { busy, error, run } = useServerAction();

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
        { fallbackError: "Gagal memperbarui akun kas." }
      );
      if (res.ok) onClose();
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
        <div className="grid gap-3 sm:grid-cols-2">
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
                    <SelectTrigger id="acc-edit-type" className="w-full" aria-invalid={isInvalid}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {ACCOUNT_TYPES.map((t) => (
                          <SelectItem key={t} value={t}>
                            {ACCOUNT_TYPE_LABELS[t]}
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

        <div className="grid gap-3 sm:grid-cols-2">
          <form.Field name="accountNumber">
            {(field) => {
              const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
              return (
                <Field data-invalid={isInvalid}>
                  <FieldLabel htmlFor="acc-edit-num">Nomor Rekening / Akun (Opsional)</FieldLabel>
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

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? "Menyimpan..." : "Simpan Perubahan"}
        </Button>
      </div>
    </form>
  );
}
