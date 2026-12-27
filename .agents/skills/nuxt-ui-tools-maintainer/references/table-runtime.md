# Table Runtime

The table runtime is currently the richest domain in this repository.

It is the best current example of how this repository wants complex feature domains to evolve.

## What The Table Domain Is Responsible For

The table domain owns:

- schema-driven data-list configuration
- table, grid and board presentation modes
- URL-backed table state
- column and filter definitions
- selection, actions, controls, and context-aware interactions

The table domain should hide complexity behind a clean consumer flow:

1. define the schema
2. create the table with `useTable(...)`
3. render it with `DataList`

## Core Internal Layers

### Public layer

- `src/runtime/table/index.ts`
- `src/runtime/table/schema/index.ts`
- `src/runtime/table/composables/use-table.ts`

These should stay clean and consumer-oriented.

They should expose a stable package surface and avoid leaking orchestration details.

### Orchestration root

- `src/runtime/table/composables/use-table-internals.ts`

This is the best current map of how the domain fits together.

When you need the fastest understanding of current table wiring, start there.

### Major orchestration slices

- layout:
  `use-table-layout.ts`
- query state:
  `use-query-state.ts`
- state resolution:
  `use-table-state.ts`
- data:
  `use-table-data.ts`
- API:
  `use-table-api.ts`
- filters:
  `use-table-filters.ts`
- filter presentation:
  `use-table-filter-presentation.ts`
- tree rows (flattening, expansion state, branch motion, hover path):
  `use-table-tree.ts`, with the pure index and flatten in `utils/tree.ts`
- row groups (groups of the loaded rows, fold state, fold motion): `use-table-groups.ts`, with the
  pure grouping in `utils/groups.ts`; the data stays flat and header rows exist only in what the
  table renders (`displayRows`) and in the grid's chunks
- board (one query per open column, folds, moves): `use-table-board.ts`, created by
  `use-table-data.ts`; the optimistic moves live in `use-table-board-moves.ts`, with the pure replay
  in `utils/board/moves.ts` and the requests in `utils/board/{columns,request}.ts`
- selection:
  `use-table-selection.ts`
- columns:
  `use-table-columns.tsx`
- controls:
  `use-table-controls.ts`
- pagination helpers:
  `use-table-pagination.ts`

These composables should coordinate prepared domain logic rather than re-implementing the lower layers.

### Pure logic slices

- general:
  `src/runtime/table/utils/*`
- columns pipeline:
  `src/runtime/table/utils/columns/*`
- filter pipeline:
  `src/runtime/table/utils/filters/*`

This is where config/registry-driven behavior should live when the feature has multiple variants.

### Rendering

- shell:
  `src/runtime/table/components/DataList.vue`
- layout/table/grid renderers under:
  `components/*`

### Board rules

- A move never edits the query cache. It joins a list that is replayed over whatever the source last
  returned, and leaves the list once both columns were fetched after the save and agree with it.
- Every way to move a card ends in `board.move(...)`: drag, keyboard, menus, `table.board.move`.
  Feedback (highlight, announcement, clearing the selection) follows its `moved` signal in
  `components/board/board-moving.ts`, so a new way to move needs nothing more.
- `components/board/board-drag.ts` is the only file that knows the drag library. It is imported on
  demand, and `src/module.ts` lists the library's entry points for Vite: they are reached from
  inside `node_modules` and depend on CommonJS files. A new entry point must be added there, and
  checked with a packed install, because the playground resolves it without the list.
- A column without cards outlines the place of one (`empty` slot) and picks its words in
  `board-column.vue`: error, drop target, hidden by a filter (`hidesCards`), the column's `empty`.
  When every column is empty the renderer keeps their names (`bare`) and shows one message below.
- A filter on the `groupBy` field narrows the open columns. The values it leaves out stay as folded
  columns (`filteredOut`); opening one adds its value to the filter. They only go away on a
  read-only board that shows the filter.
- Which filters a layout shows and which ones count is decided in `utils/filters/layouts.ts`. The
  board's own filter counts without being shown. Read `offeredDefinitions` to draw filters and
  `appliedFilters` to query, never `schema.filters.ui` directly.
- Columns share the free width between `TABLE_BOARD_GEOMETRY.column` and `columnMax`. Spacing an app
  may change belongs in `TABLE_BOARD_SLOT_CLASSES`, not in the stylesheet: unlayered CSS beats
  `ui.board.ui`.
- The board pins its horizontal bar (`horizontalPinned`): the table shows it on hover only, which a
  mouse without a trackpad would not find.
- `board-mark.vue` draws a column's icon or dot, in its colour, everywhere a column is named.
- Reloads after a move are silent: `status.isFetching` stays false for them.

## Current Architecture Flow

The current high-level flow is:

1. `defineTableSchema(...)` resolves schema-facing builders into normalized schema data
2. `useTable(...)` exposes the consumer-facing table instance
3. `use-table-internals.ts` wires the domain graph
4. orchestration composables prepare layout, state, data, API, filters, selection, controls, columns, and pagination
5. `DataList.vue` and layout renderers consume the prepared state

Filter presentation is now its own orchestration concern:

- tag filters
- panel filters
- tag-dynamic filters
- panel draft state and apply/clear behavior

Do not collapse that back into render components.

## Where New Feature Code Usually Goes

If the work is about:

- public schema shape:
  `types/`, `schema/`, and builder-facing utils
- table state wiring:
  `composables/use-table-*.ts`
- pure filters logic:
  `utils/filters/*`
- pure columns logic:
  `utils/columns/*`
- rendering:
  `components/*`

Do not default to `use-table-internals.ts` as the place to add feature logic.
That file should stay an orchestration map, not a dumping ground.

## Table-Specific Internal Rules

- keep `DataList.vue` as a shell, not the domain brain
- keep variant-heavy logic in normalized utils/config-driven structures
- keep table state lean
- reduce extra reactive bridges when the abstraction can be improved directly
- keep columns as a pipeline
- keep filters definition-driven
- keep filter definitions organized around `behavior`, `display`, `source`, `editor`, and `preview`
- keep filter surface behavior in `use-table-filter-presentation.ts`, not in tag/panel components
- keep shared option editor state in `use-option-filter-editor-state.ts` instead of re-deriving list/tree/search/summary state in multiple components
- keep transient tag-session behavior in `use-filter-tag-session.ts` instead of repeating activation/open/close logic across tag components
- keep searchable option popovers on shared building blocks such as `FilterSearchablePanel.vue` and `FilterOptionPickerContent.vue`
- keep client facet computation in the data/query layer, not in filter UI composables
- keep actions, filters, columns, and layouts easy to document on the consumer side
- prefer normalized state shapes that are easy to serialize, explain, and test
- schema-owned user-facing text must support lazy translation values instead of raw-string-only contracts
- fix text contracts at the owning type/util layer; do not work around missing lazy-text support by rebuilding full schemas in `computed(...)`
- when a table text surface needs plain rendered output internally, resolve it in the owning utility layer from the lazy source instead of narrowing the public API back to `string`

## State Design Rule

Table state should be modeled as directly as possible.

Avoid this pattern when the abstraction can be improved:

- low-level query refs
- then grouped computed bridges
- then public reshaping computed bridges

Prefer:

- one grouped query-state abstraction for the domain slice
- one public mapping only when the public API truly needs a different shape

The existing query-state integration works, but it is still a known simplification target.

## Tree Rows

`table.tree` makes rows hold child rows. The design rules that must survive any change:

- TanStack's expanded row model (`rowExpandingFeature`, `createExpandedRowModel`, `getSubRows`) is
  deliberately not used. It materialises every descendant before the virtualizer sees a row. The
  nested source rows stay as they are; `utils/tree.ts` indexes them once per data change
  (`buildTableTree`, iterative, parent pointers, no per-node arrays) and `flattenVisibleTree` walks
  only the open branches. `table-renderer.vue` virtualizes that flat list exactly as it does a plain
  table, so `getItemKey` stays the unique row id and nothing else in the renderer knows about trees.
- Expansion is a baseline (`defaultExpanded`, or what `expandAll` / `collapseAll` last chose) plus
  per-row overrides in a reactive `Map`, so a toggle wakes only what read that row and rows that load
  later follow the baseline. `use-table-tree.ts` owns it, the branch motion and the hover path.
- A branch opening or closing animates opacity and a few pixels of translate on the rows, never a
  height: a height change under the virtualizer re-measures every frame.
- One pinned control column (`internal: 'tree'`) replaces the selection column in a tree table. It
  carries the rail, the chevron and the checkbox, is as wide as the deepest loaded row needs, and
  always reserves the chevron's and the checkbox's width so nothing shifts.
- Rail colours, the radius and the hover colour are tokens on `.nut-dl-table`; geometry widths come
  from `utils/tree.ts` through inline custom properties, so CSS and the column width share one number.

## Known Cleanup Direction

The current table implementation has useful structure, but there are known cleanup targets:

- reduce reactive waste
- reduce derivation-on-derivation layering
- simplify table/query-state integration
- keep moving builder logic toward the long-term structure

When refactoring, optimize for:

- less indirection
- clearer ownership
- easier explanation
- preserved or improved inference

## Feature-Addition Checklist

When adding or refactoring a table feature:

1. identify the owning layer
2. decide whether it is variant-heavy enough for config/registry structure
3. keep the consumer schema/API straightforward
4. update or add tests for behavior and inference
5. update consumer table skills if the feature is user-facing
6. update internal skill references if the architecture or extension path changed
