import { cn } from "cn";
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type ComponentProps,
  type FocusEvent,
} from "react";
import { Input } from "@/components/ui/input";
import { formatNumber } from "@/lib/format";

const decimalFormatter = new Intl.NumberFormat("id-ID", {
  style: "decimal",
  maximumFractionDigits: 20,
});

export type NumberInputOptions = {
  allowDecimal?: boolean;
  allowNegative?: boolean;
  min?: number;
  max?: number;
};

export type NumberInputProps = Omit<
  ComponentProps<typeof Input>,
  "type" | "inputMode" | "value" | "defaultValue" | "onChange"
> &
  NumberInputOptions & {
    value: number;
    onValueChange: (value: number) => void;
  };

/** Format a numeric value in `id-ID` notation using an ASCII minus sign. */
export function formatNumberValue(value: number, allowDecimal = false): string {
  if (!Number.isFinite(value) || value === 0) return "";
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  if (allowDecimal) {
    return `${sign}${decimalFormatter.format(abs)}`;
  }
  const truncated = Math.trunc(abs);
  return truncated === 0 ? "" : `${sign}${formatNumber(truncated)}`;
}

function extractInputParts(raw: string, allowDecimal: boolean, allowNegative: boolean) {
  const isNegative = allowNegative && (raw.match(/-/g)?.length ?? 0) % 2 === 1;
  if (!allowDecimal) {
    return {
      isNegative,
      hasComma: false,
      intDigits: raw.replace(/\D/g, ""),
      decDigits: "",
    };
  }
  const commaIdx = raw.indexOf(",");
  const hasComma = commaIdx !== -1;
  const intDigits = (hasComma ? raw.slice(0, commaIdx) : raw).replace(/\D/g, "");
  const decDigits = hasComma ? raw.slice(commaIdx + 1).replace(/\D/g, "") : "";
  return { isNegative, hasComma, intDigits, decDigits };
}

/** Parse raw `id-ID` input text into a number honoring decimal, negative, and bounds options. */
export function parseNumberInput(raw: string, options: NumberInputOptions = {}): number {
  return formatLiveNumberInput(raw, options).value;
}

/** Parse and format raw `id-ID` text while preserving valid intermediate typing drafts. */
export function formatLiveNumberInput(
  raw: string,
  options: NumberInputOptions = {}
): { value: number; text: string; isDraft: boolean; prependedZero: boolean } {
  const {
    allowDecimal = false,
    allowNegative = false,
    min,
    max = Number.MAX_SAFE_INTEGER,
  } = options;
  const { isNegative, hasComma, intDigits, decDigits } = extractInputParts(
    raw,
    allowDecimal,
    allowNegative
  );

  if (!intDigits && !hasComma) {
    if (isNegative) {
      return { value: 0, text: "-", isDraft: true, prependedZero: false };
    }
    return { value: 0, text: "", isDraft: false, prependedZero: false };
  }

  const prependedZero = hasComma && !intDigits;
  const normalizedInt = intDigits ? intDigits.replace(/^0+(?=\d)/, "") : "0";

  if (!allowDecimal && !isNegative && !hasComma && Number(normalizedInt) === 0) {
    return { value: 0, text: "", isDraft: false, prependedZero: false };
  }

  const numStr = `${isNegative ? "-" : ""}${normalizedInt}${hasComma && decDigits ? `.${decDigits}` : ""}`;
  const parsed = Number(numStr);
  let value = Number.isFinite(parsed)
    ? parsed === 0
      ? 0
      : parsed
    : isNegative
      ? min !== undefined && min < 0
        ? min
        : -max
      : max;
  let clamped = !Number.isFinite(parsed);

  if (value > max) {
    value = max;
    clamped = true;
  } else if (allowNegative && min !== undefined && min < 0 && value < min) {
    value = min;
    clamped = true;
  } else if (!allowNegative && value < 0) {
    value = 0;
    clamped = true;
  }

  if (clamped) {
    return {
      value,
      text: formatNumberValue(value, allowDecimal),
      isDraft: false,
      prependedZero: false,
    };
  }

  const sign = isNegative ? "-" : "";
  const formattedInt = formatNumber(Number(normalizedInt));
  const text = hasComma ? `${sign}${formattedInt},${decDigits}` : `${sign}${formattedInt}`;
  const canonical = formatNumberValue(value, allowDecimal);

  return { value, text, isDraft: text !== canonical, prependedZero };
}

/** Find the caret index in `formatted` immediately after `tokensBeforeCaret` non-dot characters. */
export function findCaretPosition(formatted: string, tokensBeforeCaret: number): number {
  if (tokensBeforeCaret <= 0) return 0;
  let count = 0;
  for (let i = 0; i < formatted.length; i++) {
    if (formatted[i] !== ".") {
      count++;
      if (count === tokensBeforeCaret) return i + 1;
    }
  }
  return formatted.length;
}

export function NumberInput({
  className,
  value,
  onValueChange,
  onBlur,
  allowDecimal = false,
  allowNegative = false,
  min,
  max = Number.MAX_SAFE_INTEGER,
  placeholder = "0",
  ref,
  ...props
}: NumberInputProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const pendingCaretRef = useRef<number | null>(null);
  const [draft, setDraft] = useState<{ text: string; value: number } | null>(null);
  const displayValue =
    draft !== null && draft.value === value ? draft.text : formatNumberValue(value, allowDecimal);

  useEffect(() => {
    const caret = pendingCaretRef.current;
    if (caret === null) return;
    pendingCaretRef.current = null;
    inputRef.current?.setSelectionRange(caret, caret);
  });

  function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const raw = e.target.value;
    const selectionStart = e.target.selectionStart ?? raw.length;
    const before = raw.slice(0, selectionStart);
    const {
      value: nextValue,
      text,
      isDraft,
      prependedZero,
    } = formatLiveNumberInput(raw, { allowDecimal, allowNegative, min, max });

    let tokensBeforeCaret = before.replace(/\D/g, "").length;
    const firstComma = allowDecimal ? raw.indexOf(",") : -1;
    if (firstComma !== -1 && firstComma < selectionStart) {
      tokensBeforeCaret += prependedZero ? 2 : 1;
    }
    if (allowNegative && text.startsWith("-") && before.includes("-")) {
      tokensBeforeCaret += 1;
    }

    pendingCaretRef.current = findCaretPosition(text, tokensBeforeCaret);
    setDraft(isDraft ? { text, value: nextValue } : null);
    onValueChange(nextValue);

    if (nextValue === value && text === displayValue) {
      queueMicrotask(() => {
        const caret = pendingCaretRef.current;
        if (caret === null) return;
        pendingCaretRef.current = null;
        inputRef.current?.setSelectionRange(caret, caret);
      });
    }
  }

  function handleBlur(e: FocusEvent<HTMLInputElement>) {
    setDraft(null);
    let nextValue = value;
    if (min !== undefined && nextValue < min) nextValue = min;
    if (nextValue > max) nextValue = max;
    if (nextValue !== value) {
      onValueChange(nextValue);
    }
    onBlur?.(e);
  }

  function setRefs(node: HTMLInputElement | null) {
    inputRef.current = node;
    if (typeof ref === "function") {
      ref(node);
    } else if (ref) {
      ref.current = node;
    }
  }

  return (
    <Input
      ref={setRefs}
      type="text"
      inputMode={allowDecimal ? "decimal" : "numeric"}
      placeholder={placeholder}
      className={cn("text-right tabular-nums", className)}
      value={displayValue}
      onChange={handleChange}
      onBlur={handleBlur}
      {...props}
    />
  );
}
