# @vritti/quantum-ui - Development Best Practices

This document outlines the architectural patterns, conventions, and best practices for contributing to the @vritti/quantum-ui component library.

## Project Overview

@vritti/quantum-ui is a modern, TypeScript-first React component library built on:
- **Radix UI** primitives for accessibility
- **Tailwind CSS v4** for styling
- **shadcn/ui** design patterns
- **class-variance-authority (cva)** for variant management

## Directory Structure

```
quantum-ui/
├── lib/                    # Source code (published)
│   ├── components/         # Public component wrappers
│   │   └── ComponentName/
│   │       ├── ComponentName.tsx
│   │       ├── ComponentName.stories.tsx
│   │       └── index.ts
│   ├── context/           # React context providers
│   ├── hooks/             # Custom React hooks
│   ├── utils/             # Utility functions
│   └── index.ts           # Main barrel export
├── shadcn/                # shadcn base components (internal)
│   └── shadcnComponentName/
│       ├── component.tsx
│       └── index.ts
├── dist/                  # Build output
└── vite.config.ts         # Build configuration
```

## Critical Best Practices

### 1. NEVER Export shadcn Components Directly

Always wrap shadcn components with an alias. This ensures:
- Consistent naming across the package
- Ability to add custom logic later without breaking changes
- Proper tree-shaking

```typescript
// WRONG - Direct re-export breaks bundling
export { Skeleton } from '../../../shadcn/shadcnSkeleton';

// CORRECT - Import with alias, then export
import { Skeleton as ShadcnSkeleton } from '../../../shadcn/shadcnSkeleton';
export const Skeleton = ShadcnSkeleton;
```

### 2. Component File Structure

Each component should have its own directory under `lib/components/`:

```
lib/components/MyComponent/
├── MyComponent.tsx          # Component implementation
├── MyComponent.stories.tsx  # Storybook stories (optional)
└── index.ts                 # Barrel export
```

**MyComponent.tsx:**
```typescript
import { ShadcnComponent as BaseShadcnComponent } from '../../../shadcn/shadcnComponent';

// If wrapping shadcn
export const MyComponent = BaseShadcnComponent;

// If custom component
export interface MyComponentProps {
  // Props interface with JSDoc
}

export const MyComponent: React.FC<MyComponentProps> = (props) => {
  // Implementation
};
```

**index.ts:**
```typescript
export { MyComponent } from './MyComponent';
// Export types if defined
export type { MyComponentProps } from './MyComponent';
```

### 3. Export Registration Checklist

When adding a new component, update these files:

1. **`lib/components/index.ts`** - Add barrel export:
   ```typescript
   export * from './MyComponent';
   ```

2. **`package.json`** - Add to exports field:
   ```json
   "./MyComponent": {
     "types": "./dist/lib/components/MyComponent/index.d.ts",
     "import": "./dist/components/MyComponent.js"
   }
   ```

3. **`vite.config.ts`** - Add entry point:
   ```typescript
   'components/MyComponent': resolve(__dirname, 'lib/components/MyComponent/index.ts'),
   ```

### Shared type modules — `lib/types/*` + `./types/*` subpaths

Cross-app TYPE surfaces (not component props) live in `lib/types/<name>.ts` and are exported at
`@vritti/quantum-ui/types/<name>` (see `types/api-response`, `types/conditions`, `types/table-state`). quantum-ui is
generic: Vritti's catalog types live in `@vritti/platform/catalog` and its permission locks, lock wording and
`OrgContext` in `@vritti/platform-ui` (`../vritti-platform`) — never add them back here.

### 4. TypeScript Conventions

- Export prop interfaces alongside components
- Use JSDoc comments for public APIs
- Prefer `interface` over `type` for props
- Use React.FC sparingly (prefer explicit return types)
- Always export types that consumers might need

```typescript
/**
 * Props for the MyComponent
 */
export interface MyComponentProps {
  /** Size variant of the component */
  size?: 'sm' | 'md' | 'lg';
  /** Additional CSS classes */
  className?: string;
}

/**
 * MyComponent renders a...
 *
 * @example
 * ```tsx
 * <MyComponent size="lg" />
 * ```
 */
export const MyComponent: React.FC<MyComponentProps> = ({
  size = 'md',
  className,
}) => {
  // Implementation
};

MyComponent.displayName = 'MyComponent';
```

### 5. Styling Guidelines

- Use Tailwind CSS v4 utility classes
- Import `cn` utility from `../../../shadcn/utils` for class merging
- Follow the design token system (see `lib/index.css`)
- Support dark mode via `.dark` class variants
- **NEVER hardcode color values** (hex, rgb, hsl, oklch) - always use design system tokens

```typescript
import { cn } from '../../../shadcn/utils';

<div className={cn(
  'bg-background text-foreground',
  'rounded-md border border-border',
  className
)} />
```

### 6. Color Usage Guidelines

**CRITICAL: Never hardcode colors.** Always use design system tokens from `lib/index.css`.

Available semantic colors:
- `primary` / `primary-foreground` - Brand primary color
- `secondary` / `secondary-foreground` - Secondary actions
- `muted` / `muted-foreground` - Subtle backgrounds/text
- `accent` / `accent-foreground` - Accent highlights
- `destructive` / `destructive-foreground` - Error/danger states
- `warning` / `warning-foreground` - Warning states
- `success` / `success-foreground` - Success states
- `background` / `foreground` - Base colors
- `card` / `card-foreground` - Card surfaces
- `border`, `input`, `ring` - UI element colors

```typescript
// WRONG - Hardcoded colors
<div style={{ color: '#16a34a' }} />
<div className="text-green-600" />  // Tailwind palette colors may not match theme

// CORRECT - Design system tokens: fills take the token, text and icons take its ink tone
<div className="text-success-ink" />
<div className="bg-success/15 text-success-ink" />
<CheckCircle className="text-success-ink" />

// WRONG - the fill colour as text fails contrast
<div className="bg-warning/15 text-warning" />
```

Text and icons in a status or brand colour take its **ink** tone — `text-success-ink`, `text-warning-ink`,
`text-info-ink`, `text-destructive-ink`, `text-primary-ink`. The plain token (`success`, `warning`, `primary`, …) is the
**fill**: as text it fails contrast (amber on its own tint is under 2:1), while each ink tone keeps WCAG AA on every
surface and tint in both themes. Text on a solid fill takes the `-foreground` token.

For opacity variants, use Tailwind's opacity modifier:
```typescript
<div className="bg-success/15" />  // 15% opacity
<div className="bg-destructive/20" />  // 20% opacity
```

### 6. shadcn Component Integration

The `shadcn/` directory contains base implementations following shadcn/ui patterns:

- Each component lives in `shadcn/shadcnComponentName/`
- Uses Radix UI primitives where applicable
- Implements cva for variant management
- Follows shadcn naming conventions

When wrapping, prefer the simple alias pattern unless you need to:
- Add default props
- Extend functionality
- Compose multiple components

## Build Commands

**Note:** This project uses **pnpm** as the package manager.

```bash
# Development
pnpm dev

# Build library
pnpm build

# Run Storybook
pnpm storybook

# Code Quality (Biome)
pnpm check    # Check and auto-fix issues
pnpm format   # Format code
pnpm lint     # Lint code
```

## Common Patterns

### Wrapping shadcn Components (Simple)

```typescript
// lib/components/Progress/Progress.tsx
import { Progress as ShadcnProgress } from '../../../shadcn/shadcnProgress/Progress';

export const Progress = ShadcnProgress;
```

### Custom Component with Variants

```typescript
import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../../shadcn/utils';

const myComponentVariants = cva(
  'base-classes here',
  {
    variants: {
      variant: {
        default: 'variant-default-classes',
        outline: 'variant-outline-classes',
      },
      size: {
        sm: 'size-sm-classes',
        md: 'size-md-classes',
        lg: 'size-lg-classes',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'md',
    },
  }
);

export interface MyComponentProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof myComponentVariants> {}

export const MyComponent = React.forwardRef<HTMLDivElement, MyComponentProps>(
  ({ className, variant, size, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(myComponentVariants({ variant, size, className }))}
        {...props}
      />
    );
  }
);

MyComponent.displayName = 'MyComponent';
```

## Hooks (`lib/hooks/`)

Custom hooks live in `lib/hooks/` and are exported from `@vritti/quantum-ui/hooks`.

### `useDialog`
Controls a dialog's open/close state. Returns `{ isOpen, open, close }`.

```typescript
import { useDialog } from '@vritti/quantum-ui/hooks';
const dialog = useDialog();
// dialog.open()    — opens
// dialog.close()   — closes
// dialog.isOpen    — current state
```

### `DialogActions`
A dialog's action bar (Cancel / Save …): a divider with the buttons right-aligned, stacked on mobile. Once Tab lands on
one of its buttons, ← / → move between them (the way the page reads). Put a dialog's buttons in it rather than a
hand-made row, so they get this.

### `useConfirm` — work the confirm button does
`confirm({ …, onConfirm: () => mutation.mutateAsync(…) })` keeps the dialog open with its confirm button loading (and
Cancel off) until the promise settles: it closes and resolves `true` on success, stays open to retry or cancel on
failure. `RowActions` items and `DangerZone` with `confirm` do this for an `onClick` that returns a promise.

### `useDataDialog`
A dialog opened for one thing at a time — a row, a timeline bar, a gap. `open(data)` opens it with that data; `Dialog`
takes `render` (instead of `content`) and receives it, and `title` / `description` may be functions of it. Never pair
`useDialog()` with a `useState` holding what the dialog is about.

```typescript
const editDialog = useDataDialog<PriceRow>();
// editDialog.open(row)
<Dialog
  handle={editDialog}
  icon={Pencil}
  title={(row) => `${row.name} · Price`}
  description="…"
  render={(close, row) => <EditPriceDialog price={row} onSuccess={close} onCancel={close} />}
/>
```

The dialog keeps the last data after it closes, so its content stays while it animates out. It opens only through
`open(data)` — no `trigger` or `anchor`.

### `Form` — a field's own `onChange`
A field inside `<Form>` keeps its own `onChange`: it runs after the form's, with the same value. React to a field there
— clear a dependent field (`form.resetField`), make a date follow another — never in a `useEffect` watching it.

```tsx
<CurrencyField name="unitPrice" onChange={() => form.resetField('mrpId')} />
<DatePicker name="orderDate" onChange={(date) => { if (date && !form.getFieldState('taxDate').isDirty) form.setValue('taxDate', date); }} />
```

### `useDialogLink` + `dialogLink`
Opens a page's dialog when the user arrives through a link, once, with prefilled values. `dialogLink(flag, values, extra?)`
builds the query string; `useDialogLink(handle, flag, { keys, enabled })` opens `handle`, returns `{ prefill }` (empty
again once it closes) and removes the flag and `keys` from the URL with `replace`. The pure parts (`dialogLink`,
`takeDialogLink`) live in `lib/utils/dialogLink.ts` with tests.

```typescript
import { dialogLink, useDialog, useDialogLink } from '@vritti/quantum-ui/hooks';
navigate(`${targetPagePath}${dialogLink('newQuotation', { supplierId })}`); // the target page's path, never hard-coded
const { prefill } = useDialogLink(createDialog, 'newQuotation', { keys: ['supplierId'], enabled: canAdd });
```

### `useSlugParams`
Reads the `:slug` route param (format: `name~uuid`) and returns `{ name, id }`.

```typescript
import { useSlugParams } from '@vritti/quantum-ui/hooks';
const { name, id } = useSlugParams(); // id = UUID for API calls
```

Route param must be named `:slug`. Build slugs with `buildSlug` from `@vritti/quantum-ui/slug`.

### `useMeasuredHeight`
Sizes a box to end `bottomGap` px above the window's bottom, measured from where the box starts — whatever sits above
it. Re-measures on window resize and when anything above the box resizes (it observes the box's ancestors and their
previous siblings: a header step bar collapsing, an alert appearing). A ResizeObserver's update paints a frame late, so
a component that animates its own size calls `announceLayoutAnimation(element, durationMs)` (event
`LAYOUT_ANIMATION_EVENT`); every measured box after it in the page then re-measures on motion's frame loop and commits
before the frame paints, for the duration plus 100ms (PageHeader's stepper does this). Never returns less than `minHeight` (320), so a
box with content below it stays usable and the page scrolls. `height` is `undefined` until measured or while disabled —
fall back to a fixed height then. Used by `PageContent mode="tab"` / `mode="stepper"`, `DataTable mode="stepper"` and
`DataTableSkeleton mode="stepper"`.

```typescript
import { useMeasuredHeight } from '@vritti/quantum-ui/hooks';
const box = useMeasuredHeight<HTMLDivElement>({ enabled, bottomGap: 24, minHeight: 320 });
<div ref={box.ref} style={{ height: box.height ?? 'calc(100vh - 347px)' }} />
```

---

## PageHeader — the `stepper`

`PageHeader` takes a step bar: `stepper={{ steps, currentStep, progress?, selectedStep?, isStepClickable?, onStepClick? }}`
(`StepProgressStepsProps`). Expanded, the full bar sits 24px under the header row; collapsed, the compact row
(dots, label, "Step n of m", partial `progress` on the current segment) replaces the description, which moves to the
title's `title` tooltip. Collapse / expand is a size animation like the sidebar's (`STEPPER_ANIMATION_MS`, 200ms; zero
under reduced motion): the description and bar fade and slide out while the compact row comes in, and the reverse.
Resting the pointer on the compact row for `STEPPER_PEEK_OPEN_DELAY_MS` (120ms) expands it in layout, not as an overlay;
leaving the row / description / bar for `STEPPER_PEEK_CLOSE_DELAY_MS` (200ms) collapses it. Keyboard focus on a compact
step expands it and moves focus to the same step in the bar; Escape or focus leaving collapses it. Touch never peeks.
A peek never calls `onStepperModeChange`; the toggle's `aria-expanded` follows the pinned mode.
The toggle is the last item of the actions area; only it changes the mode (`stepperMode` + `onStepperModeChange`, or
`defaultStepperMode`). `stepperCollapsible={false}` drops the toggle and keeps the bar expanded (wizards), unanimated. The bar
scrolls sideways by itself on narrow screens. Without `stepper` the header renders exactly as before. Content under it
that must reach the window's bottom uses `PageContent mode="stepper"` / `DataTable mode="stepper"`, which measure, and
the loading state uses `PageHeaderSkeleton showStepper` (`stepperMode="collapsed"`, `stepperSteps`,
`stepperCollapsible`). The step pieces both `PageHeader` and `StepProgressIndicator` draw live in
`StepProgressIndicator/StepProgressParts.tsx` and are internal.

---

## DropdownMenu — `dialog` item type

The `DropdownMenu` `items` array supports a `dialog` type that renders a Dialog outside the dropdown content (so it survives unmount when the dropdown closes):

```typescript
{
  type: 'dialog' as const,
  id: 'edit',
  label: 'Edit',
  icon: Pencil,
  dialog: {
    title: 'Edit Item',
    description: 'Optional description',
    content: (close) => <MyForm onSuccess={close} onCancel={close} />,
    footer?: ReactNode,  // optional custom footer
  },
}
```

The DropdownMenu tracks `activeDialogId` internally and renders all dialog-type items' Dialogs as siblings outside the Radix `DropdownMenuRoot`.

### Gating items

`item` / `checkbox` / `sub` / `dialog` / `custom` items take `permission?: string` and `hidden?: boolean`. Not granted → the item is dropped (and if it was a `dialog`, its Dialog never mounts); locked → disabled, its icon swapped for the `PermissionLockIcon`, and the reason rendered in the trailing shortcut slot (a disabled Radix item swallows pointer events, so a hover tooltip would never fire). A `sub`/`group` whose children are all revoked is dropped, and a menu left with no items renders nothing at all rather than an empty kebab. `group` itself is NOT gated — it is a label plus its children, each of which carries its own code.

**`RowActions` is for DataTable rows only.** Card and panel actions use `DropdownMenu` directly — the two have different action styling.

---

## DataTable & context filters — the contract

- **`useDataTable({ query, columns, slug, label, … })`** takes the page's query (anything with `data` /
  `isLoading` / `isFetching` — a TanStack `useQuery` result fits; type `DataTableQuery<TData>`) and returns a
  **`DataTableInstance`**: `{ table, isLoading, isFetching, contextValue, isLoaded, selection }`. **`<DataTable table={instance}>`**
  renders the whole instance — DataTable has no `isLoading` / `isFetching` props. Don't reintroduce a `serverState`
  option or loading props; anything a page must also wait on is folded into the `query` it passes.
- **Selection is by row id and survives paging.** Rows are keyed by their `id` (or `getRowId`; the index only when a
  page's rows lack a unique id), so a tick stays with its row across pages. `selection` holds the whole selection —
  `ids`, `rows` (every ticked row seen on any page; what Export Selected exports), `count` — while
  `selectActions(rows, selection)` also gets the ticked rows of the page in view. All matching can't be exported from the
  selection bar: those rows were never loaded. Changing the
  filters or search clears it. A row `enableRowSelection` refuses shows a disabled checkbox.
- **`enableSelectAllMatching`** adds "Select all N matching" to the selection bar once a whole page is ticked:
  `selection.allMatching` then stands for every row the filters match minus `selection.excludedIds`, and
  `selection.count` is `matchingCount` (the response's `selectableCount`, else its `count`) minus those. A bulk action
  sends `{ allMatching, ids | excludedIds }` and the server re-applies the table's saved filters — never the rows on the
  client. `selection.clear()` (or `table.resetRowSelection()`) ends it.
- **A filter moved from `filters` to `contextBar` keeps what users saved**: once the state is loaded, `DataTable` moves a
  panel condition whose control now sits in the context bar there with it (`movedToContext.ts`).
- **Context-mode filters** (`mode="context"`) all render through `ContextAnchorText` and take a **`loading`** prop that
  holds the value's place with a pulsing bar. A new context-capable filter must accept `loading` and pass it to
  `ContextAnchorText`. `DataTable` injects `loading` into its bound context-bar filters (via `bindFilters`) until the
  stored state is shown (`meta.isLoaded`).
- **Fields and filters come in pairs, one folder and one subpath per pair**: `Select/` (`Select` / `SelectFilter`),
  `Date/` (`DatePicker` / `DateFilter`), `DateRange/` (`DateRangePicker` / `DateRangeFilter`), `DateTime/`
  (`DateTimePicker` / `DateTimeFilter`), `DateTimeRange/` (`DateTimeRangePicker`), `Switch/`, `CurrencyField/`, plus
  `ValueFilter`. Import both from the pair's subpath (`@vritti/quantum-ui/DateTime`). The field (a form input) returns
  its plain value; the filter returns a `FilterCondition` (`{ field, operator, value }`) and takes `mode="filter"` (a
  chip) or `mode="context"` (a context-bar selector). A toolbar or context-bar control is always the filter — never a
  field given a hand-styled trigger.
- **Filter chips share one look**: `filterChipClass(held)` / `CONTEXT_ANCHOR_CLASS` / `ContextAnchorText` from
  `Select/contextAnchor.tsx` — never copy the chip classes into a new filter.
- **Date pickers share `DateInput/`**: `PickerField` (label, lock, disabled tip, description/error), `PickerDisplayInput`
  (the read-only `disableInput` field), `PickerPopover` + `CalendarButton`, `ClearFooter`, `DateFilterTrigger` (every
  date filter's chip / context trigger with its inline ✕), and `dateParts` (`parseIsoDay`, `toIsoDay`, `outsideDays`,
  `isWithinDays`, `clampMonth`). A new date control is built from these. `DateTimeFilter` is `DateTimePicker` with an
  `anchor` (ISO instant; `operator`, `defaultTime`, `timeZone`, `formatValue` for the chip's text).
- **`SelectFilter`** sets `loading` itself in context mode while it resolves the held value's label
  (`useSelect().resolving`) or picks its first option. **`selectFirst`** (single select) picks the first enabled
  option whenever nothing is selected, and waits while `loading` is set, so it never replaces a saved value on its way.
  `clearable={false}` + `selectFirst` makes `value` optional in the types.
- **`setTableContext(slug, conditions)`** (exported from `DataTable`) merges context conditions into a table's saved
  state server-side (`PATCH {statesEndpoint}`) — how a link opens a table at a context. The caller drops the table's
  cached query before navigating.
- **`useContextState` + `<ContextBar>`** (`@vritti/quantum-ui/ContextBar`) are the same context bar for views that are
  not tables: the hook loads the saved `FilterCondition[]` itself (`GET {contextStatesEndpoint}?slug=`), fills
  defaults, applies `resets` (dependent fields cleared when a field changes) and saves with `PUT {contextStatesEndpoint}`;
  `<ContextBar>` binds its children through the same `bindFilters`. The view's own response carries no context.
- **Stale values heal themselves**: a `SelectFilter` drops a held value its endpoint no longer returns (deleted, or no
  longer offered for its params) once the `values=` lookup has succeeded — `useSelect().missingValues`. A context default
  or `selectFirst` then fills the gap. Works the same in table panel filters, DataTable context bars and `<ContextBar>`.
- **`useSelect` is internal** to `Select` / `SelectFilter` and is not exported. A form that needs the option a select
  holds (its additionals) passes a `useContextState()` instance as the select's `context` and reads `selectedOption`.
- **Toolbar** (one row): the context bar on the left; on the right the search, the filter toggle, the **View menu**,
  import/export and `toolbarActions`. The search is always open and compact (its field 160px, 256px while it has the keyboard; a longer column name widens the bar to the left);
  `/` jumps into it — only the table last used (else the one most on screen) answers, only one inside an open
  dialog/popover while one is open, never while a field has the keyboard, and never while `useBarcodeScanner` listens
  (`holdSearchShortcut` in `lib/utils/searchShortcut.ts`). The View menu (`DataTableViewMenu`) names the view in use (a
  dot while it has unsaved changes) and opens on two panes: the saved views (Default = the table as built, a ⋯ per own
  view for Rename / Share / Delete, Save / Save as New View / Discard while changed, New View) and the layout of the view
  in use (row density, columns to drag / pin / hide, Lock column sizes, and a separate Reset each for visibility —
  back to how the table starts its columns, `meta.hidden` ones hidden — pins (the tick column stays pinned), widths and
  order). Its
  dialogs render outside the popover, which closes as they open.
- **Keyboard shortcuts** (`lib/utils/tableShortcuts.ts`): every DataTable answers keys while it's the table in use (the
  same rule as `/`; ignored while a field has the keyboard, inside an open menu / list / dialog the table isn't in, and
  while `useBarcodeScanner` listens — `holdTableShortcuts`). Rows: ↑/↓ or J/K highlight a row (a click highlights it
  too), Enter runs its `RowActions` item with `id: 'view'` (else, like `.`, moves the keyboard onto the row's own
  action buttons — ← / → or Tab between them, Enter presses, the ⋮ opens its menu); E runs its `id: 'edit'` action and
  Delete / Backspace its `id: 'delete'` action, pressed as a click would (its dialog, its confirm), the delete always
  confirmed — the standard "Delete?" when the action has no confirm of its own. Selection: X / Space tick the row, Shift+X ticks the range from the last one, Mod+A the page, Esc clears the
  selection (else the highlight). Table: `/` search, C context, F filters, `[` / `]` pages, R refresh, `?` the shortcut sheet
  (every shortcut the table has; faded when it doesn't apply right now). Views: V the View menu, Alt+1…9 the saved
  views, Alt+0 Default. A page's Add button opts in with `<Button shortcut="n">` (any Button inside the table's tree;
  pressed by click, so gating and disabled state hold). Parts of a table add their own with `useTableShortcut(s)`
  (`{ combos, label, group, run, enabled?, hidden? }`); a row's actions reach the keyboard through
  `useRowShortcutTarget`. The search is the only control showing its key (`/`, while it's empty and doesn't have the keyboard, and not
  while another table has the keys); `?` is how users find the rest.
- **Everything works without a mouse**: C opens the first context picker (Tab moves to the next; Enter opens it); F
  opens the filter panel with the keyboard on its first filter (Tab between filters, Enter opens one, Esc closes the
  panel back onto the filter button); V opens the View menu on the view in use (↑ / ↓ / Home / End move through it,
  `moveFocusWithArrows`; Esc returns to the button). Any panel that opens from a key moves the keyboard into itself,
  and closing it returns the keyboard to what opened it. Date filters (`DateFilter`, `DateRangeFilter`) open on the
  typed date's first box: Enter applies what's typed (a range's start moves on to its end until both are set), ↓ moves
  into the calendar (arrows + Enter pick a day) — `DateSegments` `onEnter`. See the `KeyboardShortcuts` story.
- **Column `meta`**: `grow` (takes the width the other columns leave), `hidden` (starts hidden until the user shows
  it), `label` (names a column whose header is a node, for the column settings and export), `groupControls` (a column
  group whose header holds controls instead of a label: they sit on the group's bracket in a taller group row, e.g. a
  timeline's window) and `flush` — the cell
  renders its content edge to edge, with no density padding and no centring wrapper, so a cell drawing across its whole
  width (a timeline, an inline bar) lines up with a header that fills its cell the same way (`absolute inset-0`; the
  header cell is `relative`). See the `FlushColumn` story.
- **Row reorder**: put `getDragHandleColumn()` first in the columns and pass `rowReorder={{ onMove, disabledReason?,
  canMove? }}`. A drop is reported once as a `RowMove` — `{ id, anchorId, type }`, `type` `AFTER` when the row moved down
  onto `anchorId`, `BEFORE` when it moved up (`MoveTypeValues`, the same as api-sdk's) — ids of the rows on screen; send it as is (api-sdk `MoveDto` /
  `moveToKey` place the row next to that anchor in the whole list, so filters and pages don't matter), then refetch.
  `disabledReason` disables every grip with that tip (pass it while the table is sorted by anything but its order);
  a row `canMove` refuses has no grip and takes no drops. Pointer (5px to start) and keyboard (focus the grip, space,
  arrows, space). Auto-scroll is off: a dragged row grows the scroll box it sits in, which made it run away; the
  wheel still scrolls. See the `RowReorder` story.
- **Types**: conditions (`FilterCondition`, operators, `SortCondition`, `SearchState`) live in `types/conditions`; a
  table's saved state (`TableState`, `TableFilters`, `DensityType`, `EMPTY_TABLE_STATE`) in `types/table-state`.

## Timeline — periods along a month axis (`@vritti/quantum-ui/Timeline`)

Rows of dated periods (rules, rates, validity) drawn along a shared month axis. It draws only: the page works out each
row's segments (`{ id, from, to, label, tone, hatched?, icon?, tooltip? }`, ISO days, null = open) and passes them in.

- **In a DataTable**: `timelineColumn({ controls: { state, legend?, legendNote? }, marker?, getSegments, getRowLabel,
  gapLabel?, onSegmentClick?, onGapClick? })` returns a column whose header is the axis (`TimelineAxis`) and whose cells
  are the rows' tracks (`TimelineTrack`), under a column group whose header holds the window's controls
  (`TimelineWindowBar`: the months in view between earlier / later, then zoom, Today and the Key) — never put them in
  the toolbar. Pass `window` (+ `today`) instead of `controls` for a fixed window. It is `meta.flush` + `meta.grow`, so
  the bars line up with the axis and the column takes the width the others leave; paging, filters, search and row drag
  work as on any table.
- **The window**: `useTimelineWindow(today, months = 12)` (opens a month before today) gives the state; `today` is the
  workspace's (`isoTodayDate(workspaceTimeZone())`); `marker` adds a second line (an as-of date).
  `TimelineWindowControls` lays the same controls out for a timeline outside a table.
- **Tones**: `primary` / `primary-muted` / `primary-soft` for an order or emphasis, `success` / `warning` /
  `destructive` / `neutral` for states (soft fills, `-ink` text); `hatched` for a state that must not rely on colour
  (blocked). Give a `TimelineLegend` beside every timeline. Open ends fade into the edge; `gapLabel` draws the periods
  with nothing set as dashed, clickable gaps.
- Positions use `inset-inline-start`, so a right-to-left locale mirrors the axis; month names come from the locale.
- Geometry is pure and tested (`geometry.ts`: `placePeriod`, `monthTicks`, `gapsBetween`, `shiftWindow`). Stories:
  `Timeline/SourcingRules` (DataTable with row drag and an as-of marker) and `Timeline/Standalone`.

## Charts — the `useChart` contract

`lib/components/Chart/` owns what every chart shares; each chart (`LineChart`, `AreaChart`, `BarChart`, `PieChart`,
`RadarChart`, `RadialChart`) takes a `chart` instance and only its own display props.

- `useChart({ query | data, select, slug?, defaultContext?, resetOnOpen?, resets?, onStatePush? })` — `query` is query
  options (it runs them itself, first request held until the context bar settles: loaded, saved, every control done
  checking/picking); `select(data,
  context)` returns `{ rows, series: [{ id, label, color? }], …extras }`; `LineChartSelection` adds `xDomain`,
  `yDomain`, `markers`. With a `slug` it holds the context bar's saved state (`chart.context`, via `useContextState`).
- Colour slots live in `useChart` (stable per series id, palette `--chart-series-1..8`); a series' own `color` skips
  the palette. `chart.view.config` is the built `ChartConfig` — charts never take one.
- `ChartFrame` renders the `contextBar` slot above the bordered frame. `tab` mode (default) sizes bar + frame to the
  screen below a tab's header and the frame flexes into what the bar's rows leave; `compact` is an `h-96` frame;
  `className` adjusts the frame. It renders every state in the frame: skeleton (`chart.isLoading`), failed load
  with Retry, empty (`emptyState`), refetch failure over the drawn chart. A new chart renders inside `ChartFrame`.
- `ChartKey` is the series key card (`value` / `detail` render props, skeleton rows while loading).

## Permission gating — the `permission` prop

Components consume the app's RBAC gate via `@vritti/quantum-ui/PermissionGate` (`usePermission(code) → { granted, locked, available, reason, lockTip, lockTitle, lockDescription }`, `reason` being
`'UPGRADE' | 'RESTRICTED' | 'SETUP'` and the wording supplied by the host's gate; no provider mounted → everything resolves granted). A `permission?: string` prop is built into: **`Button`**, **`Switch`**, **`CompactSwitch`**, **`DataTable`**, **`RowActions`** items, **`DropdownMenu`** items, **`Tabs`** `TabItem`, and **`DangerZone`**. Behavior: not granted → hidden (a `TabItem` is dropped); granted but locked → disabled + lock icon + upsell tooltip. `DangerZone` also hides the whole card when not granted and takes **`showWarning: boolean`** to render its `warning` alert.

When adding a NEW interactive component that represents a gated action, follow the same pattern — accept an optional `permission`, resolve with `usePermission`, hide when `!granted`, disable + `PermissionLockIcon`/`lockedTip` when `locked` (mirror `Button`). Never gate by CSS-hiding a mounted subtree.

## Troubleshooting

### Build Errors

1. **Type errors**: Ensure all types are exported in index.ts
2. **Module not found**: Check vite.config.ts entry points
3. **Export errors**: Verify package.json exports field

### Common Mistakes

- Forgetting to update all three config locations when adding components
- Direct re-exports instead of alias imports
- Missing displayName on components
- Not exporting types alongside components

## Resources

- [shadcn/ui Documentation](https://ui.shadcn.com)
- [Radix UI Primitives](https://www.radix-ui.com/primitives)
- [Tailwind CSS v4](https://tailwindcss.com)
- [class-variance-authority](https://cva.style/docs)
