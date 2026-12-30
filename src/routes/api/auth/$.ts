import { createFileRoute } from "@tanstack/react-router";
import { verifyLoginTurnstileRequest } from "@/lib/anti-spam";
import { getAuth } from "@/lib/auth/index";

export const Route = createFileRoute("/api/auth/$")({
  server: {
    handlers: {
      GET: async ({ request }: { request: Request }) => {
        return getAuth().handler(request);
      },
      POST: async ({ request }: { request: Request }) => {
        const blocked = await verifyLoginTurnstileRequest(request);
        if (blocked) return blocked;
        return getAuth().handler(request);
      },
    },
  },
});
