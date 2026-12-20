# label

2026-12-20 — Golden pair via shadcn CLI (`base-vega`). Migrated cleanly from `radix-ui` `Label` primitive to native `<label>` element.

## Changed

- `src/components/ui/label.tsx`: overwritten with `base-vega` stock wrapper rendering a native `<label>` with `select-none` and identical layout/disabled styling.

Leftover scan: `grep -n "radix-ui\|@radix-ui\|IconPlaceholder" src/components/ui/label.tsx` returned 0 matches.

## Left alone

- No consumer files needed changes (0 `<Label asChild>` call sites found across `src/`).

## Behavior changes

- Radix `Label` has no Base UI primitive counterpart; native `<label>` with `select-none` preserves `htmlFor` association and double-click text-selection prevention.

## Verify by hand

- Click a form label on `/login`, `/setup`, or a Dialog form and confirm focus moves to the associated `<input>` or `<select>` trigger.
