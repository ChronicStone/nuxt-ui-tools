import { afterEach, describe, expect, it } from 'vitest'
import { h } from 'vue'

import { defineTableSchema, tableSource } from '#ui-tools/table'
import DataListFilterTags from '#ui-tools/table/components/data-list/data-list-filter-tags.vue'
import type { TableFilterRemoteOptions } from '#ui-tools/table/types'

import { must } from '../../helpers/must'
import { mountLoaded, rows, texts } from '../harness'
import type { Harness } from '../harness'

interface Center {
  id: string
  action: string | null
}

const CENTERS: Center[] = [
  { action: 'call', id: 'c1' },
  { action: null, id: 'c2' },
  { action: 'mail', id: 'c3' },
  { action: 'visit', id: 'c4' },
]
const ACTIONS = [
  { label: 'Appel client', value: 'call' },
  { label: 'E-mail client', value: 'mail' },
  { label: 'Visite', value: 'visit' },
]

interface SchemaOptions {
  max?: number
  remote?: TableFilterRemoteOptions
  selectAll?: boolean
}

function createSchema(options: SchemaOptions) {
  return defineTableSchema({
    filters: {
      ui: (filter) => [
        filter.option('action', {
          behavior: { commitMode: 'auto', defaultOperator: 'isAnyOf' },
          display: { location: 'tag' },
          editor: {
            searchable: true,
            selection: { max: options.max, mode: 'multiple', selectAll: options.selectAll },
          },
          label: 'Action',
          source: options.remote
            ? { remote: options.remote }
            : { none: { label: 'Sans action' }, options: ACTIONS },
        }),
      ],
    },
    pagination: false,
    rowKey: 'id',
    source: tableSource({
      mode: 'client',
      query: () => ({ queryFn: () => CENTERS, queryKey: ['filter-select-all'] }),
    }),
    table: { columns: (column) => [column.field('id', { label: 'Id' })] },
    tableKey: 'filter-select-all',
  })
}

let harness: Harness | undefined
afterEach(() => harness?.unmount())

async function openEditor(options: SchemaOptions) {
  const current = await mountLoaded({
    render: () => h(DataListFilterTags, { showClear: true }),
    schema: createSchema(options),
  })
  harness = current
  const tag = must(current.wrapper.find('.nut-dl-tag').element)
  must(tag.tagName === 'BUTTON' ? tag : tag.querySelector('button')).dispatchEvent(
    new MouseEvent('click', { bubbles: true }),
  )
  await current.until(() => current.wrapper.find('.nut-dl-option').exists())
  await current.flush()
  return current
}

const allRow = (current: Harness) => current.wrapper.find('[data-filter-option-select-all]')
const ids = (current: Harness) => rows<Center>(current).map((row) => row.id)

async function pressAll(current: Harness) {
  await allRow(current).trigger('click')
  await current.flush()
}

async function search(current: Harness, value: string) {
  await current.wrapper.find('[data-filter-stage-content] input').setValue(value)
  await current.flush()
}

describe('select all in an option filter', () => {
  it('ticks every option but « none », then unticks them', async () => {
    const current = await openEditor({ selectAll: true })
    await pressAll(current)
    expect(ids(current)).toStrictEqual(['c1', 'c3', 'c4'])

    await pressAll(current)
    expect(ids(current)).toStrictEqual(['c1', 'c2', 'c3', 'c4'])
  })

  it('acts on the options the search leaves, and keeps the others as they are', async () => {
    const current = await openEditor({ selectAll: true })
    await pressAll(current)
    await search(current, 'client')
    await pressAll(current)
    expect(ids(current)).toStrictEqual(['c4'])
  })

  it('stays out of a filter that did not ask for it, or that caps its choices', async () => {
    expect(allRow(await openEditor({})).exists()).toBeFalsy()
    harness?.unmount()
    expect(allRow(await openEditor({ max: 2, selectAll: true })).exists()).toBeFalsy()
  })

  it('waits for the whole of a paged list', async () => {
    const remote: TableFilterRemoteOptions = {
      load: ({ page, search: text }) => ({
        queryFn: async () => {
          const matches = ACTIONS.filter((action) => action.label.includes(text))
          return { hasMore: matches.length > page.size, options: matches.slice(0, page.size) }
        },
        queryKey: ['actions', text, page.index, page.size],
      }),
      pagination: { size: 2, type: 'page' },
      search: { debounce: 0 },
    }
    const current = await openEditor({ remote, selectAll: true })
    expect(texts(current.wrapper, '.nut-dl-option')).toHaveLength(2)
    expect(allRow(current).exists()).toBeFalsy()

    await search(current, 'client')
    await current.until(() => allRow(current).exists())
    await pressAll(current)
    expect(ids(current)).toStrictEqual(['c1', 'c3'])
  })
})
