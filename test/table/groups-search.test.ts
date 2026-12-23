import { describe, expect, it } from 'vitest'
import { computed, effectScope, nextTick, ref } from 'vue'

import { defineTableSchema, exactTableCountState, tableSource } from '#ui-tools/table'
import { useTableGroups } from '#ui-tools/table/composables/use-table-groups'
import type { useTableLayout } from '#ui-tools/table/composables/use-table-layout'
import type { TableSchemaView } from '#ui-tools/table/types'

interface Mail {
  id: string
  name: string
  topic: string
}

const mails: Mail[] = [
  { id: 'a', name: 'Invoice', topic: 'billing' },
  { id: 'b', name: 'Reminder', topic: 'billing' },
  { id: 'c', name: 'Refund', topic: 'shop' },
  { id: 'd', name: 'Reply', topic: 'support' },
]

function mount() {
  const rows = ref<Mail[]>(mails)
  const search = ref('')
  const schema = defineTableSchema({
    persistence: { preferences: false },
    rowKey: 'id',
    source: tableSource({
      mode: 'client',
      query: () => ({ queryFn: () => mails, queryKey: ['groups-search-test'] }),
    }),
    table: {
      columns: (column) => [column.field('name')],
      groupBy: { collapsed: true, key: 'topic' },
    },
    tableKey: 'groups-search-test',
  })
  // SAFETY: the composable reads only the active layout.
  const layout = { activeLayout: computed(() => 'table') } as unknown as ReturnType<
    typeof useTableLayout
  >
  const scope = effectScope()
  const api = scope.run(() =>
    useTableGroups({
      layout,
      queryContent: {
        data: computed(() => ({ ...exactTableCountState(rows.value.length), rows: rows.value })),
      },
      // SAFETY: a defined schema is the runtime schema view the composable reads.
      schema: computed(() => schema as unknown as TableSchemaView),
      searching: computed(() => search.value.trim() !== ''),
    }),
  )
  if (!api) throw new Error('the groups composable did not mount')
  const group = (topic: string) => {
    const found = api.groups.value.find((entry) => entry.value === topic)
    if (!found) throw new Error(`no group ${topic}`)
    return found
  }
  const open = () =>
    api.groups.value.filter((entry) => !api.isCollapsed(entry)).map((entry) => entry.value)
  return { api, group, open, rows, search }
}

describe('row groups while searching', () => {
  it('opens every group holding a match, folded ones included', async () => {
    const { open, rows, search } = mount()
    expect(open()).toEqual([])
    search.value = 're'
    rows.value = mails.filter((mail) => mail.name.toLowerCase().includes('re'))
    await nextTick()
    expect(open()).toEqual(['billing', 'shop', 'support'])
  })

  it('brings back the reader’s own folds when the search is cleared', async () => {
    const { api, group, open, rows, search } = mount()
    api.toggle(group('support'))
    expect(open()).toEqual(['support'])

    search.value = 'refund'
    rows.value = mails.filter((mail) => mail.name === 'Refund')
    await nextTick()
    expect(open()).toEqual(['shop'])
    api.toggle(group('shop'))
    expect(open()).toEqual([])

    search.value = ''
    rows.value = mails
    await nextTick()
    expect(open()).toEqual(['support'])

    search.value = 'refund'
    rows.value = mails.filter((mail) => mail.name === 'Refund')
    await nextTick()
    expect(open()).toEqual(['shop'])
  })
})
