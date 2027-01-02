import { createServerFn } from "@tanstack/react-start";
import { getSiteUrl } from "@/lib/env";

/** Server function ringan untuk menyediakan URL origin aplikasi ke root route loader. */
export const getSiteOriginFn = createServerFn({ method: "GET" }).handler(async () => ({
  siteUrl: getSiteUrl(),
}));
