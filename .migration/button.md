# button

2026-12-20 — Golden pair via shadcn CLI (`base-vega`). Migrated cleanly from `radix-ui` `Slot` to `@base-ui/react/button`.

## Changed

- `src/components/ui/button.tsx`: overwritten with `base-vega` stock wrapper using `Button as ButtonPrimitive` from `@base-ui/react/button` and `ButtonPrimitive.Props`.
- `src/components/layout/DashboardHome.tsx:92,112,133,152`: converted 4 `<Button asChild><Link ... /></Button>` call sites to `<Button render={<Link ... />} nativeButton={false}>`.
- `src/components/layout/NotFound.tsx:20`: converted `<Button asChild><Link to="/" /></Button>` to `<Button render={<Link to="/" />} nativeButton={false}>`.
- `src/modules/pengurus/PengurusPage.tsx:534`: converted `<Button asChild><a ... /></Button>` WhatsApp link to `<Button render={<a ... />} nativeButton={false}>`.
- `src/routes/app/index.tsx:99,127`: converted 2 `<Button asChild><Link to="/" /></Button>` call sites to `<Button render={<Link to="/" />} nativeButton={false}>`.
- `src/routes/$slug.tsx:41`: converted `<Button asChild><Link to="/login" /></Button>` to `<Button render={<Link to="/login" />} nativeButton={false}>`.
- `src/routes/index.tsx:52,121,125`: converted 3 `<Button asChild><Link ... /></Button>` call sites to `<Button render={<Link ... />} nativeButton={false}>`.
- `src/routes/invite.$token.tsx:46`: converted `<Button asChild><Link to="/login" /></Button>` to `<Button render={<Link to="/login" />} nativeButton={false}>`.

Leftover scan: `grep -n "radix-ui\|@radix-ui\|IconPlaceholder" src/components/ui/button.tsx` returned 0 matches.

## Left alone

- `src/components/ui/alert.tsx`, `src/components/ui/card.tsx`, `src/components/ui/table.tsx`, `src/components/ui/textarea.tsx`: pure HTML/Tailwind wrappers identical between `radix-vega` and `base-vega`.

## Behavior changes

- Base UI `Button` no longer emits `data-variant` or `data-size` DOM attributes that the `radix-vega` wrapper added.
- Non-button rendered targets (`<a>` / TanStack Router `<Link>`) explicitly set `nativeButton={false}` so Base UI handles keyboard/ARIA semantics without assuming a native `<button>`.

## Verify by hand

- Click navigation buttons on `/`, `/$slug`, `/app`, Dashboard cards, and `/invite/$token` to confirm client-side routing still works with no full page reload.
- In `/app/pengaturan/pengurus`, create an invitation link and click "Kirim via WhatsApp" to verify the external `<a>` opens cleanly in a new tab with button styling intact.
- Check disabled state and keyboard focus (`Tab` + `Enter` / `Space`) on a regular `<Button>` and a link `<Button>`.
