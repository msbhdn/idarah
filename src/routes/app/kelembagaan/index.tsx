import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/app/kelembagaan/")({
  beforeLoad: () => {
    throw redirect({ to: "/app/kelembagaan/periode" });
  },
});
