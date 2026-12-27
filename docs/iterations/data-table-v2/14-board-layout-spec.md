# Board Layout

Status: built, unreleased. Written against `main` at 1.51.0.

A third built-in mode for `DataList`, next to the table and the grid: one column per value of a
field, cards inside, moved by drag, by menu or from the keyboard. How to use it is in
[`board.md`](../../../skills/consumer/table/references/board.md); this page keeps the decisions and
the evidence.

## 1. The API, and what changed since the proposal

```ts
board: {
  groupBy: 'stage',
  columns: [
    { value: 'draft', label: 'Brouillon' },
    { value: 'sent', label: 'Envoyé', color: 'info' },
    { value: null, label: 'Sans étape' },
  ],
  card: { title: ({ row }) => row.account },
  onMove: ({ rows, to }) => api.setStage(rows, to),
}
```

The proposal had a builder (`board.field('stage', { … })`) and nested groups of options. It read as
a second schema to learn, so it became one flat object:

| Proposal                                | Built                                                               |
| --------------------------------------- | ------------------------------------------------------------------- |
| `board: (board) => board.field(key, …)` | `board: { groupBy: key, … }`, with `value` still typed to the field |
| `none: { label }`                       | a column like the others, with `value: null`                        |
| `move: { enabled, action }`             | `onMove`; leave it out and cards do not move                        |
| `columns[].accepts({ rows, from })`     | `canMove({ row, to })`, one function for the board                  |
| `order`                                 | `manualOrder`                                                       |
| `create: { label, action }`             | `onCreate({ value })`                                               |

## 2. A column is a filter

`groupBy` on the table only groups rows already loaded: with 10,000 contracts and a page of 50,
« Signé » could look empty while holding 2,000. So each open column runs the existing
`source.query(request)` with one more condition, and pages on its own. A folded column asks for
nothing. The table's own query rests while the board shows, except for a source that sends facets
along with its rows, which is then asked for a single row.

A filter on the same field narrows the columns. On a movable board the ones it leaves out stay as
folded columns: a support list that opens on its active tickets must still accept a drop on
« Résolue ». Opening one adds its value to the filter.

`constants/layouts.ts` lists the modes, and the layout, controls, prefetch and switch read it
instead of comparing with `'table'` and `'grid'` by hand. It is not open to apps: the slots of
`DataListContent` cover one-off rendering.

## 3. Optimistic moves without touching the cache

Writing moves into the query cache needs snapshots to restore, and a refetch landing mid-move would
undo the drop on screen. Moves live in a list instead, replayed over whatever the server last
returned.

```mermaid
stateDiagram-v2
  [*] --> saving: drop, card and counts change at once
  saving --> saved: onMove resolves
  saving --> [*]: false, card goes back
  saving --> failed: onMove rejects, card goes back with a retry
  failed --> saving: retry
  saved --> [*]: both columns refetched and agree
```

Rules, each with a test:

1. A card is taken out of every column that lists it before it is placed: columns answer one by
   one, so for a moment two can list it.
2. A saved move is dropped only when both columns were fetched after the save. Otherwise the card
   vanishes until the slower one answers.
3. If the old column still lists the card, one more refetch runs 2 s later; then the server wins.
4. Refetches wait until nothing is being saved or held. A rejection refetches too, since a timeout
   may have been saved.
5. Two moves of the same card are saved one after the other, and only the last one's failure shows.

## 4. Drag library

[Pragmatic drag and drop](https://atlassian.design/components/pragmatic-drag-and-drop) reports
positions and never touches the DOM, so it works with virtualized cards that Vue owns. SortableJS
(`vue-draggable-plus`, used by form arrays and the column panel) moves the nodes itself. The library
weighs 10.1 KB gzipped and loads only for a board whose cards can move. It has no keyboard support;
the board adds its own.

## 5. Evidence

Measured on the playground page `/contracts` and in the test suites:

- Real mouse drags in Chromium, Firefox and WebKit: another column, same column, refused, failed and
  retried, folded column, several cards, plus the keyboard. Part of `test/browser/table/board.test.ts`.
- 10,000 records in six columns: one request per open column. 287 cards loaded in one column left
  75 in the page.
- A clean Nuxt app with the packed package: dragging works in dev mode, and fails to load without
  the Vite entries that `src/module.ts` adds.

- Five lists of an application, against its real API: single and grouped moves saved, a refused step
  explained, a move that opens a dialog, a read-only role, and 600 records in one column. This is
  what added the folded filtered-out columns, the coloured column icon, the fluid column width and
  the `columns` spacing in `ui.board.ui`.

Not verified: a finger on a real phone, and a screen reader.

## 6. Not included

Several groupings to switch between, horizontal lanes, reordering or creating columns, columns
computed from dates, undo after a move, live updates.

**Existing defects found on the way**, each worth its own fix:

- `components/grid/grid-renderer.vue:213` calls `refreshData()` without calling the function it
  returns, so "retry" does nothing when `DataListGrid` is used directly.
- `components/layout/table-header.vue` has no importer.
- In the playground grid, the selection checkbox overlaps the card's menu button.
- `vue-draggable-plus` is an optional peer dependency, but the column panel imports it in every table:
  an app without it cannot render a `DataList`.
