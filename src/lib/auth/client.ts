import { inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import type { AuthInstance } from "./index";

/** Klien autentikasi browser Better Auth dengan inferensi field tambahan pengguna. */
export const authClient = createAuthClient({
  plugins: [inferAdditionalFields<AuthInstance>()],
});
