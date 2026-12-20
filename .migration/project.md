# Project Migration: Radix UI -> Base UI

2026-12-20 — Whole-project migration on branch `chore/pre-phase-2-adjustments` using the shadcn golden-pair CLI strategy (`radix-vega` -> `base-vega`, preset `b3kcZpQRs`).

**Derived status:** `0 wrappers remain on Radix`.

## Dependency swap

- Added: `@base-ui/react@1.10.0`
- Removed: `radix-ui`, `@radix-ui/react-dialog`, `@radix-ui/react-label`, `@radix-ui/react-separator`, `@radix-ui/react-slot`
- Config flipped: `components.json` `"style": "radix-vega"` -> `"base-vega"`

## Component summary

| Component | Strategy                                                                                                  | Commit    | Report                 |
| --------- | --------------------------------------------------------------------------------------------------------- | --------- | ---------------------- |
| `button`  | Golden pair (`@base-ui/react/button`) + 13 `<Button asChild>` -> `render` + `nativeButton={false}`        | `b4e4bb7` | `.migration/button.md` |
| `badge`   | Golden pair (`useRender` + `mergeProps`)                                                                  | `98719f4` | `.migration/badge.md`  |
| `label`   | Golden pair (native `<label>` with `select-none`)                                                         | `8cb2ae3` | `.migration/label.md`  |
| `input`   | Golden pair (`@base-ui/react/input` parity)                                                               | `1ab2dac` | `.migration/input.md`  |
| `dialog`  | Golden pair (`@base-ui/react/dialog`)                                                                     | `d41a6f7` | `.migration/dialog.md` |
| `select`  | Golden pair (`@base-ui/react/select`) + 18 `<Select>` call sites (`items` + null-guarded `onValueChange`) | `f0a45d7` | `.migration/select.md` |

## Untouched wrappers

- `src/components/ui/alert.tsx`, `src/components/ui/card.tsx`, `src/components/ui/table.tsx`, `src/components/ui/textarea.tsx`: verified 100% identical between `radix-vega` and `base-vega`.
- `src/components/layout/DashboardShell.tsx`: native `<select>` mosque switcher (not Radix).

## App-code consumer sweep

- 13 `<Button asChild>` sites across 7 files migrated to `render={...}` + `nativeButton={false}` (`DashboardHome.tsx`, `NotFound.tsx`, `PengurusPage.tsx`, `src/routes/app/index.tsx`, `src/routes/$slug.tsx`, `src/routes/index.tsx`, `src/routes/invite.$token.tsx`).
- 18 `<Select>` sites across 5 files updated with `items` maps and nullable `onValueChange` guards (`PengurusPage.tsx`, `LegalitasPage.tsx`, `PeriodePage.tsx`, `ProkerPage.tsx`, `StrukturPage.tsx`). `StrukturPage.tsx` period selector also changed `value={selectedPeriodId ?? ""}` -> `value={selectedPeriodId ?? null}`.
- Zero remaining occurrences of `radix-ui`, `@radix-ui`, `asChild`, `--radix-`, or `IconPlaceholder` across `src/` and `tests/`.

## Verification vs baseline

| Check                                | Baseline                                        | Final                              |
| ------------------------------------ | ----------------------------------------------- | ---------------------------------- |
| `bun run lint`                       | PASS (0 warnings, 0 errors)                     | PASS (0 warnings, 0 errors)        |
| `bun run typecheck`                  | PASS                                            | PASS                               |
| `bun run build`                      | PASS                                            | PASS (no Radix bundles in output)  |
| `bun test` (5 unit files)            | 36 pass, 0 fail                                 | 36 pass, 0 fail                    |
| `tests/db-integration.test.ts`       | Pre-existing `ETIMEDOUT` (no local PG)          | Not re-run (no local PG)           |
| `oxfmt --check` on all touched files | 79 pre-existing CRLF diffs repo-wide on Windows | PASS on all created/modified files |
