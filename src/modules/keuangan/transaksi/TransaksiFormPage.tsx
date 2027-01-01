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
import { Field, FieldError, FieldGroup, FieldLabel, FieldSet } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import type { FinancialTxType } from "@/db/schema/keuangan";
import { useServerAction } from "@/hooks/use-server-action";
import { formatRupiah } from "@/lib/format";
import type {
  FinancialAccountItem,
  FinancialTransactionItem,
  FundItem,
  LinkableWorkProgramOption,
  TransactionCategoryItem,
  TransactionEditBlockReason,
} from "@/types/keuangan";
import { FUND_RESTRICTION_LABELS, TX_TYPE_LABELS, validateTransferRule } from "../rules";
import {
  createTransactionFormSchema,
  type transactionFormSchema,
  type TransaksiSearchParams,
} from "../schemas";
import { createTransactionFn, updateTransactionFn } from "../server";
import { TransaksiAttachmentField } from "./TransaksiAttachmentField";
import { TransaksiComboboxField, type TransaksiComboboxOption } from "./TransaksiComboboxField";
import { TransaksiProjectedBalanceAlert } from "./TransaksiProjectedBalanceAlert";

const TX_TYPES: FinancialTxType[] = ["INCOME", "EXPENSE", "TRANSFER"];

const EDIT_BLOCK_MESSAGES: Record<TransactionEditBlockReason, string> = {
  NOT_FOUND: "Transaksi tidak ditemukan atau tidak tersedia pada masjid ini.",
  VOIDED: "Transaksi yang sudah dibatalkan (Void) tidak dapat diubah.",
  VERIFIED: "Transaksi yang sudah diverifikasi pengawas tidak dapat diubah.",
  PERIOD_LOCKED:
    "Transaksi berada pada periode bulan yang sudah Tutup Buku (terkunci) sehingga tidak dapat diubah.",
};

const todayJakartaFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function getTodayJakartaIso(): string {
  return todayJakartaFormatter.format(new Date());
}

function cleanReturnSearch(
  search: TransaksiSearchParams,
  resetPage?: boolean
): TransaksiSearchParams {
  const cleaned: TransaksiSearchParams = {};
  if (!resetPage && search.page && search.page > 1) cleaned.page = search.page;
  if (search.pageSize) cleaned.pageSize = search.pageSize;
  if (search.q) cleaned.q = search.q;
  if (search.type) cleaned.type = search.type;
  if (search.fundId) cleaned.fundId = search.fundId;
  if (search.accountId) cleaned.accountId = search.accountId;
  if (search.verificationStatus) cleaned.verificationStatus = search.verificationStatus;
  if (search.status) cleaned.status = search.status;
  return cleaned;
}

export interface TransaksiFormPageProps {
  slug?: string;
  mode: "create" | "edit";
  editing: FinancialTransactionItem | null;
  editBlockReason: TransactionEditBlockReason | null;
  returnSearch: TransaksiSearchParams;
  accounts: FinancialAccountItem[];
  funds: FundItem[];
  categories: TransactionCategoryItem[];
  workPrograms: LinkableWorkProgramOption[];
}

export function TransaksiFormPage({
  slug,
  mode,
  editing,
  editBlockReason,
  returnSearch,
  accounts,
  funds,
  categories,
  workPrograms,
}: TransaksiFormPageProps) {
  const navigate = useNavigate();

  function goBackToList(options?: { resetPage?: boolean }): Promise<void> {
    const nextSearch = cleanReturnSearch(returnSearch, options?.resetPage);
    if (slug) {
      return navigate({
        to: "/app/$slug/keuangan/transaksi",
        params: { slug },
        search: nextSearch,
      });
    }
    return navigate({
      to: "/app/keuangan/transaksi",
      search: nextSearch,
    });
  }

  const isEditBlocked = mode === "edit" && (!editing || editBlockReason !== null);
  const isCreateBlocked =
    mode === "create" && (!accounts.some((a) => a.isActive) || !funds.some((f) => f.isActive));

  const title =
    mode === "edit"
      ? editing
        ? `Edit Transaksi ${editing.txNumber}`
        : "Edit Transaksi"
      : "Catat Transaksi Baru";

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3">
        <div>
          <Button variant="ghost" size="sm" onClick={() => void goBackToList()}>
            <ArrowLeft data-icon="inline-start" />
            <span>Kembali ke Transaksi</span>
          </Button>
        </div>
        <HeadingSmall
          title={title}
          description="Catat penerimaan kas, pengeluaran kas, atau mutasi antar akun/pos dana beserta bukti transaksi."
        />
      </div>

      {isEditBlocked ? (
        <Card>
          <CardContent className="flex flex-col items-start gap-4">
            <Alert variant="destructive">
              <AlertTriangle />
              <AlertTitle>Transaksi Tidak Dapat Diedit</AlertTitle>
              <AlertDescription>
                {EDIT_BLOCK_MESSAGES[editBlockReason ?? "NOT_FOUND"]}
              </AlertDescription>
            </Alert>
            <Button variant="outline" onClick={() => void goBackToList()}>
              Kembali ke Daftar Transaksi
            </Button>
          </CardContent>
        </Card>
      ) : isCreateBlocked ? (
        <Card>
          <CardContent className="flex flex-col items-start gap-4">
            <Alert>
              <AlertTriangle />
              <AlertTitle>Master Data Belum Lengkap</AlertTitle>
              <AlertDescription>
                Minimal 1 akun kas aktif dan 1 pos dana aktif diperlukan sebelum mencatat transaksi.
              </AlertDescription>
            </Alert>
            <Button variant="outline" onClick={() => void goBackToList()}>
              Kembali ke Daftar Transaksi
            </Button>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <TransaksiFormBody
            key={editing?.id ?? "new"}
            slug={slug}
            mode={mode}
            editing={mode === "edit" ? editing : null}
            accounts={accounts}
            funds={funds}
            categories={categories}
            workPrograms={workPrograms}
            onCancel={() => void goBackToList()}
            onSuccess={() => goBackToList({ resetPage: mode === "create" })}
          />
        </Card>
      )}
    </div>
  );
}

function TransaksiFormBody({
  slug,
  mode,
  editing,
  accounts,
  funds,
  categories,
  workPrograms,
  onCancel,
  onSuccess,
}: {
  slug?: string;
  mode: "create" | "edit";
  editing: FinancialTransactionItem | null;
  accounts: FinancialAccountItem[];
  funds: FundItem[];
  categories: TransactionCategoryItem[];
  workPrograms: LinkableWorkProgramOption[];
  onCancel: () => void;
  onSuccess: () => Promise<void>;
}) {
  const router = useRouter();
  const { busy, run } = useServerAction();
  const [navigating, setNavigating] = useState(false);
  const submittingRef = useRef(false);
  const isSubmitting = busy || navigating;
  const [existingFileId, setExistingFileId] = useState<string | null>(
    editing?.attachmentFileId ?? null
  );
  const [existingFileName, setExistingFileName] = useState<string | null>(
    editing?.attachmentFileName ?? null
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const selectableAccounts = useMemo(
    () =>
      accounts.filter(
        (a) => a.isActive || a.id === editing?.accountId || a.id === editing?.destinationAccountId
      ),
    [accounts, editing?.accountId, editing?.destinationAccountId]
  );
  const selectableFunds = useMemo(
    () =>
      funds.filter(
        (f) => f.isActive || f.id === editing?.fundId || f.id === editing?.destinationFundId
      ),
    [funds, editing?.fundId, editing?.destinationFundId]
  );

  const accountOptions = useMemo<TransaksiComboboxOption[]>(
    () =>
      selectableAccounts.map((a) => ({
        value: a.id,
        label: a.name,
      })),
    [selectableAccounts]
  );
  const fundOptions = useMemo<TransaksiComboboxOption[]>(
    () =>
      selectableFunds.map((f) => ({
        value: f.id,
        label: `${f.name} - ${FUND_RESTRICTION_LABELS[f.restrictionType]}`,
      })),
    [selectableFunds]
  );
  const accountById = useMemo(() => new Map(accounts.map((a) => [a.id, a])), [accounts]);
  const fundById = useMemo(() => new Map(funds.map((f) => [f.id, f])), [funds]);
  const programOptions = useMemo<TransaksiComboboxOption[]>(() => {
    const base = workPrograms.map((p) => ({
      value: p.id,
      label: `${p.title} (${p.departmentName})`,
    }));
    if (editing?.workProgramId && !base.some((p) => p.value === editing.workProgramId)) {
      base.push({
        value: editing.workProgramId,
        label: editing.workProgramTitle ?? "Program Kerja",
      });
    }
    return base;
  }, [workPrograms, editing]);

  const fundRestrictionById = useMemo(
    () => new Map(funds.map((f) => [f.id, f.restrictionType])),
    [funds]
  );
  const formSchema = useMemo(
    () => createTransactionFormSchema(fundRestrictionById),
    [fundRestrictionById]
  );

  const initialType: FinancialTxType = editing?.type ?? "INCOME";
  const initialCategoryId =
    editing?.categoryId ??
    (initialType !== "TRANSFER"
      ? (categories.find((c) => c.isActive && c.type === initialType)?.id ?? "")
      : "");

  const defaultValues: z.input<typeof transactionFormSchema> = {
    type: initialType,
    txDate: editing?.txDate ?? getTodayJakartaIso(),
    accountId: editing?.accountId ?? selectableAccounts[0]?.id ?? "",
    destinationAccountId: editing?.destinationAccountId ?? "",
    fundId: editing?.fundId ?? selectableFunds[0]?.id ?? "",
    destinationFundId: editing?.destinationFundId ?? "",
    categoryId: initialCategoryId,
    amount: editing?.amount ?? 0,
    description: editing?.description ?? "",
    workProgramId: editing?.workProgramId ?? "",
    counterpartyName: editing?.counterpartyName ?? "",
    restrictionTransferReason: "",
  };

  const form = useForm({
    defaultValues,
    validators: { onSubmit: formSchema },
    onSubmit: async ({ value }) => {
      if (submittingRef.current || navigating) return;
      submittingRef.current = true;
      const res = await run(
        async () => {
          if (value.type === "TRANSFER") {
            const srcFund = funds.find((f) => f.id === value.fundId);
            const dstFund = funds.find((f) => f.id === value.destinationFundId);
            if (!srcFund || !dstFund) {
              throw new Error("Pos dana sumber dan tujuan wajib dipilih.");
            }
            const rule = validateTransferRule({
              accountId: value.accountId,
              destinationAccountId: value.destinationAccountId,
              fundId: value.fundId,
              destinationFundId: value.destinationFundId,
              sourceFundRestriction: srcFund.restrictionType,
              destinationFundRestriction: dstFund.restrictionType,
              transferReason: value.restrictionTransferReason,
            });
            if (!rule.ok) {
              throw new Error(rule.message);
            }
          }

          let attachmentFileId = existingFileId;
          if (selectedFile) {
            const formData = new FormData();
            formData.append("file", selectedFile);
            formData.append("purpose", "transaction");
            if (slug) formData.append("slug", slug);

            const uploadRes = await fetch("/api/files/upload", {
              method: "POST",
              body: formData,
            });
            const body = (await uploadRes.json()) as { id?: string; error?: string };
            if (!uploadRes.ok || !body.id) {
              throw new Error(body.error ?? "Gagal mengunggah bukti transaksi.");
            }
            attachmentFileId = body.id;
          }

          const payload = {
            slug,
            type: value.type,
            txDate: value.txDate,
            accountId: value.accountId,
            destinationAccountId: value.type === "TRANSFER" ? value.destinationAccountId : null,
            fundId: value.fundId,
            destinationFundId: value.type === "TRANSFER" ? value.destinationFundId : null,
            categoryId: value.type === "TRANSFER" ? null : value.categoryId,
            amount: value.amount,
            description: value.description,
            workProgramId:
              value.type !== "TRANSFER" && value.workProgramId ? value.workProgramId : null,
            counterpartyName: value.type === "TRANSFER" ? null : value.counterpartyName || null,
            restrictionTransferReason:
              value.type === "TRANSFER" ? value.restrictionTransferReason || null : null,
            attachmentFileId,
          };

          if (editing) {
            await updateTransactionFn({ data: { ...payload, id: editing.id } });
          } else {
            await createTransactionFn({ data: payload });
          }
        },
        { fallbackError: "Gagal menyimpan transaksi.", invalidate: false }
      );
      if (res.ok) {
        setNavigating(true);
        toast.add({
          type: "success",
          title: mode === "edit" ? "Transaksi diperbarui" : "Transaksi dicatat",
          description: editing
            ? `Transaksi ${editing.txNumber} berhasil diperbarui.`
            : `Transaksi "${value.description}" berhasil disimpan.`,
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
        title: "Gagal menyimpan transaksi",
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
            {editing?.verificationStatus === "NEEDS_CLARIFICATION" && (
              <Alert>
                <AlertTitle>Menunggu Klarifikasi</AlertTitle>
                <AlertDescription>
                  Catatan pengawas: {editing.verificationNote || "-"}. Menyimpan perubahan akan
                  mengembalikan status menjadi Belum Diverifikasi.
                </AlertDescription>
              </Alert>
            )}

            <div className="grid gap-6 sm:grid-cols-3">
              <form.Field name="type">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="tx-type">Jenis Transaksi</FieldLabel>
                      <Select
                        items={TX_TYPE_LABELS}
                        value={field.state.value}
                        onValueChange={(v) => {
                          if (!v) return;
                          const nextType = v as FinancialTxType;
                          field.handleChange(nextType);
                          if (nextType === "TRANSFER") {
                            form.setFieldValue("categoryId", "");
                            form.setFieldValue("workProgramId", "");
                            form.setFieldValue("counterpartyName", "");
                          } else {
                            const currentCat = categories.find(
                              (c) => c.id === form.getFieldValue("categoryId")
                            );
                            if (!currentCat || currentCat.type !== nextType) {
                              const firstMatching = categories.find(
                                (c) => c.isActive && c.type === nextType
                              );
                              form.setFieldValue("categoryId", firstMatching?.id ?? "");
                            }
                            form.setFieldValue("destinationAccountId", "");
                            form.setFieldValue("destinationFundId", "");
                            form.setFieldValue("restrictionTransferReason", "");
                          }
                        }}
                      >
                        <SelectTrigger id="tx-type" className="w-full" aria-invalid={isInvalid}>
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectGroup>
                            {TX_TYPES.map((t) => (
                              <SelectItem key={t} value={t}>
                                <span className="max-w-full whitespace-normal">
                                  {TX_TYPE_LABELS[t]}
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

              <form.Field name="txDate">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="tx-date">Tanggal Transaksi</FieldLabel>
                      <Input
                        id="tx-date"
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

              <form.Field name="amount">
                {(field) => {
                  const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                  return (
                    <Field data-invalid={isInvalid}>
                      <FieldLabel htmlFor="tx-amount">Nominal (Rp)</FieldLabel>
                      <NumberInput
                        id="tx-amount"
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
            </div>

            <div className="grid gap-6 sm:grid-cols-2">
              <form.Field name="accountId">
                {(field) => {
                  const selectedAccount = accountById.get(field.state.value);
                  return (
                    <TransaksiComboboxField
                      id="tx-account"
                      label="Akun Kas / Bank"
                      placeholder="Cari atau pilih akun"
                      emptyMessage="Akun tidak ditemukan."
                      description={
                        selectedAccount
                          ? `Saldo saat ini: ${formatRupiah(selectedAccount.balance)}`
                          : undefined
                      }
                      options={accountOptions}
                      value={field.state.value}
                      onChange={field.handleChange}
                      onBlur={field.handleBlur}
                      isInvalid={field.state.meta.isTouched && !field.state.meta.isValid}
                      errors={field.state.meta.errors}
                    />
                  );
                }}
              </form.Field>

              <form.Field name="fundId">
                {(field) => {
                  const selectedFund = fundById.get(field.state.value);
                  return (
                    <TransaksiComboboxField
                      id="tx-fund"
                      label="Pos Dana (ISAK 35)"
                      placeholder="Cari atau pilih pos dana"
                      emptyMessage="Pos dana tidak ditemukan."
                      description={
                        selectedFund
                          ? `Saldo saat ini: ${formatRupiah(selectedFund.balance)}`
                          : undefined
                      }
                      options={fundOptions}
                      value={field.state.value}
                      onChange={field.handleChange}
                      onBlur={field.handleBlur}
                      isInvalid={field.state.meta.isTouched && !field.state.meta.isValid}
                      errors={field.state.meta.errors}
                    />
                  );
                }}
              </form.Field>
            </div>

            <form.Subscribe
              selector={(s) => ({
                type: s.values.type,
                accountId: s.values.accountId,
                destinationAccountId: s.values.destinationAccountId,
                fundId: s.values.fundId,
                destinationFundId: s.values.destinationFundId,
                amount: s.values.amount,
              })}
            >
              {({ type, accountId, destinationAccountId, fundId, destinationFundId, amount }) => {
                const isRestrictedToUnrestricted =
                  type === "TRANSFER" &&
                  fundRestrictionById.get(fundId) === "RESTRICTED" &&
                  fundRestrictionById.get(destinationFundId) === "UNRESTRICTED";

                const filteredCategories =
                  type === "TRANSFER"
                    ? []
                    : categories.filter(
                        (c) => c.type === type && (c.isActive || c.id === editing?.categoryId)
                      );
                const categoryItems: Record<string, string> = Object.fromEntries(
                  filteredCategories.map((c) => [
                    c.id,
                    c.isActive ? c.name : `${c.name} (Nonaktif)`,
                  ])
                );

                return (
                  <>
                    <TransaksiProjectedBalanceAlert
                      type={type}
                      accountId={accountId}
                      destinationAccountId={destinationAccountId}
                      fundId={fundId}
                      destinationFundId={destinationFundId}
                      amount={amount}
                      accounts={accounts}
                      funds={funds}
                      editing={editing}
                    />

                    {type === "TRANSFER" ? (
                      <div className="flex flex-col gap-6">
                        <div className="grid gap-6 sm:grid-cols-2">
                          <form.Field name="destinationAccountId">
                            {(field) => {
                              const selectedAccount = accountById.get(field.state.value);
                              return (
                                <TransaksiComboboxField
                                  id="tx-dest-account"
                                  label="Akun Tujuan"
                                  placeholder="Cari atau pilih akun tujuan"
                                  emptyMessage="Akun tidak ditemukan."
                                  description={
                                    selectedAccount
                                      ? `Saldo saat ini: ${formatRupiah(selectedAccount.balance)}`
                                      : undefined
                                  }
                                  options={accountOptions}
                                  value={field.state.value}
                                  onChange={field.handleChange}
                                  onBlur={field.handleBlur}
                                  isInvalid={
                                    field.state.meta.isTouched && !field.state.meta.isValid
                                  }
                                  errors={field.state.meta.errors}
                                />
                              );
                            }}
                          </form.Field>

                          <form.Field name="destinationFundId">
                            {(field) => {
                              const selectedFund = fundById.get(field.state.value);
                              return (
                                <TransaksiComboboxField
                                  id="tx-dest-fund"
                                  label="Pos Dana Tujuan"
                                  placeholder="Cari atau pilih pos dana tujuan"
                                  emptyMessage="Pos dana tidak ditemukan."
                                  description={
                                    selectedFund
                                      ? `Saldo saat ini: ${formatRupiah(selectedFund.balance)}`
                                      : undefined
                                  }
                                  options={fundOptions}
                                  value={field.state.value}
                                  onChange={field.handleChange}
                                  onBlur={field.handleBlur}
                                  isInvalid={
                                    field.state.meta.isTouched && !field.state.meta.isValid
                                  }
                                  errors={field.state.meta.errors}
                                />
                              );
                            }}
                          </form.Field>
                        </div>

                        {isRestrictedToUnrestricted && (
                          <div className="flex flex-col gap-4">
                            <Alert variant="destructive">
                              <AlertTriangle />
                              <AlertTitle>Pemindahan Dana Terikat ke Tidak Terikat</AlertTitle>
                              <AlertDescription>
                                Menurut ISAK 35, pemindahan dari Dana Terikat ke Dana Tidak Terikat
                                wajib disertai alasan yang jelas dan akan dicatat pada jejak audit.
                              </AlertDescription>
                            </Alert>
                            <form.Field name="restrictionTransferReason">
                              {(field) => {
                                const isInvalid =
                                  field.state.meta.isTouched && !field.state.meta.isValid;
                                return (
                                  <Field data-invalid={isInvalid}>
                                    <FieldLabel htmlFor="tx-transfer-reason">
                                      Alasan Pemindahan Dana Terikat (Wajib, min. 5 karakter)
                                    </FieldLabel>
                                    <Textarea
                                      id="tx-transfer-reason"
                                      rows={2}
                                      placeholder="Contoh: Pengembalian dana talangan operasional sesuai musyawarah DKM"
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
                        )}
                      </div>
                    ) : (
                      <div className="flex flex-col gap-6">
                        <div className="grid gap-6 sm:grid-cols-2">
                          <form.Field name="categoryId">
                            {(field) => {
                              const isInvalid =
                                field.state.meta.isTouched && !field.state.meta.isValid;
                              return (
                                <Field data-invalid={isInvalid}>
                                  <FieldLabel htmlFor="tx-cat">Kategori</FieldLabel>
                                  <Select
                                    items={categoryItems}
                                    value={field.state.value}
                                    onValueChange={(v) => {
                                      if (v) field.handleChange(v);
                                    }}
                                  >
                                    <SelectTrigger
                                      id="tx-cat"
                                      className="w-full"
                                      aria-invalid={isInvalid}
                                    >
                                      <SelectValue placeholder="Pilih kategori" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectGroup>
                                        {filteredCategories.map((c) => (
                                          <SelectItem key={c.id} value={c.id}>
                                            <span className="max-w-full whitespace-normal">
                                              {c.isActive ? c.name : `${c.name} (Nonaktif)`}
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

                          <form.Field name="counterpartyName">
                            {(field) => {
                              const isInvalid =
                                field.state.meta.isTouched && !field.state.meta.isValid;
                              return (
                                <Field data-invalid={isInvalid}>
                                  <FieldLabel htmlFor="tx-party">
                                    {type === "INCOME"
                                      ? "Donatur / Sumber (Opsional)"
                                      : "Penerima / Vendor (Opsional)"}
                                  </FieldLabel>
                                  <Input
                                    id="tx-party"
                                    placeholder={
                                      type === "INCOME" ? "Hamba Allah" : "Toko Bangunan / PLN"
                                    }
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

                        <form.Field name="workProgramId">
                          {(field) => (
                            <TransaksiComboboxField
                              id="tx-proker"
                              label="Tautkan ke Program Kerja (Opsional)"
                              placeholder="Cari atau pilih program kerja"
                              emptyMessage="Program kerja tidak ditemukan."
                              description="Hanya program kerja berstatus Disetujui, Berjalan, atau Selesai yang dapat ditautkan."
                              options={programOptions}
                              value={field.state.value}
                              onChange={field.handleChange}
                              onBlur={field.handleBlur}
                              showClear
                            />
                          )}
                        </form.Field>
                      </div>
                    )}
                  </>
                );
              }}
            </form.Subscribe>

            <form.Field name="description">
              {(field) => {
                const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                return (
                  <Field data-invalid={isInvalid}>
                    <FieldLabel htmlFor="tx-desc">Keterangan</FieldLabel>
                    <Textarea
                      id="tx-desc"
                      rows={2}
                      placeholder="Rincian transaksi..."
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

            <TransaksiAttachmentField
              selectedFile={selectedFile}
              existingFileId={existingFileId}
              existingFileName={existingFileName}
              onSelectFile={setSelectedFile}
              onDetachExisting={() => {
                setExistingFileId(null);
                setExistingFileName(null);
              }}
            />
          </FieldGroup>
        </FieldSet>
      </CardContent>

      <CardFooter className="flex-col-reverse justify-end gap-2 border-t sm:flex-row">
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
          <span>
            {isSubmitting
              ? "Menyimpan..."
              : mode === "edit"
                ? "Simpan Perubahan"
                : "Catat Transaksi"}
          </span>
        </Button>
      </CardFooter>
    </form>
  );
}
