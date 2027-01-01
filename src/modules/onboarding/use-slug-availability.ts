import { useCallback, useEffect, useRef, useState } from "react";
import { checkMosqueSlugAvailabilityFn } from "./server";

export type SlugCheckStatus = "idle" | "checking" | "available" | "taken" | "invalid" | "error";

export interface UseSlugAvailabilityOptions {
  token?: string;
  debounceMs?: number;
  initialStatus?: SlugCheckStatus;
  initialMessage?: string;
}

/**
 * Hook client-side untuk memeriksa ketersediaan slug masjid dengan debounce ringan
 * dan sequence guard agar respons lama tidak menimpa input terbaru.
 */
export function useSlugAvailability({
  token,
  debounceMs = 500,
  initialStatus = "idle",
  initialMessage = "",
}: UseSlugAvailabilityOptions = {}) {
  const [status, setStatus] = useState<SlugCheckStatus>(initialStatus);
  const [message, setMessage] = useState<string>(initialMessage);
  const checkSeqRef = useRef(0);
  const debounceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
      }
    };
  }, []);

  const clearPending = useCallback(() => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    checkSeqRef.current += 1;
  }, []);

  const resetState = useCallback(() => {
    clearPending();
    setStatus("idle");
    setMessage("");
  }, [clearPending]);

  const setExternalState = useCallback(
    (nextStatus: SlugCheckStatus, nextMessage: string) => {
      clearPending();
      setStatus(nextStatus);
      setMessage(nextMessage);
    },
    [clearPending]
  );

  const scheduleCheck = useCallback(
    (rawValue: string) => {
      if (debounceTimerRef.current !== null) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }

      const trimmed = rawValue.trim().toLowerCase();
      if (!trimmed) {
        checkSeqRef.current += 1;
        setStatus("idle");
        setMessage("");
        return;
      }
      if (trimmed.length < 3) {
        checkSeqRef.current += 1;
        setStatus("invalid");
        setMessage("Slug masjid harus terdiri dari 3 hingga 64 karakter.");
        return;
      }

      const seq = ++checkSeqRef.current;
      setStatus("checking");
      setMessage("Memeriksa ketersediaan slug...");

      debounceTimerRef.current = window.setTimeout(() => {
        void checkMosqueSlugAvailabilityFn({
          data: {
            slug: trimmed,
            ...(token ? { token } : {}),
          },
        })
          .then((res) => {
            if (seq !== checkSeqRef.current) return;
            if (res.available) {
              setStatus("available");
              setMessage(res.message);
            } else {
              setStatus(res.reason === "TAKEN" ? "taken" : "invalid");
              setMessage(res.message);
            }
          })
          .catch((err) => {
            if (seq !== checkSeqRef.current) return;
            setStatus("error");
            setMessage(
              err instanceof Error && err.message
                ? err.message
                : "Gagal memeriksa ketersediaan slug."
            );
          });
      }, debounceMs);
    },
    [debounceMs, token]
  );

  return {
    status,
    message,
    scheduleCheck,
    resetState,
    setExternalState,
  };
}
