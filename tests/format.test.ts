import { describe, expect, test } from "bun:test";
import {
  formatDate,
  formatDateTime,
  formatFileSize,
  formatRupiah,
  getTimeGreeting,
} from "@/lib/format";

describe("formatDate", () => {
  test("returns fallback for null and empty string", () => {
    expect(formatDate(null)).toBe("-");
    expect(formatDate("")).toBe("-");
    expect(formatDate(null, "Belum ada")).toBe("Belum ada");
  });

  test("formats ISO YYYY-MM-DD in UTC without timezone shift", () => {
    const expected = new Date(Date.UTC(2026, 0, 1)).toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
    expect(formatDate("2026-01-01")).toBe(expected);
  });

  test("formats Date instance and ISO timestamp string", () => {
    const date = new Date(2026, 5, 15, 10, 30, 0);
    const expected = date.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    expect(formatDate(date)).toBe(expected);
    expect(formatDate(date.toISOString())).toBe(expected);
  });
});

describe("formatDateTime", () => {
  test("returns fallback for null, empty, and invalid date strings", () => {
    expect(formatDateTime(null)).toBe("-");
    expect(formatDateTime("")).toBe("-");
    expect(formatDateTime("bukan-tanggal")).toBe("-");
    expect(formatDateTime("invalid", "Belum ada")).toBe("Belum ada");
  });

  test("formats valid Date and ISO string with id-ID date and HH:MM", () => {
    const date = new Date(2026, 5, 15, 9, 5, 0);
    const expectedDate = date.toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
    expect(formatDateTime(date)).toBe(`${expectedDate}, 09:05`);
    expect(formatDateTime(date.toISOString())).toBe(`${expectedDate}, 09:05`);
  });
});

describe("formatRupiah", () => {
  const expected = (n: number) =>
    new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0,
    }).format(n);

  test("formats zero, positive, and large integers", () => {
    expect(formatRupiah(0)).toBe(expected(0));
    expect(formatRupiah(15000)).toBe(expected(15000));
    expect(formatRupiah(125000000)).toBe(expected(125000000));
  });
});

describe("formatFileSize", () => {
  test("returns empty string for null and zero", () => {
    expect(formatFileSize(null)).toBe("");
    expect(formatFileSize(0)).toBe("");
  });

  test("formats bytes, KB, and MB", () => {
    expect(formatFileSize(512)).toBe("512 B");
    expect(formatFileSize(1024)).toBe("1.0 KB");
    expect(formatFileSize(1536)).toBe("1.5 KB");
    expect(formatFileSize(1024 * 1024)).toBe("1.0 MB");
    expect(formatFileSize(2.5 * 1024 * 1024)).toBe("2.5 MB");
  });
});

describe("getTimeGreeting", () => {
  test("returns the greeting for each time-of-day boundary", () => {
    expect(getTimeGreeting(4)).toBe("Selamat Pagi");
    expect(getTimeGreeting(10)).toBe("Selamat Pagi");
    expect(getTimeGreeting(11)).toBe("Selamat Siang");
    expect(getTimeGreeting(14)).toBe("Selamat Siang");
    expect(getTimeGreeting(15)).toBe("Selamat Sore");
    expect(getTimeGreeting(17)).toBe("Selamat Sore");
    expect(getTimeGreeting(18)).toBe("Selamat Malam");
    expect(getTimeGreeting(23)).toBe("Selamat Malam");
    expect(getTimeGreeting(0)).toBe("Selamat Malam");
    expect(getTimeGreeting(3)).toBe("Selamat Malam");
  });
});
