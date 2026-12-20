import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/app/$slug/kelembagaan/")({
  beforeLoad: ({ params }) => {
    throw redirect({ to: "/app/$slug/kelembagaan/periode", params: { slug: params.slug } });
  },
});
