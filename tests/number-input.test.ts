import { describe, expect, test } from "bun:test";
import {
  findCaretPosition,
  formatLiveNumberInput,
  formatNumberValue,
  parseNumberInput,
} from "@/components/number-input";

describe("formatNumberValue", () => {
  test("returns empty string for zero and non-finite numbers", () => {
    expect(formatNumberValue(0)).toBe("");
    expect(formatNumberValue(-0, true)).toBe("");
    expect(formatNumberValue(Number.NaN, true)).toBe("");
    expect(formatNumberValue(Number.POSITIVE_INFINITY)).toBe("");
  });

  test("formats integers, decimals, and negative values in id-ID style", () => {
    expect(formatNumberValue(10000)).toBe("10.000");
    expect(formatNumberValue(-10000)).toBe("-10.000");
    expect(formatNumberValue(10000.25, true)).toBe("10.000,25");
    expect(formatNumberValue(-1234.5, true)).toBe("-1.234,5");
    expect(formatNumberValue(0.75, false)).toBe("");
  });
});

describe("parseNumberInput", () => {
  test("returns 0 for empty or non-digit strings", () => {
    expect(parseNumberInput("")).toBe(0);
    expect(parseNumberInput("abc")).toBe(0);
    expect(parseNumberInput("Rp ")).toBe(0);
  });

  test("ignores minus and comma when options are disabled", () => {
    expect(parseNumberInput("-10.000")).toBe(10000);
    expect(parseNumberInput("10.000,5")).toBe(100005);
    expect(parseNumberInput("10000")).toBe(10000);
    expect(parseNumberInput("Rp 1.250.000")).toBe(1250000);
    expect(parseNumberInput("00500")).toBe(500);
  });

  test("supports allowNegative and toggles on double minus", () => {
    expect(parseNumberInput("-10.000", { allowNegative: true })).toBe(-10000);
    expect(parseNumberInput("10.000-", { allowNegative: true })).toBe(-10000);
    expect(parseNumberInput("-10.000-", { allowNegative: true })).toBe(10000);
    expect(parseNumberInput("-", { allowNegative: true })).toBe(0);
  });

  test("supports allowDecimal with extra commas ignored", () => {
    expect(parseNumberInput("10.000,5", { allowDecimal: true })).toBe(10000.5);
    expect(parseNumberInput("1.234,56,7", { allowDecimal: true })).toBe(1234.567);
    expect(parseNumberInput(",5", { allowDecimal: true })).toBe(0.5);
    expect(parseNumberInput("-10.000,25", { allowDecimal: true, allowNegative: true })).toBe(
      -10000.25
    );
  });

  test("caps parsed value at min and max", () => {
    expect(parseNumberInput("999999", { max: 50000 })).toBe(50000);
    expect(parseNumberInput("-999999", { allowNegative: true, min: -5000 })).toBe(-5000);
    expect(parseNumberInput("9".repeat(30))).toBe(Number.MAX_SAFE_INTEGER);
  });
});

describe("formatLiveNumberInput", () => {
  test("formats integer input immediately", () => {
    expect(formatLiveNumberInput("10000")).toEqual({
      value: 10000,
      text: "10.000",
      isDraft: false,
      prependedZero: false,
    });
    expect(formatLiveNumberInput("0")).toEqual({
      value: 0,
      text: "",
      isDraft: false,
      prependedZero: false,
    });
  });

  test("preserves intermediate negative and decimal drafts", () => {
    expect(formatLiveNumberInput("-", { allowNegative: true })).toEqual({
      value: 0,
      text: "-",
      isDraft: true,
      prependedZero: false,
    });
    expect(formatLiveNumberInput("-0", { allowNegative: true })).toEqual({
      value: 0,
      text: "-0",
      isDraft: true,
      prependedZero: false,
    });
    expect(formatLiveNumberInput("0", { allowDecimal: true })).toEqual({
      value: 0,
      text: "0",
      isDraft: true,
      prependedZero: false,
    });
    expect(formatLiveNumberInput("10.000,", { allowDecimal: true })).toEqual({
      value: 10000,
      text: "10.000,",
      isDraft: true,
      prependedZero: false,
    });
    expect(formatLiveNumberInput("10.000,0", { allowDecimal: true })).toEqual({
      value: 10000,
      text: "10.000,0",
      isDraft: true,
      prependedZero: false,
    });
    expect(formatLiveNumberInput("10.000,50", { allowDecimal: true })).toEqual({
      value: 10000.5,
      text: "10.000,50",
      isDraft: true,
      prependedZero: false,
    });
  });

  test("prepends zero for leading comma and normalizes signed decimals", () => {
    expect(formatLiveNumberInput(",5", { allowDecimal: true })).toEqual({
      value: 0.5,
      text: "0,5",
      isDraft: false,
      prependedZero: true,
    });
    expect(formatLiveNumberInput("-,", { allowDecimal: true, allowNegative: true })).toEqual({
      value: 0,
      text: "-0,",
      isDraft: true,
      prependedZero: true,
    });
    expect(formatLiveNumberInput("-10000,25", { allowDecimal: true, allowNegative: true })).toEqual(
      {
        value: -10000.25,
        text: "-10.000,25",
        isDraft: false,
        prependedZero: false,
      }
    );
  });

  test("clears draft flag when clamped to bounds", () => {
    expect(formatLiveNumberInput("99999,5", { allowDecimal: true, max: 50000 })).toEqual({
      value: 50000,
      text: "50.000",
      isDraft: false,
      prependedZero: false,
    });
  });
});

describe("findCaretPosition", () => {
  test("handles zero and negative token counts", () => {
    expect(findCaretPosition("10.000", 0)).toBe(0);
    expect(findCaretPosition("10.000", -2)).toBe(0);
  });

  test("places caret accurately across thousand separators, minus sign, and decimal comma", () => {
    expect(findCaretPosition("10.000", 5)).toBe(6);
    expect(findCaretPosition("9.500", 2)).toBe(3);
    expect(findCaretPosition("1.234.567", 4)).toBe(5);
    expect(findCaretPosition("-10.000,25", 1)).toBe(1);
    expect(findCaretPosition("-10.000,25", 7)).toBe(8);
    expect(findCaretPosition("-10.000,25", 9)).toBe(10);
  });

  test("clamps to formatted length when token count exceeds available characters", () => {
    expect(findCaretPosition("10.000", 10)).toBe(6);
    expect(findCaretPosition("", 2)).toBe(0);
  });
});
