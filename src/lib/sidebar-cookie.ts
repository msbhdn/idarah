export const SIDEBAR_COOKIE_NAME = "sidebar_state";

/** Parse `sidebar_state` cookie from a raw Cookie header; defaults to open (`true`). */
export function parseSidebarStateCookie(cookieHeader: string | null): boolean {
  if (!cookieHeader) return true;
  for (const part of cookieHeader.split(";")) {
    const eqIndex = part.indexOf("=");
    if (eqIndex === -1) continue;
    const name = part.slice(0, eqIndex).trim();
    if (name !== SIDEBAR_COOKIE_NAME) continue;
    return part.slice(eqIndex + 1).trim() !== "false";
  }
  return true;
}
