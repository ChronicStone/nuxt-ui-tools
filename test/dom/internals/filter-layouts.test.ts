import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import type { DealRow, DealsSchemaOptions } from '../fixtures/deals'
import { createDealBackend, createDeals, createDealsSchema } from '../fixtures/deals'
import { mountLoaded, rows } from '../harness'
import type { Harness, MountOptions } from '../harness'

let harness: Harness | undefined
beforeEach(() => localStorage.clear())
afterEach(() => harness?.unmount())

async function open(
  options: Omit<DealsSchemaOptions, 'backend'> = {},
  mount: Partial<MountOptions> = {},
) {
  const backend = createDealBackend({ rows: createDeals({ lead: 2, quote: 1, won: 3 }) })
  const mounted = await mountLoaded({
    schema: createDealsSchema({ backend, ...options }),
    ...mount,
  })
  harness = mounted
  await mounted.until(() => !mounted.internals.queryContent.status.value.isFetching)
  return { backend, mounted }
}

function offered(mounted: Harness) {
  return mounted.internals.filterPresentation.tagDefinitions.value.map(({ key }) => key)
}

function ids(mounted: Harness) {
  return rows<DealRow>(mounted).map((row) => row.id)
}

describe('a filter on the field of the board columns', () => {
  it('leaves the bar of the board and comes back with the table', async () => {
    const { mounted } = await open({}, { query: { 'f.ui.stage': 'lead' } })
    expect(offered(mounted)).toStrictEqual([])
    expect(mounted.internals.controls.headerControls.value.filters).toBe(false)
    expect(mounted.table.filters.activeCount.value).toBe(0)

    mounted.table.layout.set('table')
    await mounted.until(() => ids(mounted).length > 0)
    expect(offered(mounted)).toStrictEqual(['stage'])
    expect(mounted.table.filters.activeCount.value).toBe(1)
    expect(ids(mounted)).toStrictEqual(['lead-1', 'lead-2'])
  })

  it('still says which columns are open, and clearing the bar leaves them alone', async () => {
    const { mounted } = await open({}, { query: { 'f.ui.stage': 'lead' } })
    const collapsed = () =>
      mounted.internals.queryContent.board.columns.value.map((column) => column.collapsed)
    expect(collapsed()).toStrictEqual([false, true, true, true])
    mounted.table.filters.clear()
    await mounted.flush()
    expect(collapsed()).toStrictEqual([false, true, true, true])
    expect(mounted.query()['f.ui.stage']).toBe('lead')
  })

  it('stays when it says something the columns do not', async () => {
    const { mounted } = await open({
      resolveStage: () => ({ key: 'id', operator: 'is', type: 'condition', value: 'lead-1' }),
    })
    expect(offered(mounted)).toStrictEqual(['stage'])
  })

  it('stays when the schema names the board', async () => {
    const { mounted } = await open(
      { stageLayouts: ['table', 'board'] },
      { query: { 'f.ui.stage': 'lead' } },
    )
    expect(offered(mounted)).toStrictEqual(['stage'])
    expect(
      mounted.internals.queryContent.board.columns.value.map((column) => column.key),
    ).toStrictEqual(['lead'])
  })
})

describe('a filter with `layouts`', () => {
  it('a board column filtered out by a default filter on its own groupBy field still loads when the board replaces that filter', async () => {
    const { mounted } = await open({ stageDefault: ['lead'], stageLayouts: ['table'] })
    const columns = () =>
      mounted.internals.queryContent.board.columns.value.map(({ collapsed, key }) => ({
        collapsed,
        key,
      }))
    await mounted.until(() => ids(mounted).length === 6)
    expect(offered(mounted)).toStrictEqual([])
    expect(columns().every((column) => !column.collapsed)).toBe(true)
    expect(ids(mounted)).toHaveLength(6)

    mounted.table.layout.set('table')
    await mounted.until(() => ids(mounted).length === 2)
    expect(offered(mounted)).toStrictEqual(['stage'])
    expect(ids(mounted)).toStrictEqual(['lead-1', 'lead-2'])
  })

  it('narrows nothing where it is not shown, and keeps its value', async () => {
    const { backend, mounted } = await open(
      { nameLayouts: ['table'] },
      { query: { 'f.ui.name': 'lead 1' } },
    )
    expect(offered(mounted)).toStrictEqual([])
    expect(JSON.stringify(backend.requests)).not.toContain('lead 1')
    expect(ids(mounted)).toHaveLength(6)
    mounted.table.filters.clear()

    mounted.table.layout.set('table')
    await mounted.until(() => ids(mounted).length > 0)
    expect(offered(mounted)).toStrictEqual(['stage', 'name'])
    expect(ids(mounted)).toStrictEqual(['lead-1'])

    mounted.table.filters.clear()
    await mounted.until(() => ids(mounted).length === 6)
  })
})
