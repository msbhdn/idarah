import { useState } from "react";
import { useForm } from "@tanstack/react-form";
import type { z } from "zod";
import { TurnstileWidget } from "@/components/turnstile-widget";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "@/components/ui/toast";
import { useServerAction } from "@/hooks/use-server-action";
import { formatDate } from "@/lib/format";
import {
  SUPPORT_COMMENTS_PAGE_SIZE,
  supportCommentFormSchema,
  type PublicSupportComment,
} from "./schemas";
import { createSupportCommentFn, listSupportCommentsFn } from "./server";

export interface DonateCommentsSectionProps {
  initialComments: PublicSupportComment[];
  initialHasMore: boolean;
  initialTotalCount: number;
  turnstileSiteKey?: string | null;
}

/** Form kirim dan daftar komentar/doa publik pada halaman /donate. */
export function DonateCommentsSection({
  initialComments,
  initialHasMore,
  initialTotalCount,
  turnstileSiteKey = null,
}: DonateCommentsSectionProps) {
  const [comments, setComments] = useState<PublicSupportComment[]>(initialComments);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [totalCount, setTotalCount] = useState(initialTotalCount);
  const [loadingMore, setLoadingMore] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [turnstileResetKey, setTurnstileResetKey] = useState(0);
  const { busy, run } = useServerAction();

  const defaultValues: z.input<typeof supportCommentFormSchema> = {
    authorName: "",
    authorEmail: "",
    body: "",
    website: "",
  };

  const form = useForm({
    defaultValues,
    validators: {
      onSubmit: supportCommentFormSchema,
    },
    onSubmit: async ({ value }) => {
      const res = await run(
        () =>
          createSupportCommentFn({
            data: {
              ...value,
              turnstileToken: turnstileToken || undefined,
            },
          }),
        { fallbackError: "Gagal mengirim komentar. Silakan coba lagi.", invalidate: false }
      );
      if (turnstileSiteKey) {
        setTurnstileResetKey((prev) => prev + 1);
      }
      if (res.ok) {
        const created = res.data.comment;
        if (created) {
          setComments((prev) => [created, ...prev]);
          setTotalCount((prev) => prev + 1);
        }
        form.reset();
        toast.add({
          type: "success",
          title: "Komentar terkirim",
          description: "Terima kasih, komentar dan doa Anda telah ditampilkan.",
        });
        return;
      }

      toast.add({
        type: "error",
        title: "Gagal mengirim komentar",
        description: res.error,
      });
    },
  });

  async function handleLoadMore() {
    setLoadingMore(true);
    try {
      const next = await listSupportCommentsFn({
        data: {
          offset: comments.length,
          limit: SUPPORT_COMMENTS_PAGE_SIZE,
        },
      });
      setComments((prev) => {
        const seen = new Set(prev.map((item) => item.id));
        const appended = next.comments.filter((item) => !seen.has(item.id));
        return [...prev, ...appended];
      });
      setHasMore(next.hasMore);
    } catch (err) {
      toast.add({
        type: "error",
        title: "Gagal memuat komentar",
        description:
          err instanceof Error && err.message ? err.message : "Gagal memuat komentar berikutnya.",
      });
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <section id="komentar" className="space-y-6 pt-2">
      <div className="space-y-1.5">
        <h2 className="text-lg font-semibold tracking-tight text-foreground">Komentar &amp; Doa</h2>
        <p className="text-sm text-muted-foreground">
          Sampaikan doa, saran, atau pengalaman Anda menggunakan Idarah.
        </p>
      </div>

      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          event.stopPropagation();
          void form.handleSubmit();
        }}
        className="space-y-4"
      >
        <FieldGroup className="gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <form.Field name="authorName">
              {(field) => {
                const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                return (
                  <Field data-invalid={isInvalid}>
                    <FieldLabel htmlFor={field.name}>Nama</FieldLabel>
                    <Input
                      id={field.name}
                      name={field.name}
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) => field.handleChange(e.target.value)}
                      placeholder='Mis. Ahmad atau "Hamba Allah"'
                      maxLength={80}
                      aria-invalid={isInvalid}
                      autoComplete="name"
                    />
                    {isInvalid && <FieldError errors={field.state.meta.errors} />}
                  </Field>
                );
              }}
            </form.Field>

            <form.Field name="authorEmail">
              {(field) => {
                const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
                return (
                  <Field data-invalid={isInvalid}>
                    <FieldLabel htmlFor={field.name}>Email (opsional)</FieldLabel>
                    <Input
                      id={field.name}
                      name={field.name}
                      type="email"
                      value={field.state.value}
                      onBlur={field.handleBlur}
                      onChange={(e) => field.handleChange(e.target.value)}
                      placeholder="nama@contoh.com"
                      maxLength={120}
                      aria-invalid={isInvalid}
                      autoComplete="email"
                    />
                    <FieldDescription>
                      Email disimpan secara privat dan tidak ditampilkan.
                    </FieldDescription>
                    {isInvalid && <FieldError errors={field.state.meta.errors} />}
                  </Field>
                );
              }}
            </form.Field>
          </div>

          <form.Field name="body">
            {(field) => {
              const isInvalid = field.state.meta.isTouched && !field.state.meta.isValid;
              return (
                <Field data-invalid={isInvalid}>
                  <FieldLabel htmlFor={field.name}>Komentar / Doa</FieldLabel>
                  <Textarea
                    id={field.name}
                    name={field.name}
                    value={field.state.value}
                    onBlur={field.handleBlur}
                    onChange={(e) => field.handleChange(e.target.value)}
                    placeholder="Tulis doa, dukungan, atau masukan Anda di sini..."
                    rows={4}
                    maxLength={1000}
                    aria-invalid={isInvalid}
                  />
                  {isInvalid && <FieldError errors={field.state.meta.errors} />}
                </Field>
              );
            }}
          </form.Field>

          <form.Field name="website">
            {(field) => (
              <div className="sr-only" aria-hidden="true">
                <label htmlFor="comment-website">Website</label>
                <input
                  id="comment-website"
                  name={field.name}
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={field.state.value}
                  onChange={(e) => field.handleChange(e.target.value)}
                />
              </div>
            )}
          </form.Field>

          {turnstileSiteKey && (
            <TurnstileWidget
              siteKey={turnstileSiteKey}
              resetKey={turnstileResetKey}
              onTokenChange={setTurnstileToken}
              className="justify-start"
            />
          )}
        </FieldGroup>

        <div>
          <Button
            type="submit"
            disabled={busy || (Boolean(turnstileSiteKey) && !turnstileToken)}
            className="rounded-full px-6"
          >
            {busy ? "Mengirim..." : "Kirim Komentar"}
          </Button>
        </div>
      </form>

      <Separator />

      <div className="space-y-4">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {totalCount > 0 ? `${totalCount} komentar` : "Daftar komentar"}
        </p>

        {comments.length === 0 ? (
          <p className="py-6 text-sm text-muted-foreground">
            Belum ada komentar. Jadilah yang pertama menulis doa atau masukan.
          </p>
        ) : (
          <ul className="divide-y divide-border border-y border-border">
            {comments.map((item) => (
              <li key={item.id} className="space-y-1.5 py-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="text-sm font-semibold text-foreground">{item.authorName}</span>
                  <time dateTime={item.createdAt} className="text-xs text-muted-foreground">
                    {formatDate(item.createdAt)}
                  </time>
                </div>
                <p className="whitespace-pre-line break-words text-sm leading-relaxed text-muted-foreground">
                  {item.body}
                </p>
              </li>
            ))}
          </ul>
        )}

        {hasMore && (
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loadingMore}
              onClick={() => void handleLoadMore()}
              className="rounded-full"
            >
              {loadingMore ? "Memuat..." : "Muat lebih banyak"}
            </Button>
          </div>
        )}
      </div>
    </section>
  );
}
