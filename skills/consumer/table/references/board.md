# Board Layout

A board shows one column per value of a field and one card per record. Search, filters, row actions and selection work as in the table and the grid.

## Minimal Board

```ts
const schema = defineTableSchema({
  tableKey: 'contracts',
  rowKey: 'id',
  source, // the source the table already uses, unchanged
  defaultLayout: 'board',
  board: {
    groupBy: 'stage',
    columns: [
      { value: 'draft', label: 'Draft' },
      { value: 'sent', label: 'Sent', color: 'info' },
      { value: 'signed', label: 'Signed', color: 'success' },
      { value: null, label: 'No stage' },
    ],
    card: {
      title: ({ row }) => row.account,
      details: ({ row }) => [row.reference, row.product],
    },
    onMove: ({ rows, to }) =>
      api.contracts.setStage(
        rows.map((row) => row.id),
        to,
      ),
  },
})
```

Add `table` or `grid` to the same schema and the layout switch appears.

## Options

| Option           | What it does                                                                                                                               |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `groupBy`        | The row field that decides a card's column. Nested paths work (`'stage.id'`).                                                              |
| `columns`        | The columns, in order, or `({ context }) => [...]` when they are data. `value` is typed to the field. `value: null` holds the empty ones.  |
| `card`           | The library's card: `title`, `leading`, `status`, `details`, `footer`, `to`, `onSelect`. The same shape as `table.summary`, plus `footer`. |
| `renderItem`     | Draws the card yourself, instead of `card`. Receives what `grid.renderItem` receives.                                                      |
| `onMove`         | Saves a move. Its presence is what makes cards movable.                                                                                    |
| `canMove`        | `({ row, to, context })`: `true`, `false`, or the reason as text, shown on the column and in the menu.                                     |
| `manualOrder`    | The field that stores a card's place. Lets cards be arranged by hand; `onMove` then receives `after`.                                      |
| `onCreate`       | Adds a « + » to every column header. Receives the column's `value`.                                                                        |
| `summary`        | Text beside the count. `data` is the column's first server page, for totals that cover every card.                                         |
| `sortOptions`    | Fields the sort menu offers, as in the grid.                                                                                               |
| `defaultSorting` | The sort the board opens with. Defaults to `manualOrder` when it is set.                                                                   |
| `pageSize`       | Cards each column loads at a time (20). More load ahead of the scroll.                                                                     |
| `enabled`        | Where the board is offered: a boolean, `'false md:true'`, or a getter.                                                                     |

A column also takes `icon` (instead of the dot, in the same `color`), `limit` (shown as « 6 / 5 »; it warns, it never blocks) and `collapsed` (starts folded to a strip). The reader's own folds are remembered under `nuxt-ui-tools:table-board:{tableKey}`.

A row whose value matches no column is not shown, so declare `value: null` when the field can be empty.

### Columns Without Cards

A column without cards outlines the place of one and says « Nothing here yet ». `empty` gives it its own words, naming the records:

```ts
{ value: 'signed', label: 'Signed', color: 'success', empty: 'No signed contract' }
```

The library handles the other cases in the same place: « No results » when the search or another filter hides the column's cards, « Drop here » while a card that may move there is held over it, and a retry when its cards could not load. When no column has a card, the columns keep their names and the list's `empty` schema is said once below them.

## Moves Are Optimistic

Nothing to write for this: do not patch the query cache in `onMove`.

1. The card is in its new column, and both counts have changed, before `onMove` runs.
2. `onMove` resolves: the columns involved are asked again in the background, along with the facets.
3. `onMove` rejects: the card goes back to where it was, with an error and a « Retry » on it.
4. `onMove` returns `false` or `{ success: false }`: the card goes back without an error. Use it for a dialog the reader cancelled.

Two quick moves of the same card are saved in order. A refetch or a filter change while a move is being saved does not undo it. When the server still lists the card in its old column after a save (a search index that lags), the board asks once more two seconds later, then shows what the server says.

```ts
onMove: async ({ rows, to }) => {
  if (to === 'lost' && !(await askForReason())) return false
  await api.contracts.setStage(
    rows.map((row) => row.id),
    to,
  )
}
```

`rows` holds one card, or the whole selection it was dragged with. They are the rows as they were before the move.

## Manual Order

```ts
board: {
  manualOrder: 'rank',
  onMove: ({ rows, to, after }) =>
    api.contracts.move({ ids: rows.map((row) => row.id), stage: to, afterId: after?.id ?? null }),
}
```

The board is sorted by `rank` and the sort menu lists « Manual order » first. `after` is the card they landed under, `null` at the top. It is a card and not an index, because a column is usually partly loaded: the server owns the ranks. While the reader sorts by another field, `after` is always `null` and the sort places the card.

## What The Server Receives

With a remote source each open column runs the table's own `source.query(request)` with one more condition, and pages on its own:

```ts
{ type: 'condition', key: 'stage', operator: 'is', value: 'sent' } // `isEmpty` for `value: null`
```

- A backend that serves the table serves the board, as long as it filters `groupBy` with `is` (and `isEmpty`).
- A folded column loads nothing until it is opened. Its count comes from the facets, so give the `groupBy` filter `source: { facet: 'exclude-self' }` to have it. A count nobody knows stays blank rather than reading 0 (the facet has a `limit` that cut it short, or there is no `source.none` for the `null` column), and the list's total then shows as a floor (`120+`).
- The filter on `groupBy` is hidden on the board, since the columns already say it, but its value still picks which columns are read (it is not repeated in the requests). The columns it leaves out stay as folded strips: a list that opens on « To do, Doing » can still take a card to « Done ». Opening one adds its value to the filter, so the table and the board always agree. On a phone every column has its tab, and looking at one leaves the filter as it is.
- To keep that filter above the board, name the layout: `layouts: ['table', 'board']`. The columns it leaves out then go away on a read-only board. See `layouts` in [filters](./filters.md).
- To keep a default for the table only, leave the board out: `layouts: ['table']`. The board then ignores that filter, and every column opens with its first cards.
- `prefetchTable` loads the first page of every column that starts open.

## Ways To Move A Card

All of them come with `onMove`:

- dragging, alone or with the selection
- « Move to » in the card's menu, added before the schema's `rowActions`
- « Move to » in the selection bar, which shows on a movable board even without `actions`
- the keyboard: Space picks up, arrows choose the place, Space or Enter drops, Escape puts it back. Every step is announced.

On a phone the board shows one column at a time under a row of tabs, and the menu opens as a sheet.

## Table API

```ts
table.board.columns.value // [{ value, label, rows, count, collapsed, hasNextPage, isLoading, error, … }]
table.board.move({ rowIds: ['42'], to: 'signed' }) // like a drop, `canMove` included; false when refused
table.board.setCollapsed('lost', true)
table.board.loadMore('sent')
```

## Styling And Slots

`ui.board` on the root takes `size` and `ui`, with the slots `root`, `columns`, `column`, `header`, `dot`, `title`, `count`, `summary`, `body`, `rail`, `card`, `leading`, `cardTitle`, `details`, `footer`, `failure`, `empty`, `tabs` and `tab`.

Columns grow from 276px to 344px to fill the board, then it scrolls sideways, with a bar that stays in view for people who use a mouse. Its padding and gaps are classes of the `columns` slot, so an app that already pads the page can write `columns: 'px-0'`.

```vue
<UiDataListRoot :table="table" :ui="{ board: { ui: { card: 'shadow-sm', column: 'bg-muted' } } }" />
```

`<UiDataListBoard fill />` renders the board alone inside a `<UiDataListRoot>`. `fill` takes the height of its parent; without it, pass `height`, since columns scroll on their own. `<UiDataListContent>` and `<UiDataList>` forward `empty-board` for a board without any card.
