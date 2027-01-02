import { defineConfig } from "drizzle-kit";

// shortcut: package.json overrides @esbuild-kit/core-utils > esbuild (^0.25.12) across 0.x minors for GHSA-67mh-4wv8-2f99, remove when drizzle-kit drops @esbuild-kit/esm-loader
export default defineConfig({
  schema: "./src/db/schema/index.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "",
  },
});
