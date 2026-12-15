# Table Pagination

The schema supports numbered offset pages, cursor-backed incremental loading, and complete unpaginated results. Omitted pagination keeps the existing offset behavior.

## Offset pagination

```ts
pagination: {
  mode: 'offset',
  defaultSize: { table: 20, grid: 12 },
  sizeOptions: { table: [20, 50, 100], grid: [12, 24, 48] },
  showPageSizePicker: true,
  showPagesList: true,
  showPagesCount: true,
}
```

The source receives `{ mode: 'offset', pageIndex, pageSize, count: 'exact' }`. Page and size remain URL-backed as `?p.page=3&p.size=50`, and `<UiDataListPagination />` renders the numbered footer.

The footer names every control in the locale: the first, previous, next, and last buttons ("Première page", "Page précédente", ...) and each page ("Page 2 sur 3"). Below `md` it collapses to a range, a compact previous/next pager with a "1 / 3" indicator, and, while summary rows are available, the view toggle between them. Replace the toggle with the footer's `view-toggle` slot.

## Capped and estimated counts

A full `COUNT(*)` gets slow on large tables, so the source may answer with a capped or estimated total instead. Request one with `count` (offset default `'exact'`, cursor default `'none'`):

```ts
pagination: { mode: 'offset', count: 'capped' } // 'none' | 'exact' | 'capped' | 'estimated'
```

The page info says which count came back. A server may lower `exact` to `capped` (drizzle-resource `maxCount`), and the table reads what it receives, not what it asked for:

```ts
{ count: 'exact', rowCount: 812 }
{ count: 'capped', rowCount: 10_000, exact: false } // at least 10,000; `exact: true` when under the cap
{ count: 'estimated', rowCount: 9_870 }              // planner estimate
{ count: 'none', rowCount: null }
```

Offset page info also carries `hasNextPage`. Sources that return only `{ rows, rowCount }`, or page info without `count`, keep reading as exact.

What changes when the total is not exact:

- the footer reads "1 – 25 of 10,000+" (or "~9,870"); past the cap the range comes from the loaded rows ("10,001 – 10,025 of 10,000+")
- Next follows `hasNextPage`, so page 401 opens past a 10,000 cap; the Last button is hidden, and the last known page reads "400+" (compact: "1 / 400+")
- `<UiDataListResultCount />`, the selection bar, the selection sheet and the filter panel's "show results" button format counts with `+` or `~`

The flags are on `table.pagination.state` (and `internals.pagination.countFlags`), on `TableActionContext.matchingCountFlags`, and on the result count and footer slots:

```ts
{ countMode: 'capped', isCapped: true, isEstimated: false, isExact: false }
```

```vue
<UiDataListResultCount v-slot="{ formattedCount, isCapped, countMode }">
  {{ formattedCount }} results
</UiDataListResultCount>
```

Format a count yourself with the auto-imported `useRowCountFormat()` (follows the module locale) or the plain `formatRowCount(value, flags, locale)` util:

```ts
const format = useRowCountFormat()
format(10_000, { isCapped: true }) // "10,000+"
format(9_870, { isEstimated: true }) // "~9,870" (fr: "env. 9 870")
```

## Cursor pagination

Cursor mode is for remote sources and accumulates pages with TanStack Query. The request and response are structurally compatible with Drizzle Resource 2.0 without adding it as a dependency.

```ts
const schema = defineTableSchema({
  tableKey: 'employees',
  rowKey: 'id',
  pagination: { mode: 'cursor', pageSize: 24, count: 'none' },
  source: tableSource({
    mode: 'remote',
    query: (request) => ({
      queryKey: ['employees', request],
      queryFn: async () => api.listEmployees(request),
    }),
  }),
})
```

Each request contains:

```ts
{
  mode: 'cursor',
  cursor: string | null,
  pageSize: 24,
  count: 'none' | 'exact' | 'capped' | 'estimated',
}
```

Return one page at a time:

```ts
{
  rows,
  pageInfo: {
    mode: 'cursor',
    pageSize: 24,
    nextCursor: 'opaque-cursor-or-null',
    count: 'none',
    rowCount: null,
  },
}
```

Use `<UiDataListInfiniteLoader />` inside `<UiDataListContent>` for automatic loading, or set `:auto="false"` for a load-more button. Cursor values and accumulated pages are never written to the URL. Changing search, filters, sorting, or page size resets accumulation to a null cursor.

`table.data.loadedRowCount` is always the rendered row count. `table.data.totalRowCount` is `null` with `count: 'none'`, the exact filtered total with `count: 'exact'`, and the cap or the estimate otherwise (check the count flags before showing it as a plain number).

## No pagination

```ts
pagination: false
```

The source receives `{ mode: 'none' }`. Client data is not sliced, no `p.*` URL keys are created, and neither the numbered footer nor infinite loader renders.
