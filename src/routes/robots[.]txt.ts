import { createFileRoute } from "@tanstack/react-router";
import { getSiteUrl } from "@/lib/env";
import { buildRobotsTxt } from "@/lib/seo-documents";

export const Route = createFileRoute("/robots.txt")({
  server: {
    handlers: {
      GET: () =>
        new Response(buildRobotsTxt(getSiteUrl()), {
          headers: {
            "Content-Type": "text/plain; charset=utf-8",
            "Cache-Control": "public, max-age=3600",
          },
        }),
    },
  },
});
