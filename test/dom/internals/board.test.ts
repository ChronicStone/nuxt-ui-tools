import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { DealRow, DealsSchemaOptions } from '../fixtures/deals'
import { createDealBackend, createDeals, createDealsSchema } from '../fixtures/deals'
import { mountDataList, mountLoaded } from '../harness'
import type { Harness, MountOptions } from '../harness'

let harness: Harness | undefined
beforeEach(() => localStorage.clear())
afterEach(() => harness?.unmount())

async function open(
  perStage: Record<string, number>,
  options: Omit<DealsSchemaOptions, 'backend'> & { delay?: number; lagging?: boolean } = {},
  mount: Partial<MountOptions> = {},
) {
  const rows = createDeals(perStage)
  const backend = createDealBackend({ delay: options.delay, rows })
  harness = await mountLoaded({ schema: createDealsSchema({ backend, ...options }), ...mount })
  await harness.until(() => board().columns.value.every((column) => !column.isFetching))
  return { backend, rows }
}

function board() {
  if (!harness) throw new Error('not mounted')
  return harness.internals.queryContent.board
}

function idsOf(rows: readonly object[]) {
  // SAFETY: the fixture only serves deals.
  return rows.map((row) => (row as DealRow).id)
}

/** `lead(3):lead-1,lead-2` */
function shown() {
  return board().columns.value.map(
    (column) => `${column.key}(${column.count}):${idsOf(column.rows).join(',')}`,
  )
}

/** Resolves or rejects a save when the test says so. */
function gate() {
  let resolve!: (value?: unknown) => void
  let reject!: (error: Error) => void
  const promise = new Promise((yes, no) => {
    resolve = yes
    reject = no
  })
  return { promise, reject, resolve }
}

describe('board columns', () => {
  it('asks the source once per column, each with its own value and page', async () => {
    const { backend } = await open({ lead: 30, none: 1, quote: 5, won: 0 })

    expect(backend.requests).toHaveLength(4)
    expect(shown().map((column) => column.split(':')[0])).toStrictEqual([
      'lead(30)',
      'quote(5)',
      'won(0)',
      '~none(1)',
    ])
    expect(board().columns.value[0]?.rows).toHaveLength(20)
    const conditions = backend.requests.map((request) => request.filters[0]?.children.at(-1))
    expect(conditions).toStrictEqual([
      { key: 'stage', operator: 'is', type: 'condition', value: 'lead' },
      { key: 'stage', operator: 'is', type: 'condition', value: 'quote' },
      { key: 'stage', operator: 'is', type: 'condition', value: 'won' },
      { key: 'stage', operator: 'isEmpty', type: 'condition', value: null },
    ])
  })

  for (const cursor of [false, true]) {
    it(`pages one column without touching the others (${cursor ? 'cursor' : 'offset'})`, async () => {
      const { backend } = await open({ lead: 45, quote: 5 }, { cursor })
      board().loadMore('lead')
      await harness?.until(() => board().columns.value[0]?.rows.length === 40)
      board().loadMore('lead')
      await harness?.until(() => board().columns.value[0]?.rows.length === 45)

      expect(board().columns.value[0]?.hasNextPage).toBe(false)
      expect(backend.requests).toHaveLength(6)
      board().loadMore('lead')
      await harness?.flush()
      expect(backend.requests).toHaveLength(6)
    })
  }

  it('gives the rest of the table one list of cards and the total', async () => {
    await open({ lead: 30, quote: 5 })
    const { rowCount, rows } = harness?.internals.queryContent.data.value ?? {}
    expect(rows).toHaveLength(25)
    expect(rowCount).toBe(35)
  })

  it('reads a filter on its own field as a choice of columns', async () => {
    const { backend } = await open(
      { lead: 3, none: 2, quote: 1, won: 1 },
      {},
      { query: { 'f.ui.stage': 'lead,~none' } },
    )
    expect(board().columns.value.map((column) => [column.key, column.collapsed])).toStrictEqual([
      ['lead', false],
      ['quote', true],
      ['won', true],
      ['~none', false],
    ])
    expect(backend.requests).toHaveLength(2)
    expect(backend.requests[0]?.filters[0]?.children).toHaveLength(1)
  })

  it('keeps a column the filter leaves out as a place to drop, once cards can move', async () => {
    const { backend } = await open(
      { lead: 3, quote: 1, won: 4 },
      { facets: 'query', onMove: (params) => backend.save(params) },
      { query: { 'f.ui.stage': 'lead,quote' } },
    )
    await harness?.until(() => board().columns.value[2]?.count === 4)
    const asked = () =>
      backend.requests.filter((request) => JSON.stringify(request.filters).includes('"won"')).length
    expect(board().columns.value.map((column) => [column.key, column.filteredOut])).toStrictEqual([
      ['lead', false],
      ['quote', false],
      ['won', true],
      ['~none', true],
    ])
    expect(asked()).toBe(0)
    expect(harness?.internals.queryContent.data.value.rowCount).toBe(4)

    expect(board().move({ rowIds: ['lead-1'], to: 'won' })).toBe(true)
    expect(board().columns.value[2]?.count).toBe(5)
    await harness?.until(() => board().pendingRowIds.value.size === 0)
    await harness?.until(() => shown()[0] === 'lead(2):lead-2,lead-3')
    expect(asked()).toBe(0)
  })

  it('adds a left-out column to the filter when the reader opens it', async () => {
    await open(
      { lead: 3, won: 4 },
      { collapsed: ['won'], onMove: () => undefined },
      { query: { 'f.ui.stage': 'lead' } },
    )
    board().setCollapsed('won', false)
    await harness?.until(() => board().columns.value[2]?.rows.length === 4)
    expect(harness?.internals.queryState.filters.value.ui).toMatchObject([
      { key: 'stage', value: ['lead', 'won'] },
    ])
    expect(board().columns.value[2]).toMatchObject({ collapsed: false, filteredOut: false })
    expect(board().columns.value[1]?.filteredOut).toBe(true)
  })

  it('keeps a folded column asleep until it opens, and remembers what the reader folds', async () => {
    const { backend } = await open({ lead: 3, won: 4 }, { collapsed: ['won'], facets: 'query' })
    const asked = () =>
      backend.requests.filter((request) => JSON.stringify(request.filters).includes('"won"')).length
    expect(asked()).toBe(0)
    expect(board().columns.value[2]?.count).toBe(4)

    board().setCollapsed('won', false)
    await harness?.until(() => board().columns.value[2]?.rows.length === 4)
    expect(asked()).toBe(1)
    expect(localStorage.getItem('nuxt-ui-tools:table-board:deals')).toBe('["won"]')
  })

  it('asks for a single row when facets only travel with rows', async () => {
    const { backend } = await open({ lead: 30, quote: 5 }, { facets: true })
    await harness?.until(() => backend.requests.length === 5)
    const carrier = backend.requests.find((request) => request.facets)
    expect(carrier?.pagination).toMatchObject({ pageSize: 1 })
  })

  it('keeps the counts beside the rows true after a move, whatever the sort', async () => {
    const { backend } = await open(
      { lead: 3, quote: 2, won: 4 },
      { collapsed: ['won'], facets: true, onMove: (params) => backend.save(params) },
    )
    const facet = () =>
      harness?.internals.queryContent.facets.value.facets
        .find((entry) => entry.key === 'stage')
        ?.options.map((option) => `${option.value}:${option.count}`)
        .sort()
    await harness?.until(() => shown()[2] === 'won(4):')

    board().move({ rowIds: ['lead-1'], to: 'quote' })
    await harness?.until(() => facet()?.join() === 'lead:2,quote:3,won:4')

    harness?.table.sorting.set({ dir: 'desc', key: 'amount' })
    await harness?.flush(10)
    board().move({ rowIds: ['lead-2'], to: 'won' })
    await harness?.until(() => facet()?.join() === 'lead:1,quote:3,won:5')
    expect(shown()[2]).toBe('won(5):')
  })

  it('says it does not know a count the facets were cut short before', async () => {
    await open(
      { lead: 3, quote: 2, won: 1 },
      { collapsed: ['quote', 'won'], facetLimit: 1, facets: 'query' },
    )
    await harness?.until(() => harness?.internals.queryContent.facets.value.facets.length === 1)
    await harness?.flush()
    expect(board().columns.value.map((column) => column.count)).toStrictEqual([3, null, null, 0])
    expect(harness?.internals.queryContent.data.value).toMatchObject({
      count: 'capped',
      exact: false,
      rowCount: 3,
    })
  })

  it('counts no rows for a value a complete facet leaves out', async () => {
    await open({ lead: 3 }, { collapsed: ['quote', 'won'], facets: 'query' })
    await harness?.until(() => board().columns.value[1]?.count === 0)
    expect(harness?.internals.queryContent.data.value).toMatchObject({ exact: true, rowCount: 3 })
  })

  it('deals out the rows of a client source without another request', async () => {
    const rows = createDeals({ lead: 30, none: 1, quote: 2 })
    await open({}, { client: () => rows })
    expect(shown().map((column) => column.split(':')[0])).toStrictEqual([
      'lead(30)',
      'quote(2)',
      'won(0)',
      '~none(1)',
    ])
    expect(board().columns.value[0]?.rows).toHaveLength(30)
  })

  it('counts the rows of a client source its filter leaves out', async () => {
    const rows = createDeals({ lead: 3, quote: 2 })
    await open({}, { client: () => rows }, { query: { 'f.ui.stage': 'lead' } })
    expect(board().columns.value[1]).toMatchObject({ collapsed: true, count: 2 })
    expect(harness?.internals.queryContent.data.value).toMatchObject({ rowCount: 3 })
    expect(harness?.internals.queryContent.data.value.rows).toHaveLength(3)
  })

  it('shows one column’s failure in that column, and the list’s only when all fail', async () => {
    const { backend } = await open({ lead: 3 })
    backend.failing = true
    harness!.internals.filters.searchQuery.value = 'x'
    await harness?.until(() => Boolean(harness?.internals.queryContent.error.value))
    expect(board().columns.value.every((column) => column.error)).toBe(true)
  })
})

describe('board moves', () => {
  it('moves the card and both counts before the server answers', async () => {
    const save = gate()
    const { backend } = await open(
      { lead: 2, quote: 1 },
      {
        onMove: async (params) => {
          await save.promise
          backend.save(params)
        },
      },
    )
    expect(board().move({ rowIds: ['lead-1'], to: 'quote' })).toBe(true)
    expect(shown().slice(0, 2)).toStrictEqual(['lead(1):lead-2', 'quote(2):lead-1,quote-1'])
    expect([...board().pendingRowIds.value]).toStrictEqual(['lead-1'])
    const asked = backend.requests.length

    save.resolve()
    await harness?.until(() => board().pendingRowIds.value.size === 0)
    await harness?.until(() => backend.requests.length === asked + 2)
    await harness?.flush()
    expect(shown().slice(0, 2)).toStrictEqual(['lead(1):lead-2', 'quote(2):lead-1,quote-1'])
  })

  it('never flickers while the two columns come back one after the other', async () => {
    const seen = new Set<string>()
    const { backend } = await open(
      { lead: 2, quote: 1 },
      { delay: 5, onMove: (params) => backend.save(params) },
    )
    board().move({ rowIds: ['lead-1'], to: 'quote' })
    const until = Date.now() + 80
    while (Date.now() < until) {
      seen.add(shown().slice(0, 2).join(' '))
      await harness?.flush(1)
    }
    expect([...seen]).toStrictEqual(['lead(1):lead-2 quote(2):lead-1,quote-1'])
  })

  it('puts the card back with its error when the save fails, and retries it', async () => {
    let fails = true
    const { backend } = await open(
      { lead: 2, quote: 1 },
      {
        onMove: async (params) => {
          if (fails) throw new Error('refused')
          backend.save(params)
        },
      },
    )
    board().move({ rowIds: ['lead-1'], to: 'quote' })
    await harness?.until(() => board().failures.value.size === 1)
    expect(shown().slice(0, 2)).toStrictEqual(['lead(2):lead-1,lead-2', 'quote(1):quote-1'])

    fails = false
    expect(board().retry('lead-1')).toBe(true)
    expect(board().failures.value.size).toBe(0)
    await harness?.until(() => board().pendingRowIds.value.size === 0)
    expect(shown().slice(0, 2)).toStrictEqual(['lead(1):lead-2', 'quote(2):lead-1,quote-1'])
  })

  it.each([false, { success: false }])('goes back without an error on %j', async (answer) => {
    await open({ lead: 1, quote: 0 }, { onMove: async () => answer })
    board().move({ rowIds: ['lead-1'], to: 'quote' })
    await harness?.until(() => board().pendingRowIds.value.size === 0)
    expect(shown()[0]).toBe('lead(1):lead-1')
    expect(board().failures.value.size).toBe(0)
  })

  it('refuses a move the schema forbids, and one that changes nothing', async () => {
    const onMove = vi.fn()
    await open(
      { lead: 1, quote: 1 },
      { canMove: ({ to }) => (to === 'won' ? 'Montant requis' : to !== null), onMove },
    )
    const [lead] = board().columns.value[0]?.rows ?? []
    if (!lead) throw new Error('no row')
    expect(board().refusal([lead], 'won')).toBe('Montant requis')
    expect(board().refusal([lead], '~none')).toBe('')
    expect(board().refusal([lead], 'quote')).toBeNull()
    expect(board().move({ rowIds: ['lead-1'], to: 'won' })).toBe(false)
    expect(board().move({ rowIds: ['lead-1'], to: 'lead' })).toBe(false)
    expect(onMove).not.toHaveBeenCalled()
  })

  it('asks nothing about the cards already in the column', async () => {
    const onMove = vi.fn()
    await open({ lead: 1, quote: 1 }, { canMove: ({ row, to }) => row.stage !== to, onMove })
    const rows = board().rowsOf(['lead-1', 'quote-1'])
    expect(board().refusal(rows, 'quote')).toBeNull()
    expect(board().move({ rowIds: ['lead-1', 'quote-1'], to: 'quote' })).toBe(true)
    await harness?.flush()
    expect(idsOf(onMove.mock.calls[0]?.[0].rows)).toStrictEqual(['lead-1'])
  })

  it('retries the cards of one failed move, not those of another', async () => {
    const down = new Error('down')
    let fails = true
    const onMove = vi.fn(async () => {
      if (fails) throw down
    })
    await open({ lead: 3, quote: 1 }, { onMove })
    board().move({ rowIds: ['lead-1', 'lead-2'], to: 'quote' })
    board().move({ rowIds: ['lead-3'], to: 'won' })
    await harness?.until(() => board().failures.value.size === 3)
    fails = false
    board().retry('lead-1')
    expect([...board().failures.value.keys()]).toStrictEqual(['lead-3'])
    expect([...board().pendingRowIds.value].sort()).toStrictEqual(['lead-1', 'lead-2'])
  })

  it('saves a move after the one that brought its neighbour, and only then', async () => {
    const saves = { first: gate(), second: gate() }
    const onMove = vi.fn(({ rows }: { rows: DealRow[] }) =>
      rows[0]?.id === 'lead-1' ? saves.first.promise : saves.second.promise,
    )
    await open({ lead: 3, quote: 2 }, { manualOrder: true, onMove })
    board().move({ after: 'quote-1', rowIds: ['lead-1'], to: 'quote' })
    /* Shares the neighbour without depending on the first move: saved at once. */
    board().move({ after: 'quote-1', rowIds: ['lead-2'], to: 'quote' })
    /* Moves the neighbour of the first move: waits for it. */
    board().move({ after: null, rowIds: ['quote-1'], to: 'won' })
    await harness?.flush()
    expect(onMove).toHaveBeenCalledTimes(2)
    saves.first.resolve()
    saves.second.resolve()
    await harness?.until(() => onMove.mock.calls.length === 3)
  })

  it('asks a late source again for every move it has not caught up with', async () => {
    const { backend } = await open(
      { lead: 1, quote: 1, won: 1 },
      { onMove: (params) => backend.save(params) },
    )
    backend.lagging = true
    board().move({ rowIds: ['lead-1'], to: 'quote' })
    await harness?.flush(10)
    board().move({ rowIds: ['won-1'], to: '~none' })
    await harness?.flush(10)
    const asked = backend.requests.length
    /* Two columns for each of the two moves. */
    await harness?.until(() => backend.requests.length === asked + 4, 4000)
  })

  it('tells `onMove` the rows as they were, the new value and the card above', async () => {
    const onMove = vi.fn()
    await open({ lead: 2, quote: 2 }, { manualOrder: true, onMove })
    board().move({ after: 'quote-1', rowIds: ['lead-1', 'lead-2'], to: 'quote' })
    await harness?.flush()
    expect(onMove).toHaveBeenCalledOnce()
    expect(onMove.mock.calls[0]?.[0]).toMatchObject({
      after: { id: 'quote-1' },
      rows: [
        { id: 'lead-1', stage: 'lead' },
        { id: 'lead-2', stage: 'lead' },
      ],
      to: 'quote',
    })
    expect(shown()[1]).toBe('quote(4):quote-1,lead-1,lead-2,quote-2')
  })

  it('reorders inside a column in manual order only', async () => {
    const { backend } = await open(
      { lead: 3 },
      { manualOrder: true, onMove: (params) => backend.save(params) },
    )
    expect(board().isManualOrder.value).toBe(true)
    expect(board().move({ after: 'lead-3', rowIds: ['lead-1'], to: 'lead' })).toBe(true)
    await harness?.flush(10)
    expect(shown()[0]).toBe('lead(3):lead-2,lead-3,lead-1')

    harness?.table.sorting.set({ dir: 'desc', key: 'amount' })
    await harness?.until(() => shown()[0] === 'lead(3):lead-3,lead-2,lead-1')
    expect(board().move({ after: null, rowIds: ['lead-1'], to: 'lead' })).toBe(false)
  })

  it('saves two moves of one card in order, and keeps the last', async () => {
    const calls: (string | null)[] = []
    const { backend } = await open(
      { lead: 1, quote: 0 },
      {
        onMove: async (params) => {
          await new Promise((resolve) => setTimeout(resolve, calls.length ? 0 : 20))
          calls.push(params.to)
          backend.save(params)
        },
      },
    )
    board().move({ rowIds: ['lead-1'], to: 'quote' })
    board().move({ rowIds: ['lead-1'], to: 'won' })
    expect(shown().slice(0, 3)).toStrictEqual(['lead(0):', 'quote(0):', 'won(1):lead-1'])
    await harness?.until(() => calls.length === 2)
    await harness?.flush(10)
    expect(calls).toStrictEqual(['quote', 'won'])
    expect(shown().slice(0, 3)).toStrictEqual(['lead(0):', 'quote(0):', 'won(1):lead-1'])
  })

  it('holds a card where it was put while the server still lists it elsewhere', async () => {
    const { backend } = await open(
      { lead: 1, quote: 0 },
      { onMove: (params) => backend.save(params) },
    )
    backend.lagging = true
    board().move({ rowIds: ['lead-1'], to: 'quote' })
    await harness?.flush(10)
    expect(shown().slice(0, 2)).toStrictEqual(['lead(0):', 'quote(1):lead-1'])
    backend.lagging = false
    await harness?.until(() => board().columns.value[1]?.updatedAt !== undefined, 100)
    await harness?.table.refresh()
    await harness?.flush()
    expect(shown().slice(0, 2)).toStrictEqual(['lead(0):', 'quote(1):lead-1'])
  })

  it('keeps the columns still under held cards', async () => {
    const { rows } = await open({ lead: 2, quote: 1 }, { onMove: () => undefined })
    board().hold(['lead-1'])
    rows.unshift({ amount: 0, id: 'lead-0', name: 'lead 0', rank: -1, stage: 'lead' })
    await harness?.table.refresh()
    await harness?.flush()
    expect(shown()[0]).toBe('lead(2):lead-1,lead-2')
    board().release()
    expect(shown()[0]).toBe('lead(3):lead-0,lead-1,lead-2')
  })

  it('moves a card whose row the page updates', async () => {
    const { rows } = await open({ lead: 2, quote: 1 })
    const [first] = rows
    if (!first) throw new Error('no row')
    harness?.table.updateRow({ ...first, stage: 'quote' })
    expect(shown().slice(0, 2)).toStrictEqual(['lead(1):lead-2', 'quote(2):lead-1,quote-1'])
  })

  it('works the same over a client source', async () => {
    const rows = createDeals({ lead: 2, quote: 1 })
    const { backend } = await open(
      {},
      {
        client: () => rows,
        onMove: ({ rows: moved, to }) => {
          for (const row of rows) if (moved.some(({ id }) => id === row.id)) row.stage = to
        },
      },
    )
    board().move({ rowIds: ['lead-1'], to: 'quote' })
    expect(shown().slice(0, 2)).toStrictEqual(['lead(1):lead-2', 'quote(2):lead-1,quote-1'])
    await harness?.flush(10)
    expect(shown().slice(0, 2)).toStrictEqual(['lead(1):lead-2', 'quote(2):lead-1,quote-1'])
    expect(backend.requests).toHaveLength(0)
  })
})

describe('board layout', () => {
  it('falls back to a layout that is offered, and rests outside the board', async () => {
    const backend = createDealBackend({ rows: createDeals({ lead: 3 }) })
    harness = await mountDataList({ schema: createDealsSchema({ backend, enabled: false }) })
    await harness.until(() => harness?.internals.queryContent.status.value.initialized ?? false)
    expect(harness.internals.layout.activeLayout.value).toBe('table')
    expect(backend.requests).toHaveLength(1)
    expect(board().columns.value).toHaveLength(0)
  })
})
