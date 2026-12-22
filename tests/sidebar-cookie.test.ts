import { describe, expect, test } from "bun:test";
import { parseSidebarStateCookie } from "@/lib/sidebar-cookie";

describe("parseSidebarStateCookie", () => {
  test("defaults to true when header is missing or empty", () => {
    expect(parseSidebarStateCookie(null)).toBe(true);
    expect(parseSidebarStateCookie("")).toBe(true);
  });

  test("returns false only when sidebar_state is explicitly false", () => {
    expect(parseSidebarStateCookie("sidebar_state=false")).toBe(false);
    expect(parseSidebarStateCookie("sidebar_state=true")).toBe(true);
    expect(parseSidebarStateCookie("sidebar_state=other")).toBe(true);
  });

  test("handles multi-cookie headers accurately", () => {
    expect(parseSidebarStateCookie("a=1; sidebar_state=false; b=2")).toBe(false);
    expect(parseSidebarStateCookie("a=1; sidebar_state=true; b=2")).toBe(true);
  });

  test("ignores cookies that only share a suffix", () => {
    expect(parseSidebarStateCookie("my_sidebar_state=false")).toBe(true);
    expect(parseSidebarStateCookie("other_sidebar_state=false; sidebar_state=true")).toBe(true);
  });
});
