# badge

2026-12-20 — Golden pair via shadcn CLI (`base-vega`). Migrated cleanly from `radix-ui` `Slot` to `@base-ui/react/use-render` + `@base-ui/react/merge-props`.

## Changed

- `src/components/ui/badge.tsx`: overwritten with `base-vega` stock wrapper using `useRender` and `mergeProps` from `@base-ui/react/*`, exposing `render` instead of `asChild`.

Leftover scan: `grep -n "radix-ui\|@radix-ui\|IconPlaceholder" src/components/ui/badge.tsx` returned 0 matches.

## Left alone

- No consumer files needed changes (0 `<Badge asChild>` call sites found across `src/`).

## Behavior changes

- `asChild` prop is replaced by `render`. Base UI `useRender` passes `state: { slot: "badge", variant }` for `render` callbacks and `data-*` attributes.

## Verify by hand

- Spot-check badges on Dashboard, Pengurus, Periode, Struktur, Legalitas, and Proker pages to confirm variant colors (`default`, `secondary`, `destructive`, `outline`) and sizing match prior appearance.
