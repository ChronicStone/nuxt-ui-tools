<script setup lang="tsx">
import UIcon from '@nuxt/ui/components/Icon.vue'

import { defineTableSchema, tableSource, useTable } from '#ui-tools/table'

import { CONTRACT_OWNERS, CONTRACT_STAGES, createContractServer } from '../data/contracts'
import type { Contract } from '../data/contracts'

const route = useRoute()
const toast = useToast()

/** `?rows=10000` fills the columns, `?refuse` makes every save fail, `?slow` waits 1.5 s. */
const stress = 'rows' in route.query
const server = createContractServer({
  counts: stress
    ? { draft: 3400, lost: 256, none: 17, review: 12, sent: 2215, signed: 4100 }
    : { draft: 34, lost: 9, none: 3, review: 6, sent: 21, signed: 58 },
  delay: 'slow' in route.query ? 1500 : 350,
  refuseSaves: 'refuse' in route.query,
})

const euros = new Intl.NumberFormat('fr-FR', {
  currency: 'EUR',
  maximumFractionDigits: 0,
  style: 'currency',
})
const compactEuros = new Intl.NumberFormat('fr-FR', {
  currency: 'EUR',
  maximumFractionDigits: 1,
  notation: 'compact',
  style: 'currency',
})
const day = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' })
const TODAY = '2026-12-26'
const owners = Object.entries(CONTRACT_OWNERS).map(([value, label]) => ({ label, value }))
const stages = Object.entries(CONTRACT_STAGES).map(([value, { label }]) => ({ label, value }))

function initials(name: string) {
  return name
    .split(/[\s-]+/u)
    .map((word) => word[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

const schema = defineTableSchema({
  board: {
    canMove: ({ row, to }) =>
      (to === 'sent' || to === 'signed') && row.amount === null ? 'Montant requis' : true,
    card: {
      details: ({ row }) => [row.reference, row.product],
      footer: ({ row }) => (
        <>
          <span class={row.amount === null ? '' : 'font-medium text-default tabular-nums'}>
            {row.amount === null ? 'Sans montant' : euros.format(row.amount)}
          </span>
          <span
            class={['flex items-center gap-1', isLate(row) ? 'text-error' : '']}
            title={isLate(row) ? 'Échéance dépassée' : 'Échéance'}
          >
            <UIcon name="i-lucide-calendar" class="size-3" />
            {day.format(new Date(row.dueAt))}
          </span>
          <span class="ml-auto text-[10.5px] font-semibold" title={CONTRACT_OWNERS[row.owner]}>
            {initials(CONTRACT_OWNERS[row.owner])}
          </span>
        </>
      ),
      leading: ({ row }) => initials(row.account),
      title: ({ row }) => row.account,
    },
    columns: [
      { ...CONTRACT_STAGES.draft, value: 'draft' },
      { ...CONTRACT_STAGES.review, limit: 5, value: 'review' },
      { ...CONTRACT_STAGES.sent, value: 'sent' },
      { ...CONTRACT_STAGES.signed, value: 'signed' },
      { ...CONTRACT_STAGES.lost, collapsed: true, value: 'lost' },
      { label: 'Sans étape', value: null },
    ],
    groupBy: 'stage',
    manualOrder: 'rank',
    onCreate: ({ value }) =>
      toast.add({
        title: `Nouveau contrat${value ? ` · ${CONTRACT_STAGES[value].label}` : ''}`,
      }),
    onMove: (move) => server.move(move),
    sortOptions: [
      { key: 'amount', label: 'Montant' },
      { key: 'dueAt', label: 'Échéance' },
    ],
    summary: ({ data }) => (data?.summary?.total ? compactEuros.format(data.summary.total) : null),
  },
  defaultLayout: 'board',
  filters: {
    search: {
      fields: ['account', 'reference', 'product'],
      placeholder: 'Rechercher un contrat…',
    },
    ui: (filter) => [
      filter.option('owner', {
        behavior: { commitMode: 'auto', defaultOperator: 'isAnyOf' },
        display: { location: 'tag' },
        editor: { searchable: false, selection: { mode: 'multiple' } },
        label: 'Responsable',
        source: { options: owners },
      }),
      filter.option('stage', {
        behavior: { commitMode: 'auto', defaultOperator: 'isAnyOf' },
        display: { location: 'tag-dynamic' },
        editor: { searchable: false, selection: { mode: 'multiple' } },
        label: 'Étape',
        source: { facet: 'exclude-self', none: { label: 'Sans étape' }, options: stages },
      }),
    ],
  },
  rowActions: () =>
    [
      { icon: 'i-lucide-square-pen', key: 'edit', label: 'Modifier' },
      { icon: 'i-lucide-copy', key: 'duplicate', label: 'Dupliquer' },
    ].map((action) => ({ ...action, action: () => {} })),
  rowKey: 'id',
  rowLabel: (row) => row.account,
  source: tableSource({
    facets: (context) => ({
      queryFn: () =>
        server.facets({
          facets: context.facets,
          filters: [context.filters],
          search: context.search,
        }),
      queryKey: ['contract-facets', context],
    }),
    mode: 'remote',
    query: (request) => ({
      queryFn: () => server.list(request),
      queryKey: ['contracts', request],
    }),
  }),
  table: {
    columns: (column) => [
      column.field('account', {
        label: 'Compte',
        render: ({ row }) => (
          <span class="min-w-0">
            <b class="block truncate font-medium">{row.account}</b>
            <small class="block text-[11.5px] text-dimmed">{row.reference}</small>
          </span>
        ),
        required: true,
        sortable: true,
        width: 320,
      }),
      column.field('stage', {
        label: 'Étape',
        render: ({ row }) => (row.stage ? CONTRACT_STAGES[row.stage].label : '—'),
        sortable: true,
        width: 140,
      }),
      column.field('product', { label: 'Produit', width: 200 }),
      column.field('owner', {
        label: 'Responsable',
        render: ({ row }) => CONTRACT_OWNERS[row.owner],
        width: 190,
      }),
      column.field('amount', {
        align: 'right',
        label: 'Montant',
        render: ({ row }) => (row.amount === null ? '—' : euros.format(row.amount)),
        sortable: true,
        width: 130,
      }),
      column.field('dueAt', {
        label: 'Échéance',
        render: ({ row }) => day.format(new Date(row.dueAt)),
        sortable: true,
        width: 120,
      }),
    ],
    defaultSorting: { dir: 'asc', key: 'dueAt' },
  },
  tableKey: 'contracts',
})

function isLate(row: Contract) {
  return row.dueAt.slice(0, 10) < TODAY && (row.stage === 'draft' || row.stage === 'review')
}

const table = useTable(schema)
</script>

<template>
  <AppDataList
    :table="table"
    title="Contrats"
    description="Du brouillon à la signature : glissez une carte pour changer son étape."
  >
    <template #actions>
      <UButton icon="i-lucide-plus" label="Créer un contrat" />
    </template>
  </AppDataList>
</template>
