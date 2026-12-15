import { defineTableSchema, tableSource } from '#ui-tools/table'
import type {
  TableActionContext,
  TableCountMode,
  TableRemoteSourceRequest,
} from '#ui-tools/table/types'

export interface CappedRow {
  id: string
  name: string
  country: 'FR' | 'DE'
}

export const PAGE_SIZE = 25

export interface CappedSchemaOptions {
  /** How the server counts, whatever the table asked: `drizzle-resource` may lower `exact`. */
  answer?: TableCountMode
  /** What the table asks for (`pagination.count`); left out, the table asks for `exact`. */
  requested?: TableCountMode
  /** Rows that really match. */
  total?: number
  cap?: number
  estimate?: number
  /** Reports `hasNextPage: false` on every page, as some hand-written backends do. */
  noNextPage?: boolean
  /** How the server answers the country facet. */
  facet?: 'ok' | 'skipped'
  /** The country filter lists its own options; without them it lists the facet's values. */
  countryOptions?: boolean
  /** Fails the request for these pages, as a flaky server would. */
  failPages?: number[]
  /** A filtered-scope summary row under the table. */
  summaries?: boolean
  /** Also sends the total at the root, as `{ rows, rowCount }` backends do, next to the page info. */
  rootRowCount?: boolean
  onQuery?: (request: TableRemoteSourceRequest) => void
  /** Called by the `export` bulk action with what it receives. */
  onAction?: (context: TableActionContext) => void
}

/** A remote offset table whose server counts like `drizzle-resource@3`. */
export function createCappedSchema(options: CappedSchemaOptions = {}) {
  const total = options.total ?? 10_010
  const cap = options.cap ?? 10_000
  const rows: CappedRow[] = Array.from({ length: total }, (_, index) => ({
    country: index % 2 ? 'DE' : 'FR',
    id: `row-${index + 1}`,
    name: `Row ${index + 1}`,
  }))

  function pageCount() {
    const answer = options.answer ?? 'capped'
    if (answer === 'none') return { count: 'none' as const, rowCount: null }
    if (answer === 'estimated') {
      return { count: 'estimated' as const, rowCount: options.estimate ?? 8_500_000 }
    }
    if (answer === 'exact') return { count: 'exact' as const, rowCount: total }
    return { count: 'capped' as const, exact: total <= cap, rowCount: Math.min(total, cap) }
  }

  return defineTableSchema({
    actions: [
      {
        action: (context) => options.onAction?.(context),
        icon: 'i-lucide-download',
        key: 'export',
        label: 'Exporter',
      },
    ],
    filters: {
      ui: (filter) => [
        filter.option('country', {
          behavior: { commitMode: 'auto', defaultOperator: 'isAnyOf' },
          display: { location: 'tag', order: 1 },
          editor: { searchable: true, selection: { mode: 'multiple' } },
          label: 'Pays',
          source: {
            facet: 'exclude-self',
            ...(options.countryOptions
              ? {
                  options: [
                    { label: 'France', value: 'FR' },
                    { label: 'Allemagne', value: 'DE' },
                  ],
                }
              : {}),
          },
        }),
      ],
    },
    pagination: {
      ...(options.requested ? { count: options.requested } : {}),
      defaultSize: PAGE_SIZE,
      sizeOptions: [PAGE_SIZE],
    },
    rowKey: 'id',
    selection: { mode: 'auto', scope: 'all' },
    source: tableSource({
      facets: true,
      mode: 'remote',
      query: (request) => ({
        queryFn: async () => {
          options.onQuery?.(request)
          const pageIndex = request.pagination?.mode === 'offset' ? request.pagination.pageIndex : 1
          if (options.failPages?.includes(pageIndex)) throw new Error(`page ${pageIndex} failed`)
          const start = (pageIndex - 1) * PAGE_SIZE
          const country =
            options.facet === 'skipped'
              ? {
                  key: 'country',
                  options: [],
                  reason: 'above-cap' as const,
                  status: 'skipped' as const,
                }
              : {
                  key: 'country',
                  options: [
                    { count: Math.ceil(total / 2), value: 'FR' },
                    { count: Math.floor(total / 2), value: 'DE' },
                  ],
                  status: 'ok' as const,
                }
          return {
            ...(request.facets ? { facets: [country] } : {}),
            pageInfo: {
              hasNextPage: options.noNextPage ? false : start + PAGE_SIZE < total,
              mode: 'offset' as const,
              pageIndex,
              pageSize: PAGE_SIZE,
              ...pageCount(),
            },
            rows: rows.slice(start, start + PAGE_SIZE),
            ...(options.rootRowCount ? { rowCount: total } : {}),
          }
        },
        queryKey: ['capped', JSON.stringify(options), JSON.stringify(request)],
      }),
    }),
    table: {
      ...(options.summaries ? { summaries: { scope: 'filtered' as const } } : {}),
      columns: (column) => [
        column.field('name', { label: 'Nom' }),
        ...(options.summaries
          ? [column.field('country', { label: 'Pays', summary: 'count' })]
          : []),
      ],
    },
    tableKey: 'capped-rows',
  })
}
