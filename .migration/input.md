# input

2026-12-20 — Golden pair via shadcn CLI (`base-vega`). Updated plain `<input>` wrapper to `@base-ui/react/input` for `base-vega` registry parity.

## Changed

- `src/components/ui/input.tsx`: overwritten with `base-vega` stock wrapper using `Input as InputPrimitive` from `@base-ui/react/input` with identical classes and props (`React.ComponentProps<"input">`).

Leftover scan: `grep -n "radix-ui\|@radix-ui\|IconPlaceholder" src/components/ui/input.tsx` returned 0 matches.

## Left alone

- No consumer files needed changes.

## Behavior changes

- `Input` now renders via `@base-ui/react/input` instead of a bare `<input>`, enabling native Base UI `Field` integration when used inside Base UI forms in future phases.

## Verify by hand

- Type into text, email, password, number, date, and file `<Input>` fields across `/login`, Legalitas, and Proker dialogs to confirm focus rings, values, and `onChange` work as before.
