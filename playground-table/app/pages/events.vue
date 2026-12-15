<script setup lang="tsx">
import USelect from '@nuxt/ui/components/Select.vue'

import { defineTableSchema, tableSource, useTable } from '#ui-tools/table'
import type { TableCountMode, TableFacetResult } from '#ui-tools/table/types'
import { filterClientRows, sortClientRows } from '#ui-tools/table/utils'

import { AUDIT_ACTIONS, makeAuditEvents } from '../data/audit'

/**
 * A large table whose server counts like `drizzle-resource@3`: it lowers `exact` to a count capped
 * at 10,000 rows, may answer with an estimate or no count, and skips facets past the cap.
 */
const events = makeAuditEvents(12_500, 7)
const COUNT_CAP = 10_000
const ACTORS = [...new Set(events.map((event) => event.actor))]
  .toSorted((a, b) => a.localeCompare(b, 'fr'))
  .map((actor) => ({ label: actor, value: actor }))

const answers = [
  { label: 'Plafonné (10 000)', value: 'capped' },
  { label: 'Estimé', value: 'estimated' },
  { label: 'Aucun', value: 'none' },
  { label: 'Exact', value: 'exact' },
] satisfies { label: string; value: TableCountMode }[]

function readAnswer(value: unknown): TableCountMode {
  return answers.find((item) => item.value === value)?.value ?? 'capped'
}

const route = useRoute()
const answer = ref<TableCountMode>(readAnswer(route.query.count))

const OUTCOME = { failed: 'Échec', skipped: 'Ignoré', succeeded: 'Succès' } as const
const dateFmt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })

const schema = defineTableSchema({
  defaultLayout: 'table',
  filters: {
    search: { fields: ['actor', 'target'], placeholder: 'Rechercher un acteur, une cible…' },
    ui: (filter) => [
      filter.option('outcome', {
        behavior: { commitMode: 'auto', defaultOperator: 'isAnyOf' },
        display: { location: 'tag' },
        editor: { searchable: false, selection: { mode: 'multiple' } },
        label: 'Résultat',
        source: {
          facet: 'include-self',
          options: Object.entries(OUTCOME).map(([value, label]) => ({ label, value })),
        },
      }),
      filter.option('actor', {
        behavior: { commitMode: 'auto', defaultOperator: 'isAnyOf' },
        display: { location: 'tag' },
        editor: { selection: { mode: 'multiple' } },
        label: 'Acteur',
        // Its own value list (an app would load its users): past the cap only the counts go.
        source: { facet: 'include-self', options: ACTORS },
      }),
    ],
  },
  pagination: { defaultSize: 25, sizeOptions: [25, 50, 100] },
  rowKey: 'id',
  selection: { mode: 'auto', scope: 'all' },
  actions: [{ icon: 'i-lucide-download', key: 'export', label: 'Exporter' }],
  source: tableSource({
    facets: true,
    mode: 'remote',
    query: (request) => ({
      queryFn: async () => {
        await new Promise((resolve) => setTimeout(resolve, 250))
        const filtered = filterClientRows({
          filters: { children: request.filters, combinator: 'and', type: 'group' },
          rows: events,
          search: request.search,
        })
        const sorted = sortClientRows({ rows: filtered, sorting: request.sorting })
        const page = request.pagination?.mode === 'offset' ? request.pagination : null
        const pageIndex = page?.pageIndex ?? 1
        const pageSize = page?.pageSize ?? 25
        const start = (pageIndex - 1) * pageSize
        const aboveCap = sorted.length > COUNT_CAP
        const count =
          answer.value === 'none'
            ? { count: 'none' as const, rowCount: null }
            : answer.value === 'estimated'
              ? { count: 'estimated' as const, rowCount: Math.round(sorted.length / 100) * 100 }
              : answer.value === 'exact'
                ? { count: 'exact' as const, rowCount: sorted.length }
                : {
                    count: 'capped' as const,
                    exact: !aboveCap,
                    rowCount: Math.min(sorted.length, COUNT_CAP),
                  }
        const skipFacets = answer.value !== 'exact' && aboveCap
        const facets: TableFacetResult<string>[] = (request.facets ?? []).map((facet) =>
          skipFacets
            ? { key: facet.key, options: [], reason: 'above-cap', status: 'skipped' }
            : { key: facet.key, options: countValues(sorted, facet.key), status: 'ok' },
        )
        return {
          // Facets come back only with the requests that ask for them.
          ...(request.facets ? { facets } : {}),
          pageInfo: {
            hasNextPage: start + pageSize < sorted.length,
            mode: 'offset' as const,
            pageIndex,
            pageSize,
            ...count,
          },
          rows: sorted.slice(start, start + pageSize),
        }
      },
      queryKey: ['events', answer.value, request],
    }),
  }),
  table: {
    columns: (column) => [
      column.field('at', {
        label: 'Date',
        render: ({ row }) => dateFmt.format(new Date(row.at)),
        sortable: true,
        width: 120,
      }),
      column.field('action', {
        label: 'Action',
        render: ({ row }) => AUDIT_ACTIONS[row.action],
        width: 240,
      }),
      column.field('actor', { label: 'Acteur', sortable: true, width: 200 }),
      column.field('target', { label: 'Cible', width: 220 }),
      column.field('outcome', {
        label: 'Résultat',
        render: ({ row }) => OUTCOME[row.outcome],
        width: 120,
      }),
    ],
    defaultSorting: { dir: 'desc', key: 'at' },
  },
  tableKey: 'events',
})

function countValues(rows: typeof events, key: string) {
  const counts = new Map<string, number>()
  for (const row of rows) {
    const value = key === 'actor' ? row.actor : row.outcome
    counts.set(value, (counts.get(value) ?? 0) + 1)
  }
  return [...counts].map(([value, count]) => ({ count, value }))
}

const table = useTable(schema)
</script>

<template>
  <AppDataList
    :table="table"
    title="Événements"
    description="12 500 événements. Le serveur compte au plus 10 000 lignes, comme drizzle-resource."
  >
    <template #actions>
      <span class="text-[12.5px] text-muted">Comptage du serveur</span>
      <USelect
        v-model="answer"
        :items="answers"
        color="neutral"
        variant="outline"
        size="sm"
        class="w-44"
        data-count-answer
      />
      <NutDataListResultCount class="tabular-nums" />
    </template>
  </AppDataList>
</template>
