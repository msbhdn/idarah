# select

2026-12-20 — Golden pair via shadcn CLI (`base-vega`). Migrated cleanly from `radix-ui` `Select` to `@base-ui/react/select`.

## Changed

- `src/components/ui/select.tsx`: overwritten with `base-vega` stock wrapper using `@base-ui/react/select` (`Select = SelectPrimitive.Root`, `Portal > Positioner > Popup`, `List`, `GroupLabel`, `ScrollUpArrow`/`ScrollDownArrow`, `alignItemWithTrigger` replacing `position`, and Lucide icons via `render`).
- `src/modules/pengurus/PengurusPage.tsx`: added `items` (`ROLE_LABELS`, `departmentItems`) and null-guarded `onValueChange` across 6 `<Select>` call sites (member role/department, invite role/department, direct-account role/department).
- `src/modules/kelembagaan/LegalitasPage.tsx`: added `items` (`CATEGORY_FILTER_ITEMS`, `EXPIRY_FILTER_ITEMS`, `LEGAL_CATEGORY_LABELS`) and null-guarded `onValueChange` across 3 `<Select>` call sites.
- `src/modules/kelembagaan/PeriodePage.tsx`: added `items` (`decreeItems` matching the exact SK option labels) and null-guarded `onValueChange` on 1 `<Select>` call site.
- `src/modules/kelembagaan/ProkerPage.tsx`: added `items` (`periodFilterItems`, `deptFilterItems`, `statusFilterItems`, `formPeriodItems`, `formDeptItems`) and null-guarded `onValueChange` across 5 `<Select>` call sites.
- `src/modules/kelembagaan/StrukturPage.tsx`: added `items` (`periodItems`, `posDeptItems`, `posUserItems`), changed period selector `value={selectedPeriodId ?? ""}` to `value={selectedPeriodId ?? null}` so placeholder displays when unset, and null-guarded `onValueChange` across 3 `<Select>` call sites.

Leftover scan: `grep -n "radix-ui\|@radix-ui\|IconPlaceholder" src/components/ui/select.tsx` returned 0 matches.

## Left alone

- `src/components/layout/DashboardShell.tsx`: uses a native `<select>` for the SaaS mosque switcher (not a Radix wrapper).

## Behavior changes

- Base UI `Select.Value` renders the raw value unless `items` is supplied on `Select.Root`; all 18 call sites now pass `items` maps so Indonesian labels render as before.
- `Select.Root` `onValueChange` widens to `(value: Value | null, eventDetails)`; all call sites guard nullable `value`.
- `SelectContent` replaces Radix `position="popper"|"item-aligned"` with `alignItemWithTrigger` (default `true`) and changes default `align` from `"start"` to `"center"`. No existing call site passed `position` or `align`.
- CSS custom properties switched from `--radix-select-*` to `--available-height`, `--anchor-width`, and `--transform-origin`.

## Verify by hand

- Open every `<Select>` across Pengurus, Legalitas, Periode, Proker, and Struktur: confirm the trigger displays readable Indonesian labels (never raw enum codes, UUIDs, `__NONE__`, or `ALL`).
- Test keyboard navigation (`ArrowUp`/`ArrowDown`, `Enter`, `Escape`, typeahead) on both standalone filter selects and selects nested inside `<Dialog>`.
- Verify switching a member's role/department in Pengurus and switching the active period filter in Struktur still updates state and triggers navigation cleanly.
