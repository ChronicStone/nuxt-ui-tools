import { defineTableSchema, tableSource } from '#ui-tools/table'
import type {
  TableBoardMoveParams,
  TableLayout,
  TableRemoteSourceRequest,
  TableResolvedFilterNode,
} from '#ui-tools/table/types'
import { executeClientFacets, filterClientRows, sortClientRows } from '#ui-tools/table/utils'

export interface DealRow {
  id: string
  name: string
  stage: string | null
  amount: number
  rank: number
}

export function createDeals(perStage: Record<string, number>): DealRow[] {
  return Object.entries(perStage).flatMap(([stage, count]) =>
    Array.from({ length: count }, (_, index) => ({
      amount: (index + 1) * 10,
      id: `${stage}-${index + 1}`,
      name: `${stage} ${index + 1}`,
      rank: index,
      stage: stage === 'none' ? null : stage,
    })),
  )
}

export interface DealBackendOptions {
  rows: DealRow[]
  delay?: number
  /** Keeps answering with the rows as they were, like a search index that lags. */
  lagging?: boolean
  failingStage?: string
}

/** An in-memory server that only speaks the table's remote protocol. */
export function createDealBackend(options: DealBackendOptions) {
  const requests: TableRemoteSourceRequest[] = []
  const snapshot = options.rows.map((row) => ({ ...row }))
  const wait = () => new Promise((resolve) => setTimeout(resolve, options.delay ?? 0))
  const matching = (request: Pick<TableRemoteSourceRequest, 'filters' | 'search'>) =>
    filterClientRows({
      filters: { children: request.filters, combinator: 'and', type: 'group' },
      rows: state.lagging ? snapshot : options.rows,
      search: request.search,
    })

  const failingStage: string | undefined = options.failingStage
  const state = {
    failing: false,
    /** The one column whose requests fail. */
    failingStage,
    lagging: options.lagging ?? false,
    requests,
    async page(request: TableRemoteSourceRequest) {
      requests.push(request)
      await wait()
      const asked = request.filters[0]?.type === 'group' ? request.filters[0].children.at(-1) : null
      if (
        state.failing ||
        (asked?.type === 'condition' &&
          state.failingStage !== undefined &&
          asked.value === state.failingStage)
      ) {
        throw new Error('down')
      }
      const rows = sortClientRows({ rows: matching(request), sorting: request.sorting })
      const facets = request.facets
        ? executeClientFacets({
            facets: request.facets,
            request: {
              context: {},
              filters: { children: request.filters, combinator: 'and', type: 'group' },
              pagination: { mode: 'none' },
              search: request.search,
              sorting: [],
            },
            rows: options.rows,
          }).facets
        : undefined
      const { pagination } = request
      if (!pagination) return { facets, rowCount: rows.length, rows }
      if (pagination.mode === 'cursor') {
        const start = Number(pagination.cursor ?? 0)
        const next = start + pagination.pageSize
        return {
          facets,
          pageInfo: {
            count: 'exact' as const,
            mode: 'cursor' as const,
            nextCursor: next < rows.length ? String(next) : null,
            pageSize: pagination.pageSize,
            rowCount: rows.length,
          },
          rows: rows.slice(start, next).map((row) => ({ ...row })),
        }
      }
      const start = (pagination.pageIndex - 1) * pagination.pageSize
      return {
        facets,
        pageInfo: {
          count: 'exact' as const,
          hasNextPage: start + pagination.pageSize < rows.length,
          mode: 'offset' as const,
          pageIndex: pagination.pageIndex,
          pageSize: pagination.pageSize,
          rowCount: rows.length,
        },
        rows: rows.slice(start, start + pagination.pageSize).map((row) => ({ ...row })),
      }
    },
    /** What `onMove` saves: the new stage, and the rank when the board is in manual order. */
    save({
      after,
      rows,
      to,
    }: Pick<TableBoardMoveParams<DealRow, string>, 'rows' | 'to' | 'after'>) {
      const anchor = after ? options.rows.find((row) => row.id === after.id) : undefined
      for (const [index, moved] of rows.entries()) {
        const row = options.rows.find((candidate) => candidate.id === moved.id)
        if (!row) continue
        row.stage = to
        row.rank = (anchor?.rank ?? -1) + (index + 1) / (rows.length + 1)
      }
    },
  }
  return state
}

export interface DealsSchemaOptions {
  /** The layouts that show the filter on the stage. */
  stageLayouts?: TableLayout[]
  /** Adds a filter on the name, shown in these layouts. */
  nameLayouts?: TableLayout[]
  /** The stages the filter on the stage keeps until the reader changes it. */
  stageDefault?: string[]
  /** Turns the filter on the stage into another condition. */
  resolveStage?: () => TableResolvedFilterNode<string>
  backend: ReturnType<typeof createDealBackend>
  onMove?: (params: TableBoardMoveParams<DealRow, string>) => unknown
  canMove?: (params: { row: DealRow; to: string | null }) => boolean | string
  manualOrder?: boolean
  cursor?: boolean
  facets?: boolean | 'query'
  /** How many values the facet lists at most. */
  facetLimit?: number
  pageSize?: number
  collapsed?: string[]
  enabled?: boolean | string
  onCreate?: (params: { value: string | null }) => void
  /** Opens a card, which then is a button from edge to edge. */
  onSelect?: (params: { row: DealRow }) => void
  /** Rows held in the page instead of a server. */
  client?: () => DealRow[]
}

const STAGES = [
  { label: 'Prospect', value: 'lead' },
  { color: 'info', label: 'Devis', limit: 3, value: 'quote' },
  {
    color: 'success',
    empty: 'Aucune affaire gagnée',
    label: 'Gagné',
    value: 'won',
  },
  { label: 'Sans étape', value: null },
]

export function createDealsSchema(options: DealsSchemaOptions) {
  const { backend } = options
  const remote = tableSource({
    facets: options.facets
      ? options.facets === 'query'
        ? (context) => ({
            queryFn: async () => {
              const page = await backend.page({
                facets: context.facets,
                filters: [context.filters],
                search: context.search,
                sorting: [],
              })
              return { facets: page.facets ?? [] }
            },
            queryKey: ['deal-facets', context],
          })
        : true
      : undefined,
    mode: 'remote',
    query: (request) => ({
      queryFn: () => backend.page(request),
      queryKey: ['deals', request],
    }),
  })
  const client = tableSource({
    query: () => ({
      queryFn: async (): Promise<DealRow[]> =>
        (options.client?.() ?? []).map((row) => ({ ...row })),
      queryKey: ['client-deals'],
    }),
  })
  return defineTableSchema({
    board: {
      canMove: options.canMove,
      card: {
        details: ({ row }) => [`${row.amount} €`],
        onSelect: options.onSelect,
        title: ({ row }) => row.name,
      },
      columns: STAGES.map((stage) => ({
        ...stage,
        collapsed: options.collapsed?.includes(stage.value ?? 'none'),
      })),
      enabled: options.enabled,
      groupBy: 'stage',
      manualOrder: options.manualOrder ? 'rank' : undefined,
      onCreate: options.onCreate,
      onMove: options.onMove,
      pageSize: options.pageSize,
      sortOptions: [{ key: 'amount', label: 'Montant' }],
    },
    defaultLayout: 'board',
    filters: {
      search: { fields: ['name'] },
      ui: [
        {
          key: 'stage',
          kind: 'option',
          behavior: options.stageDefault
            ? { defaultOperator: 'isAnyOf' as const, defaultValue: options.stageDefault }
            : undefined,
          label: 'Étape',
          layouts: options.stageLayouts,
          resolve: options.resolveStage,
          source: {
            facet: options.facets ? { limit: options.facetLimit, mode: 'exclude-self' } : undefined,
            none: { label: 'Sans étape' },
            options: STAGES.flatMap((stage) =>
              stage.value ? [{ label: stage.label, value: stage.value }] : [],
            ),
          },
        },
        ...(options.nameLayouts
          ? [
              {
                key: 'name' as const,
                kind: 'text' as const,
                label: 'Nom',
                layouts: options.nameLayouts,
              },
            ]
          : []),
      ],
    },
    pagination: options.cursor ? { mode: 'cursor' } : undefined,
    rowKey: 'id',
    // SAFETY: both serve DealRow records; the schema only needs one of the two types.
    source: options.client ? (client as unknown as typeof remote) : remote,
    table: { columns: (column) => [column.field('name', { label: 'Nom' })] },
    tableKey: 'deals',
  })
}
