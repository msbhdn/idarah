import { describe, expect, test } from "bun:test";
import { getUserInitials } from "@/components/user-avatar";

describe("getUserInitials", () => {
  test("returns first and last initials for multi-word names", () => {
    expect(getUserInitials("Ahmad Fauzi")).toBe("AF");
    expect(getUserInitials("H. Ahmad Fauzi")).toBe("HF");
    expect(getUserInitials("Siti Nur Aisyah")).toBe("SA");
  });

  test("returns up to two uppercase characters for single-word names", () => {
    expect(getUserInitials("Ahmad")).toBe("AH");
    expect(getUserInitials("A")).toBe("A");
  });

  test("strips surrounding whitespace and punctuation per token", () => {
    expect(getUserInitials("  --budi--  ")).toBe("BU");
  });

  test("returns U fallback for empty or punctuation-only strings", () => {
    expect(getUserInitials("")).toBe("U");
    expect(getUserInitials("   ")).toBe("U");
    expect(getUserInitials("--- ... !!")).toBe("U");
  });
});
