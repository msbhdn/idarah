import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { nitro } from "nitro/vite";
import viteReact from "@vitejs/plugin-react";

export default defineConfig({
  server: {
    port: 3000,
  },
  resolve: {
    tsconfigPaths: true,
  },
  plugins: [
    tailwindcss(),
    tanstackStart(),
    nitro({
      preset: "bun",
      // shortcut: externalizes unzipper@0.12.5 optional @aws-sdk/client-s3 alongside package.json exceljs overrides (unzipper ^0.12.5, uuid ^11.1.1), remove when exceljs updates or is replaced
      rolldownConfig: {
        external: ["@aws-sdk/client-s3"],
      },
    }),
    viteReact(),
  ],
});
