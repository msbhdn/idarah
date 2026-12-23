import { useForm } from "@tanstack/react-form";
import { AlertTriangle, ExternalLink, Upload } from "lucide-react";
import { useState } from "react";
import type { z } from "zod";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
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
import { Textarea } from "@/components/ui/textarea";
import type { FinancialTxType } from "@/db/schema/keuangan";
import { useServerAction } from "@/hooks/use-server-action";
import { formatFileSize, formatRupiah } from "@/lib/format";
import type {
  FinancialAccountItem,
  FinancialTransactionItem,
  FundItem,
  LinkableWorkProgramOption,
  TransactionCategoryItem,
} from "@/types/keuangan";
import { FUND_RESTRICTION_LABELS, TX_TYPE_LABELS, validateTransferRule } from "../rules";
import { transactionFormSchema } from "../schemas";
import { createTransactionFn, updateTransactionFn } from "../server";

const TX_TYPES: FinancialTxType[] = ["INCOME", "EXPENSE", "TRANSFER"];
const NO_PROGRAM_VALUE = "__NONE__";

const todayJakartaFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jakarta",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function getTodayJakartaIso(): string {
  return todayJakartaFormatter.format(new Date());
}

function getProjectedBalanceAfterTx(
  entityId: string,
  currentBalance: number,
  nextAmount: number,
  editing: FinancialTransactionItem | null,
  isAccount: boolean
): number {
  let baseBalance = currentBalance;
  if (editing && editing.status === "POSTED") {
    const srcId = isAccount ? editing.accountId : editing.fundId;
    const dstId = isAccount ? editing.destinationAccountId : editing.destinationFundId;
    if (editing.type === "INCOME" && srcId === entityId) {
      baseBalance -= editing.amount;
    } else if (editing.type === "EXPENSE" && srcId === entityId) {
      baseBalance += editing.amount;
    } else if (editing.type === "TRANSFER") {
      if (srcId === entityId) baseBalance += editing.amount;
      if (dstId === entityId) baseBalance -= editing.amount;
    }
  }
  return baseBalance - (Number.isFinite(nextAmount) ? nextAmount : 0);
}

export interface TransaksiFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slug?: string;
  editing: FinancialTransactionItem | null;
  accounts: FinancialAccountItem[];
  funds: FundItem[];
  categories: TransactionCategoryItem[];
  workPrograms: LinkableWorkProgramOption[];
}

export function TransaksiFormDialog({
  open,
  onOpenChange,
  slug,
  editing,
  accounts,
  funds,
  categories,
  workPrograms,
}: TransaksiFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>
            {editing ? `Edit Transaksi ${editing.txNumber}` : "Catat Transaksi Baru"}
          </DialogTitle>
          <DialogDescription>
            Catat pemasukan, pengeluaran, atau mutasi antar akun/pos dana beserta bukti transaksi.
          </DialogDescription>
        </DialogHeader>
        <TransaksiFormBody
          key={`${open ? "open" : "closed"}-${editing?.id ?? "new"}`}
          slug={slug}
          editing={editing}
          accounts={accounts}
          funds={funds}
          categories={categories}
          workPrograms={workPrograms}
          onClose={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function TransaksiFormBody({
  slug,
  editing,
  accounts,
  funds,
  categories,
  workPrograms,
  onClose,
}: Omit<TransaksiFormDialogProps, "open" | "onOpenChange"> & { onClose: () => void }) {
  const { busy, error, run } = useServerAction();
  const [existingFileId, setExistingFileId] = useState<string | null>(
    editing?.attachmentFileId ?? null
  );
  const [existingFileName, setExistingFileName] = useState<string | null>(
    editing?.attachmentFileName ?? null
  );
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const selectableAccounts = accounts.filter(
    (a) => a.isActive || a.id === editing?.accountId || a.id === editing?.destinationAccountId
  );
  const selectableFunds = funds.filter(
    (f) => f.isActive || f.id === editing?.fundId || f.id === editing?.destinationFundId
  );

  const accountItems: Record<string, string> = Object.fromEntries(
    selectableAccounts.map((a) => [a.id, `${a.name} (${formatRupiah(a.balance)})`])
  );
  const fundItems: Record<string, string> = Object.fromEntries(
    selectableFunds.map((f) => [
      f.id,
      `${f.name} - ${FUND_RESTRICTION_LABELS[f.restrictionType]} (${formatRupiah(f.balance)})`,
    ])
  );
  const programItems: Record<string, string> = {
    [NO_PROGRAM_VALUE]: "Tidak ditautkan",
    ...Object.fromEntries(workPrograms.map((p) => [p.id, `${p.title} (${p.departmentName})`])),
  };
  if (editing?.workProgramId && !programItems[editing.workProgramId]) {
    programItems[editing.workProgramId] = editing.workProgramTitle ?? "Program Kerja";
  }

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
    workProgramId: editing?.workProgramId ?? NO_PROGRAM_VALUE,
    counterpartyName: editing?.counterpartyName ?? "",
    restrictionTransferReason: "",
  };

  const form = useForm({
    defaultValues,
    validators: { onSubmit: transactionFormSchema },
    onSubmit: async ({ value }) => {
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
              value.type !== "TRANSFER" && value.workProgramId !== NO_PROGRAM_VALUE
                ? value.workProgramId
                : null,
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
        { fallbackError: "Gagal menyimpan transaksi." }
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
      {editing?.verificationStatus === "NEEDS_CLARIFICATION" && (
        <Alert>
          <AlertTitle>Menunggu Klarifikasi</AlertTitle>
          <AlertDescription>
            Catatan pengawas: {editing.verificationNote || "-"}. Menyimpan perubahan akan
            mengembalikan status menjadi Belum Diverifikasi.
          </AlertDescription>
        </Alert>
      )}

      <FieldGroup className="gap-4">
        <div className="grid gap-3 sm:grid-cols-3">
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
                        form.setFieldValue("workProgramId", NO_PROGRAM_VALUE);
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
                            {TX_TYPE_LABELS[t]}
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
                  <Input
                    id="tx-amount"
                    type="number"
                    min={1}
                    step={1}
                    value={field.state.value || ""}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(Number(e.target.value) || 0)}
                    aria-invalid={isInvalid}
                  />
                  {isInvalid && <FieldError errors={field.state.meta.errors} />}
                </Field>
              );
            }}
          </form.Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <form.Field name="accountId">
            {(field) => {
              const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
              return (
                <Field data-invalid={isInvalid}>
                  <FieldLabel htmlFor="tx-account">Akun Kas / Bank</FieldLabel>
                  <Select
                    items={accountItems}
                    value={field.state.value}
                    onValueChange={(v) => {
                      if (v) field.handleChange(v);
                    }}
                  >
                    <SelectTrigger id="tx-account" className="w-full" aria-invalid={isInvalid}>
                      <SelectValue placeholder="Pilih akun" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {selectableAccounts.map((a) => (
                          <SelectItem key={a.id} value={a.id}>
                            {a.name} ({formatRupiah(a.balance)})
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

          <form.Field name="fundId">
            {(field) => {
              const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
              return (
                <Field data-invalid={isInvalid}>
                  <FieldLabel htmlFor="tx-fund">Pos Dana (ISAK 35)</FieldLabel>
                  <Select
                    items={fundItems}
                    value={field.state.value}
                    onValueChange={(v) => {
                      if (v) field.handleChange(v);
                    }}
                  >
                    <SelectTrigger id="tx-fund" className="w-full" aria-invalid={isInvalid}>
                      <SelectValue placeholder="Pilih pos dana" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectGroup>
                        {selectableFunds.map((f) => (
                          <SelectItem key={f.id} value={f.id}>
                            {f.name} - {FUND_RESTRICTION_LABELS[f.restrictionType]} (
                            {formatRupiah(f.balance)})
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
            const warnings: string[] = [];
            if ((type === "EXPENSE" || type === "TRANSFER") && amount > 0) {
              if (type === "EXPENSE" || accountId !== destinationAccountId) {
                const srcAcc = accounts.find((a) => a.id === accountId);
                if (srcAcc) {
                  const projected = getProjectedBalanceAfterTx(
                    srcAcc.id,
                    srcAcc.balance,
                    amount,
                    editing,
                    true
                  );
                  if (projected < 0) {
                    warnings.push(`saldo akun "${srcAcc.name}" menjadi ${formatRupiah(projected)}`);
                  }
                }
              }
              if (type === "EXPENSE" || fundId !== destinationFundId) {
                const srcFund = funds.find((f) => f.id === fundId);
                if (srcFund) {
                  const projected = getProjectedBalanceAfterTx(
                    srcFund.id,
                    srcFund.balance,
                    amount,
                    editing,
                    false
                  );
                  if (projected < 0) {
                    warnings.push(
                      `saldo pos dana "${srcFund.name}" menjadi ${formatRupiah(projected)}`
                    );
                  }
                }
              }
            }

            const srcFund = funds.find((f) => f.id === fundId);
            const dstFund = funds.find((f) => f.id === destinationFundId);
            const isRestrictedToUnrestricted =
              type === "TRANSFER" &&
              srcFund?.restrictionType === "RESTRICTED" &&
              dstFund?.restrictionType === "UNRESTRICTED";

            const filteredCategories =
              type === "TRANSFER"
                ? []
                : categories.filter(
                    (c) => c.type === type && (c.isActive || c.id === editing?.categoryId)
                  );
            const categoryItems: Record<string, string> = Object.fromEntries(
              filteredCategories.map((c) => [c.id, c.isActive ? c.name : `${c.name} (Nonaktif)`])
            );

            return (
              <>
                {warnings.length > 0 && (
                  <Alert>
                    <AlertTriangle />
                    <AlertTitle>Peringatan Saldo Negatif</AlertTitle>
                    <AlertDescription>
                      Perhatian: Transaksi ini membuat {warnings.join(" dan ")}. Penyimpanan tetap
                      diizinkan untuk pencatatan mundur / talangan.
                    </AlertDescription>
                  </Alert>
                )}

                {type === "TRANSFER" ? (
                  <div className="flex flex-col gap-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <form.Field name="destinationAccountId">
                        {(field) => {
                          const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                          return (
                            <Field data-invalid={isInvalid}>
                              <FieldLabel htmlFor="tx-dest-account">Akun Tujuan</FieldLabel>
                              <Select
                                items={accountItems}
                                value={field.state.value}
                                onValueChange={(v) => {
                                  if (v) field.handleChange(v);
                                }}
                              >
                                <SelectTrigger
                                  id="tx-dest-account"
                                  className="w-full"
                                  aria-invalid={isInvalid}
                                >
                                  <SelectValue placeholder="Pilih akun tujuan" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectGroup>
                                    {selectableAccounts.map((a) => (
                                      <SelectItem key={a.id} value={a.id}>
                                        {a.name} ({formatRupiah(a.balance)})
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

                      <form.Field name="destinationFundId">
                        {(field) => {
                          const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                          return (
                            <Field data-invalid={isInvalid}>
                              <FieldLabel htmlFor="tx-dest-fund">Pos Dana Tujuan</FieldLabel>
                              <Select
                                items={fundItems}
                                value={field.state.value}
                                onValueChange={(v) => {
                                  if (v) field.handleChange(v);
                                }}
                              >
                                <SelectTrigger
                                  id="tx-dest-fund"
                                  className="w-full"
                                  aria-invalid={isInvalid}
                                >
                                  <SelectValue placeholder="Pilih pos dana tujuan" />
                                </SelectTrigger>
                                <SelectContent>
                                  <SelectGroup>
                                    {selectableFunds.map((f) => (
                                      <SelectItem key={f.id} value={f.id}>
                                        {f.name} - {FUND_RESTRICTION_LABELS[f.restrictionType]} (
                                        {formatRupiah(f.balance)})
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

                    {isRestrictedToUnrestricted && (
                      <div className="flex flex-col gap-3">
                        <Alert variant="destructive">
                          <AlertTriangle />
                          <AlertTitle>Pemindahan Dana Terikat ke Tidak Terikat</AlertTitle>
                          <AlertDescription>
                            Menurut ISAK 35, pemindahan dari Dana Terikat ke Dana Tidak Terikat
                            wajib disertai alasan yang jelas dan akan dicatat pada jejak audit.
                          </AlertDescription>
                        </Alert>
                        <form.Field name="restrictionTransferReason">
                          {(field) => (
                            <Field>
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
                              />
                            </Field>
                          )}
                        </form.Field>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="flex flex-col gap-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <form.Field name="categoryId">
                        {(field) => {
                          const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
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
                                        {c.isActive ? c.name : `${c.name} (Nonaktif)`}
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
                          const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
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
                        <Field>
                          <FieldLabel htmlFor="tx-proker">
                            Tautkan ke Program Kerja (Opsional)
                          </FieldLabel>
                          <Select
                            items={programItems}
                            value={field.state.value}
                            onValueChange={(v) => {
                              if (v) field.handleChange(v);
                            }}
                          >
                            <SelectTrigger id="tx-proker" className="w-full">
                              <SelectValue placeholder="Tidak ditautkan" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectGroup>
                                <SelectItem value={NO_PROGRAM_VALUE}>Tidak ditautkan</SelectItem>
                                {workPrograms.map((p) => (
                                  <SelectItem key={p.id} value={p.id}>
                                    {p.title} ({p.departmentName})
                                  </SelectItem>
                                ))}
                                {editing?.workProgramId &&
                                  !workPrograms.some((p) => p.id === editing.workProgramId) && (
                                    <SelectItem value={editing.workProgramId}>
                                      {editing.workProgramTitle ?? "Program Kerja"}
                                    </SelectItem>
                                  )}
                              </SelectGroup>
                            </SelectContent>
                          </Select>
                          <FieldDescription>
                            Hanya program kerja berstatus Disetujui, Berjalan, atau Selesai yang
                            dapat ditautkan.
                          </FieldDescription>
                        </Field>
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

        <Field>
          <FieldLabel htmlFor="tx-file">Bukti / Kwitansi (Opsional)</FieldLabel>
          <Input
            id="tx-file"
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf,.docx,.xlsx"
            onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
          />
          {selectedFile ? (
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <Upload className="size-3 shrink-0" />
              {selectedFile.name} ({formatFileSize(selectedFile.size)})
            </p>
          ) : (
            existingFileId && (
              <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                <a
                  href={`/api/files/${existingFileId}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-primary hover:underline"
                >
                  <ExternalLink className="size-3 shrink-0" />
                  {existingFileName ?? "Lihat bukti terlampir"}
                </a>
                <Button
                  type="button"
                  variant="link"
                  size="xs"
                  className="h-auto p-0 text-destructive"
                  onClick={() => {
                    setExistingFileId(null);
                    setExistingFileName(null);
                  }}
                >
                  Lepas berkas
                </Button>
              </div>
            )
          )}
        </Field>
      </FieldGroup>

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose}>
          Batal
        </Button>
        <Button type="submit" disabled={busy}>
          {busy ? "Menyimpan..." : editing ? "Simpan Perubahan" : "Catat Transaksi"}
        </Button>
      </div>
    </form>
  );
}
