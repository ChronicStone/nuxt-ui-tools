import { h } from 'vue'

import { defineTableSchema, tableSource } from '#ui-tools/table'
import type {
  GenericObject,
  TableControlsSchema,
  TableEmptySchema,
  TableFilterFacetConfig,
  TableFilterRemoteOptions,
  TableRowSummarySchema,
  TableSummariesSchema,
} from '#ui-tools/table/types'

import { must } from '../../helpers/must'

export type AccountStatus = 'active' | 'pending' | 'inactive'

export interface AccountRow {
  id: string
  name: string
  legalEntity: string
  status: AccountStatus
  country: 'FR' | 'DE' | 'ES'
  contracts: number
  consumption: number
  edofSync: boolean
  updatedAt: string
}

export const STATUS_COLOR = { active: '#ff9600', inactive: '#c0392b', pending: '#b8b1a7' } as const
export const STATUS_LABEL = { active: 'Actif', inactive: 'Inactif', pending: 'En attente' } as const
const STATUSES: AccountStatus[] = ['active', 'pending', 'inactive']
const COUNTRIES = ['FR', 'DE', 'ES'] as const

export function createAccounts(count: number): AccountRow[] {
  return Array.from({ length: count }, (_, index) => ({
    consumption: (index + 1) * 10,
    contracts: (index % 7) + 1,
    country: must(COUNTRIES[index % 3]),
    edofSync: index % 2 === 0,
    id: `acc-${index + 1}`,
    legalEntity: `Entité ${index + 1}`,
    name: `Compte ${String(index + 1).padStart(3, '0')}`,
    status: must(STATUSES[index % 3]),
    updatedAt: new Date(Date.UTC(2026, 0, 1 + (index % 28))).toISOString(),
  }))
}

export interface AccountsSchemaOptions {
  rows?: AccountRow[]
  delay?: number
  /** Holds every query until the promise settles, so a test can inspect a load in progress. */
  gate?: Promise<unknown>
  onQuery?: (context: unknown) => void
  pagination?: false | Record<string, unknown>
  actions?: boolean
  /** Replaces the bulk action labels, in order. */
  actionLabels?: string[]
  /** Describes sync, disables archive with a reason, and colours delete as destructive. */
  actionDetails?: boolean
  /** Hides « Passer inactif » while every selected account is already inactive. */
  hideInactiveWhenInactive?: boolean
  rowActions?: boolean
  selection?: { mode?: boolean | 'auto'; scope?: 'page' | 'all' }
  selectionClear?: 'trigger' | 'success' | 'never'
  exportResult?: () => unknown
  grid?: boolean
  tableEnabled?: boolean | string
  summaries?: boolean
  summariesResolve?: TableSummariesSchema['resolve']
  panelFilters?: boolean
  /** Leaves status and EDOF sync without a location, so the table places them itself. */
  autoLocations?: boolean
  /** Dynamic filters declared EDOF first, with no order, to check the picker keeps that order. */
  declaredOrder?: boolean
  /** Adds the legal entity text filter as a dynamic tag. */
  textTag?: boolean
  statusDefault?: AccountStatus[]
  fail?: boolean | (() => boolean)
  controls?: TableControlsSchema
  embeddedFacets?: boolean
  /** Loads the country options page by page instead of listing them. */
  remoteCountry?: TableFilterRemoteOptions
  /** Counts the remote country options through the filter's own facet query. */
  remoteCountryFacet?: TableFilterFacetConfig
  /** Reads each account as a summary row: `true` for the defaults, an object to tune them. */
  summary?: boolean | AccountSummaryOptions
  /** Names each account for assistive technology by its name. */
  rowLabel?: boolean
  /** What the list shows while it has no accounts at all. */
  empty?: TableEmptySchema
}

export interface AccountSummaryOptions {
  enabled?: boolean | string
  /** Makes each row a link to its account. */
  to?: boolean
  onSelect?: (row: AccountRow) => void
}

/** The rows of this fixture are accounts; schema callbacks only know them as objects. */
export function asAccount(row: GenericObject) {
  // SAFETY: every source of this fixture serves AccountRow records.
  return row as AccountRow
}

function createAccountSummary(options: AccountSummaryOptions): TableRowSummarySchema {
  const { onSelect } = options
  return {
    details: ({ row }) => [asAccount(row).country, asAccount(row).legalEntity],
    enabled: options.enabled,
    leading: ({ row }) => asAccount(row).name.slice(-2),
    onSelect: onSelect ? ({ row }) => onSelect(asAccount(row)) : undefined,
    status: ({ row }) =>
      h(
        'span',
        { class: 'pill', 'data-status': asAccount(row).status },
        STATUS_LABEL[asAccount(row).status],
      ),
    title: ({ row }) => asAccount(row).name,
    to: options.to ? ({ row }) => `/accounts/${asAccount(row).id}` : undefined,
  }
}

export const bulkActionCalls: string[] = []
export const bulkActionSelections: string[][] = []

export function createAccountsSchema(options: AccountsSchemaOptions = {}) {
  const rows = options.rows ?? createAccounts(60)
  const shouldFail = () =>
    typeof options.fail === 'function' ? options.fail() : Boolean(options.fail)
  return defineTableSchema({
    controls: options.controls,
    defaultLayout: 'table',
    filters: {
      search: { fields: ['name', 'legalEntity'], placeholder: 'Rechercher un compte…' },
      ui: (filter) => {
        const filters = [
          filter.option('status', {
            behavior: {
              defaultOperator: 'isAnyOf',
              ...(options.statusDefault ? { defaultValue: options.statusDefault } : {}),
              commitMode: 'auto',
            },
            display: options.autoLocations ? { order: 1 } : { location: 'tag', order: 1 },
            editor: { searchable: false, selection: { mode: 'multiple' } },
            label: 'Statut',
            source: {
              options: STATUSES.map((value) => ({
                color: STATUS_COLOR[value],
                label: STATUS_LABEL[value],
                value,
              })),
            },
          }),
          filter.option('country', {
            behavior: {
              commitMode: 'auto',
              defaultOperator: 'isAnyOf',
              operators: ['isAnyOf', 'is', 'isNot'],
            },
            display: options.panelFilters
              ? { group: 'Identité', location: 'panel', order: 2 }
              : options.declaredOrder
                ? { location: 'tag-dynamic' }
                : { location: 'tag-dynamic', order: 2 },
            editor: { selection: { mode: 'multiple' } },
            label: 'Pays',
            source: options.remoteCountry
              ? {
                  remote: options.remoteCountry,
                  ...(options.remoteCountryFacet ? { facet: options.remoteCountryFacet } : {}),
                }
              : {
                  facet: 'exclude-self',
                  ...(options.embeddedFacets
                    ? {}
                    : { options: COUNTRIES.map((value) => ({ label: value, value })) }),
                },
          }),
          filter.boolean('edofSync', {
            display: options.declaredOrder
              ? { location: 'tag-dynamic' }
              : options.autoLocations
                ? { order: 3 }
                : { location: 'tag-dynamic', order: 3 },
            label: 'Synchronisation EDOF',
          }),
          ...(options.textTag
            ? [
                filter.text('legalEntity', {
                  behavior: { operators: ['contains', 'is'] },
                  display: { location: 'tag-dynamic', order: 4 },
                  label: 'Entité légale',
                }),
              ]
            : []),
          ...(options.panelFilters
            ? [
                filter.text('legalEntity', {
                  behavior: { operators: ['contains', 'is', 'isNot'] },
                  display: { group: 'Identité', location: 'panel', order: 4 },
                  editor: { placeholder: 'Entité…' },
                  label: 'Entité légale',
                }),
                filter.number('contracts', {
                  behavior: { operators: ['is', 'gte', 'lte', 'between'] },
                  display: { group: 'Volumes', location: 'panel', order: 5 },
                  label: 'Contrats',
                }),
              ]
            : []),
        ]
        // Swap Pays and EDOF so the declared order differs from the key order.
        return options.declaredOrder
          ? [filters[0]!, filters[2]!, filters[1]!, ...filters.slice(3)]
          : filters
      },
    },
    grid:
      options.grid === false
        ? undefined
        : {
            defaultSorting: { dir: 'asc', key: 'name' },
            gridSize: '1 md:2 xl:3',
            mode: 'contained',
            renderItem: ({ row }) =>
              h(
                'article',
                { class: 'card', 'data-row': (row as AccountRow).id },
                (row as AccountRow).name,
              ),
            sortOptions: [
              { key: 'name', label: 'Nom' },
              { key: 'status', label: 'Statut' },
            ],
          },
    pagination:
      options.pagination === false
        ? false
        : {
            defaultSize: { grid: 12, table: 20 },
            sizeOptions: { grid: [12, 24], table: [10, 20, 50] },
            ...options.pagination,
          },
    rowKey: 'id',
    rowLabel: options.rowLabel ? (row) => asAccount(row).name : undefined,
    empty: options.empty,
    selection: {
      mode: options.selection?.mode ?? 'auto',
      scope: options.selection?.scope ?? 'all',
    },
    source: options.embeddedFacets
      ? tableSource({
          facets: true,
          mode: 'remote',
          query: (context) => ({
            queryFn: async () => {
              options.onQuery?.(context)
              if (options.gate) {
                await options.gate
              }
              if (options.delay) {
                await new Promise((resolve) => setTimeout(resolve, options.delay))
              }
              if (shouldFail()) {
                throw new Error('boom')
              }

              const search = context.search.value.trim().toLocaleLowerCase()
              const resolvedRows = search
                ? rows.filter(
                    (row) =>
                      row.name.toLocaleLowerCase().includes(search) ||
                      row.legalEntity.toLocaleLowerCase().includes(search),
                  )
                : rows

              return {
                ...(context.facets
                  ? {
                      facets: [
                        {
                          key: 'country',
                          options: [
                            { count: 20, value: 'FR' },
                            { count: 20, value: 'DE' },
                            { count: 20, value: 'ES' },
                          ],
                        },
                      ],
                    }
                  : {}),
                pageInfo: {
                  count: 'exact' as const,
                  hasNextPage: false,
                  mode: 'offset' as const,
                  pageIndex: 1,
                  pageSize: resolvedRows.length,
                  rowCount: resolvedRows.length,
                },
                rows: resolvedRows,
              }
            },
            queryKey: ['accounts', 'remote', JSON.stringify(context)],
          }),
        })
      : tableSource({
          mode: 'client',
          query: (context) => ({
            queryFn: async () => {
              options.onQuery?.(context)
              if (options.gate) {
                await options.gate
              }
              if (options.delay) {
                await new Promise((resolve) => setTimeout(resolve, options.delay))
              }
              if (shouldFail()) {
                throw new Error('boom')
              }
              return rows
            },
            queryKey: ['accounts', rows.length, shouldFail() ? 'fail' : 'ok'],
          }),
        }),
    table: {
      defaultSorting: { dir: 'asc', key: 'name' },
      enabled: options.tableEnabled ?? true,
      summary: options.summary
        ? createAccountSummary(options.summary === true ? {} : options.summary)
        : undefined,
      ...(options.summaries === false
        ? {}
        : {
            summaries: {
              scope: 'filtered',
              ...(options.summariesResolve ? { resolve: options.summariesResolve } : {}),
            },
          }),
      columns: (column) => [
        column.field('name', {
          label: 'Nom',
          minWidth: 200,
          pinned: 'left',
          render: ({ row }) => h('b', { class: 'name' }, (row as AccountRow).name),
          required: true,
          skeleton: 'avatar',
          sortable: true,
          width: 228,
        }),
        column.field('status', {
          label: 'Statut',
          render: ({ row }) => STATUS_LABEL[(row as AccountRow).status],
          skeleton: 'dot',
          sortable: true,
          width: 110,
        }),
        column.field('country', { label: 'Pays', lines: 2, sortable: true }),
        column.field('legalEntity', { ellipsis: true, label: 'Entité légale', visible: false }),
        column.field('edofSync', {
          label: 'EDOF',
          render: ({ row }) => ((row as AccountRow).edofSync ? '✓' : '—'),
          skeleton: 'check',
        }),
        column.field('contracts', {
          align: 'right',
          label: 'Contrats',
          render: ({ row }) => String((row as AccountRow).contracts),
          sortable: true,
          summary: 'sum',
        }),
        column.field('consumption', {
          align: 'right',
          label: 'Conso.',
          render: ({ row }) => String((row as AccountRow).consumption),
          sortable: true,
          summary: {
            format: (value) => `${String(value)} t`,
            resolve: async ({ rows: scoped }) => {
              await new Promise((resolve) => setTimeout(resolve, 5))
              return (scoped as AccountRow[]).reduce((total, row) => total + row.consumption, 0)
            },
          },
        }),
      ],
    },
    tableKey: 'accounts',
    ...(options.actions === false
      ? {}
      : {
          actions: [
            {
              action: (context) => {
                bulkActionCalls.push('export')
                bulkActionSelections.push(
                  context.selectedRows.map((row) => String((row as AccountRow).id)),
                )
                return options.exportResult?.()
              },
              icon: 'i-lucide-download',
              key: 'export',
              label: options.actionLabels?.[0] ?? 'Exporter',
              selectionClear: options.selectionClear,
            },
            {
              action: () => bulkActionCalls.push('sync'),
              icon: 'i-lucide-refresh-cw',
              key: 'sync',
              label: options.actionLabels?.[1] ?? 'Synchroniser',
              ...(options.actionDetails ? { description: 'Met à jour EDOF et VTest' } : {}),
            },
            {
              action: () => bulkActionCalls.push('archive'),
              icon: 'i-lucide-archive',
              key: 'archive',
              label: options.actionLabels?.[2] ?? 'Archiver',
              ...(options.actionDetails
                ? { disabled: true, disabledReason: () => 'Ces comptes sont déjà archivés' }
                : {}),
            },
            {
              action: () => bulkActionCalls.push('inactive'),
              icon: 'i-lucide-clock',
              key: 'inactive',
              label: options.actionLabels?.[3] ?? 'Passer inactif',
              ...(options.hideInactiveWhenInactive
                ? {
                    hidden: (context: { selectedRows: unknown[] }) =>
                      context.selectedRows.length > 0 &&
                      context.selectedRows.every(
                        (row) => (row as AccountRow).status === 'inactive',
                      ),
                  }
                : {}),
            },
            {
              action: () => bulkActionCalls.push('delete'),
              icon: 'i-lucide-trash-2',
              key: 'delete',
              label: options.actionLabels?.[4] ?? 'Supprimer',
              ...(options.actionDetails ? { color: 'error' as const } : {}),
            },
          ],
        }),
    ...(options.rowActions === false
      ? {}
      : {
          rowActions: ({ row }) => [
            { action: () => {}, icon: 'i-lucide-arrow-right', key: 'view', label: 'Voir la fiche' },
            ...((row as AccountRow).status === 'pending'
              ? [{ action: () => {}, icon: 'i-lucide-check', key: 'activate', label: 'Activer' }]
              : []),
          ],
        }),
  })
}

export interface AuditRow {
  id: string
  action: string
  actor: string
  at: string
}

function asAudit(row: GenericObject) {
  // SAFETY: the audit source serves AuditRow records.
  return row as AuditRow
}

export function createAuditSchema(
  options: {
    total?: number
    pageSize?: number
    delay?: number
    onPage?: (cursor: string | null) => void
    /** Reads each event as a summary row. */
    summary?: boolean
    /** Sizing per column, to drive how spare width is shared. */
    sizes?: Partial<Record<'action' | 'actor' | 'at', { width?: number; maxWidth?: number }>>
  } = {},
) {
  const total = options.total ?? 45
  const pageSize = options.pageSize ?? 20
  const rows: AuditRow[] = Array.from({ length: total }, (_, index) => ({
    action: index % 2 ? 'update' : 'create',
    actor: `user-${(index % 5) + 1}`,
    at: new Date(Date.UTC(2026, 1, 1, index)).toISOString(),
    id: `evt-${index + 1}`,
  }))
  return defineTableSchema({
    filters: { search: { fields: ['action', 'actor'] } },
    grid: {
      gridSize: 1,
      mode: 'contained',
      renderItem: ({ row }) =>
        h('article', { class: 'card', 'data-row': (row as AuditRow).id }, (row as AuditRow).action),
    },
    pagination: { count: 'exact', mode: 'cursor', pageSize },
    rowKey: 'id',
    source: tableSource({
      mode: 'remote',
      query: (context) => ({
        queryFn: async () => {
          const cursor = context.pagination?.mode === 'cursor' ? context.pagination.cursor : null
          options.onPage?.(cursor)
          if (options.delay) {
            await new Promise((resolve) => setTimeout(resolve, options.delay))
          }
          const start = cursor ? Number(cursor) : 0
          const page = rows.slice(start, start + pageSize)
          const next = start + pageSize < rows.length ? String(start + pageSize) : null
          return {
            pageInfo: {
              count: 'exact' as const,
              mode: 'cursor' as const,
              nextCursor: next,
              pageSize,
              rowCount: rows.length,
            },
            rows: page,
          }
        },
        queryKey: [
          'audit',
          context.pagination?.mode === 'cursor' ? context.pagination.cursor : null,
          context.search.value,
        ],
      }),
    }),
    table: {
      columns: (column) => [
        column.field('action', { label: 'Action', width: 160, ...options.sizes?.action }),
        column.field('actor', { label: 'Acteur', ...options.sizes?.actor }),
        column.field('at', { label: 'Date', ...options.sizes?.at }),
      ],
      summary: options.summary
        ? {
            details: ({ row }) => [asAudit(row).actor],
            title: ({ row }) => asAudit(row).action,
          }
        : undefined,
    },
    tableKey: 'audit',
  })
}

export function createWideSchema(options: { columns?: number; rows?: number } = {}) {
  const columnCount = options.columns ?? 20
  const keys = Array.from({ length: columnCount }, (_, index) => `m${index + 1}`)
  const rows: Record<string, string | number>[] = Array.from(
    { length: options.rows ?? 40 },
    (_, index) => ({
      id: `row-${index + 1}`,
      name: `Ligne ${index + 1}`,
      ...Object.fromEntries(keys.map((key, column) => [key, (index + 1) * (column + 1)])),
    }),
  )
  return defineTableSchema({
    rowKey: 'id',
    source: tableSource({
      mode: 'client',
      query: () => ({
        queryFn: async () => rows,
        queryKey: ['wide', columnCount, rows.length],
      }),
    }),
    table: {
      columns: (column) => [
        column.field('name', { label: 'Nom', pinned: 'left', width: 180 }),
        ...keys.map((key, index) =>
          column.field(key, {
            align: 'right',
            label: `Mesure ${index + 1}`,
            summary: 'sum',
            width: 120,
          }),
        ),
      ],
      summaries: { scope: 'filtered' },
    },
    tableKey: 'wide',
  })
}
