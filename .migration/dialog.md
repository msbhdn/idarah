# dialog

2026-12-20 — Golden pair via shadcn CLI (`base-vega`). Migrated cleanly from `radix-ui` `Dialog` to `@base-ui/react/dialog`.

## Changed

- `src/components/ui/dialog.tsx`: overwritten with `base-vega` stock wrapper using `@base-ui/react/dialog` (`Overlay` -> `Backdrop`, `Content` -> `Popup`, `Close asChild` -> `Close render={<Button ... />}`), importing `Button` from `@/components/ui/button` and `XIcon` from `lucide-react`.

Leftover scan: `grep -n "radix-ui\|@radix-ui\|IconPlaceholder" src/components/ui/dialog.tsx` returned 0 matches.

## Left alone

- `src/modules/pengurus/PengurusPage.tsx`, `src/modules/kelembagaan/LegalitasPage.tsx`, `src/modules/kelembagaan/PeriodePage.tsx`, `src/modules/kelembagaan/ProkerPage.tsx`, `src/modules/kelembagaan/StrukturPage.tsx`: all existing `<Dialog open onOpenChange>` consumers use compatible single-arg `(open: boolean) => void` handlers and zero Radix-only dismiss/focus props (`asChild`, `onOpenAutoFocus`, `onCloseAutoFocus`, `onEscapeKeyDown`, `onPointerDownOutside`, `onInteractOutside`).

## Behavior changes

- `Dialog.Root` `onOpenChange` now passes a second `eventDetails` argument (`{ reason, event, cancel, ... }`); existing single-arg handlers remain compatible.
- `Dialog.Portal` renders a wrapper `<div>` around backdrop/popup; `DialogOverlay` maps to `DialogPrimitive.Backdrop` and `DialogContent` maps to `DialogPrimitive.Popup`.

## Verify by hand

- Open and close dialogs on Pengurus (Undangan, Akun Langsung, Kredensial), Periode, Struktur, Legalitas, and Proker (including Rincian RAB).
- Verify clicking the `X` close button, pressing `Escape`, and clicking the backdrop close each dialog cleanly and return focus to the triggering control.
- Verify scrolling inside the tall Rincian RAB dialog (`max-h-[90vh] overflow-y-auto`) and nested `<Select>` dropdowns inside dialogs work without clipping or closing the parent dialog.
