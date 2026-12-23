import { useRouter } from "@tanstack/react-router";
import { useCallback, useState } from "react";

export type ActionResult<T> = { ok: true; data: T } | { ok: false; error: string };

export function useServerAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clearError = useCallback(() => {
    setError(null);
  }, []);

  const run = useCallback(
    async <T>(
      action: () => Promise<T>,
      options?: { fallbackError?: string; invalidate?: boolean }
    ): Promise<ActionResult<T>> => {
      setError(null);
      setBusy(true);
      try {
        const data = await action();
        if (options?.invalidate !== false) {
          await router.invalidate();
        }
        return { ok: true, data };
      } catch (err) {
        const message =
          err instanceof Error && err.message
            ? err.message
            : (options?.fallbackError ?? "Terjadi kesalahan.");
        setError(message);
        return { ok: false, error: message };
      } finally {
        setBusy(false);
      }
    },
    [router]
  );

  return { busy, error, setError, clearError, run };
}
