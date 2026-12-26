import { useForm } from "@tanstack/react-form";
import { useMemo } from "react";
import type { z } from "zod";
import { NumberInput } from "@/components/number-input";
import { Button } from "@/components/ui/button";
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
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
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
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-none data-[side=right]:md:max-w-lg">
        <SheetHeader className="border-b px-6 py-4 pr-12">
          <SheetTitle>{editing ? "Edit Akun Kas / Bank" : "Tambah Akun Kas / Bank"}</SheetTitle>
          <SheetDescription>
            {editing
              ? "Perbarui informasi atau status aktif akun penyimpanan dana."
              : "Daftarkan akun kas tunai, rekening bank, atau e-wallet/QRIS milik masjid."}
          </SheetDescription>
        </SheetHeader>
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
      </SheetContent>
    </Sheet>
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
  const { busy, run } = useServerAction();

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
      if (res.ok) {
        toast.add({
          type: "success",
          title: "Akun kas ditambahkan",
          description: `Akun "${value.name}" berhasil ditambahkan.`,
        });
        onClose();
        return;
      }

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
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
    >
      <ScrollArea className="min-h-0 flex-1 overflow-hidden">
        <div className="px-6 py-6">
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
                            const isInvalid =
                              field.state.meta.isTouched && !field.state.meta.isValid;
                            return (
                              <Field data-invalid={isInvalid}>
                                <FieldLabel htmlFor="acc-opening-date">
                                  Tanggal Saldo Awal
                                </FieldLabel>
                                <Input
                                  id="acc-opening-date"
                                  type="date"
                                  className="appearance-none max-w-full"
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
                            const isInvalid =
                              field.state.meta.isTouched && !field.state.meta.isValid;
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
        </div>
      </ScrollArea>

      <SheetFooter className="flex-col-reverse border-t px-6 py-4 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" className="px-4" disabled={busy} onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" className="px-6" disabled={busy}>
          {busy && <Spinner data-icon="inline-start" />}
          <span>{busy ? "Menyimpan..." : "Simpan Akun"}</span>
        </Button>
      </SheetFooter>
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
  const { busy, run } = useServerAction();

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
      if (res.ok) {
        toast.add({
          type: "success",
          title: "Akun kas diperbarui",
          description: `Akun "${value.name}" berhasil diperbarui.`,
        });
        onClose();
        return;
      }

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
      className="flex min-h-0 flex-1 flex-col"
      onSubmit={(e) => {
        e.preventDefault();
        void form.handleSubmit();
      }}
    >
      <ScrollArea className="min-h-0 flex-1 overflow-hidden">
        <div className="px-6 py-6">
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
        </div>
      </ScrollArea>

      <SheetFooter className="flex-col-reverse border-t px-6 py-4 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" className="px-4" disabled={busy} onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" className="px-6" disabled={busy}>
          {busy && <Spinner data-icon="inline-start" />}
          <span>{busy ? "Menyimpan..." : "Simpan Perubahan"}</span>
        </Button>
      </SheetFooter>
    </form>
  );
}
