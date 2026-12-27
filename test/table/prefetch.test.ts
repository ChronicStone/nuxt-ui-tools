import { QueryClient } from '@tanstack/vue-query'
import { describe, expect, it } from 'vitest'

import { executeQueryPrefetchPlan } from '#ui-tools/query-prefetch/utils/plan'
import { defineTableSchema, tableSource } from '#ui-tools/table'
import type { TableRemoteSourceRequest } from '#ui-tools/table/types'
import { createTableCursorQueryKey, prefetchTable } from '#ui-tools/table/utils'

describe('table query prefetch', () => {
  it('prefetches context, route-derived source state, facets, options, and page context in order', async () => {
    let sourceRequest: TableRemoteSourceRequest | undefined
    let pageContextRows = 0
    let pageContextAccount: unknown
    let optionQueryCalls = 0
    let facetQueryCalls = 0

    const schema = defineTableSchema({
      context: [
        {
          key: 'account',
          query: () => ({
            queryFn: () => ({ id: 'account-1' }),
            queryKey: ['account'],
          }),
        },
      ],
      filters: {
        search: { fields: ['name'] },
        ui: (filter) => [
          filter.option('status', {
            label: 'Status',
            source: {
              facet: true,
              query: () => ({
                queryFn: () => {
                  optionQueryCalls += 1
                  return [{ label: 'Active', value: 'active' }]
                },
                queryKey: ['status-options'],
              }),
            },
          }),
        ],
      },
      pageContext: [
        {
          key: 'summary',
          query: ({ rows, context }) => ({
            queryFn: () => {
              pageContextRows = rows.length
              pageContextAccount = context.account
              return { visible: rows.length }
            },
            queryKey: ['summary', rows.length, context.account],
          }),
        },
      ],
      pagination: { defaultSize: 10 },
      rowKey: 'id',
      source: tableSource({
        facets: (request) => ({
          queryFn: () => {
            facetQueryCalls += 1
            return { facets: [] }
          },
          queryKey: ['user-facets', request],
        }),
        mode: 'remote',
        query: (request) => ({
          queryFn: () => {
            sourceRequest = request
            return { rowCount: 1, rows: [{ id: 'user-1', name: 'Ada', status: 'active' }] }
          },
          queryKey: ['users', request],
        }),
      }),
      table: {
        columns: (column) => [column.field('name', { label: 'Name' })],
        defaultSorting: { dir: 'asc', key: 'name' },
      },
      tableKey: 'users',
    })
    const queryClient = new QueryClient()
    const plan = prefetchTable({
      route: {
        query: {
          'f.search': 'ada',
          'f.ui.status': 'active',
          'p.page': '2',
          'p.size': '25',
          's.dir': 'desc',
          's.key': 'name',
        },
      },
      schema,
    })

    await executeQueryPrefetchPlan(plan, { queryClient })

    expect([
      sourceRequest?.pagination,
      sourceRequest?.sorting,
      sourceRequest?.search,
      sourceRequest?.filters,
      optionQueryCalls,
      facetQueryCalls,
      pageContextRows,
      pageContextAccount,
    ]).toStrictEqual([
      {
        count: 'exact',
        mode: 'offset',
        pageIndex: 2,
        pageSize: 25,
      },
      [{ dir: 'desc', key: 'name' }],
      { fields: ['name'], value: 'ada' },
      [
        {
          children: [{ key: 'status', operator: 'isAnyOf', type: 'condition', value: ['active'] }],
          combinator: 'and',
          type: 'group',
        },
      ],
      1,
      1,
      1,
      { id: 'account-1' },
    ])
  })

  it('prefetches the options of URL-restored remote filter values, never their pages', async () => {
    let pageCalls = 0
    const resolved: (readonly (string | number | boolean)[])[] = []
    const tasks: { id: string; ownerId: string }[] = []
    const schema = defineTableSchema({
      filters: {
        ui: (filter) => [
          filter.option('ownerId', {
            label: 'Owner',
            source: {
              remote: {
                load: ({ page, search }) => ({
                  queryFn: () => {
                    pageCalls += 1
                    return { hasMore: false, options: [] }
                  },
                  queryKey: ['owners', search, page.index],
                }),
                resolveSelected: ({ values }) => ({
                  queryFn: () => {
                    resolved.push(values)
                    return values.map((value) => ({ label: `Owner ${value}`, value }))
                  },
                  queryKey: ['owners', 'selected', values],
                }),
              },
            },
          }),
        ],
      },
      rowKey: 'id',
      source: tableSource({
        mode: 'remote',
        query: (request) => ({
          queryFn: () => ({ rowCount: 0, rows: tasks }),
          queryKey: ['tasks', request],
        }),
      }),
      table: { columns: (column) => [column.field('ownerId', { label: 'Owner' })] },
      tableKey: 'tasks',
    })
    const queryClient = new QueryClient()

    await executeQueryPrefetchPlan(
      prefetchTable({ route: { query: { 'f.ui.ownerId': 'u2,u5' } }, schema }),
      { queryClient },
    )

    // The runtime resolves the same values under the same key, so its first render reuses this.
    expect([resolved, pageCalls]).toStrictEqual([[['u2', 'u5']], 0])
    expect(queryClient.getQueryData(['owners', 'selected', ['u2', 'u5']])).toStrictEqual([
      { label: 'Owner u2', value: 'u2' },
      { label: 'Owner u5', value: 'u5' },
    ])
  })

  it('prefetches the board of a list that has no other layout', async () => {
    const sizes: unknown[] = []
    const schema = defineTableSchema({
      board: { columns: [{ label: 'Todo', value: 'todo' }], groupBy: 'status', pageSize: 5 },
      rowKey: 'id',
      source: tableSource({
        mode: 'remote',
        query: (request) => ({
          queryFn: () => {
            sizes.push(request.pagination?.pageSize)
            return { rowCount: 1, rows: [{ id: 'a', status: 'todo' }] }
          },
          queryKey: ['only-board', request],
        }),
      }),
      tableKey: 'only-board',
    })
    await executeQueryPrefetchPlan(prefetchTable({ route: { query: {} }, schema }), {
      queryClient: new QueryClient(),
    })
    expect(sizes).toStrictEqual([5])
  })

  it('prefetches the first page of every open column of a board', async () => {
    const requests: TableRemoteSourceRequest[] = []
    let pageContextRows: string[] = []
    const schema = defineTableSchema({
      board: {
        card: { title: ({ row }) => row.name },
        columns: [
          { label: 'Todo', value: 'todo' },
          { label: 'Done', value: 'done' },
          { collapsed: true, label: 'Archived', value: 'archived' },
          { label: 'None', value: null },
        ],
        groupBy: 'status',
        manualOrder: 'rank',
        pageSize: 5,
      },
      defaultLayout: 'board',
      filters: {
        ui: (filter) => [
          filter.option('status', {
            label: 'Status',
            source: { options: [{ label: 'Todo', value: 'todo' }] },
          }),
        ],
      },
      pageContext: [
        {
          key: 'owners',
          query: ({ rows }) => ({
            queryFn: () => {
              pageContextRows = rows.map((row) => row.id)
              return rows.length
            },
            queryKey: ['owners', rows.length],
          }),
        },
      ],
      rowKey: 'id',
      source: tableSource({
        mode: 'remote',
        query: (request) => ({
          queryFn: () => {
            requests.push(request)
            const id = `row-${requests.length}`
            return { rowCount: 1, rows: [{ id, name: id, rank: 1, status: 'todo' }] }
          },
          queryKey: ['tasks', request],
        }),
      }),
      tableKey: 'tasks',
    })
    const queryClient = new QueryClient()

    await executeQueryPrefetchPlan(prefetchTable({ route: { query: {} }, schema }), { queryClient })

    // One small page per column on screen: the folded column and the table's own query stay out.
    expect(requests.map((request) => request.pagination)).toStrictEqual(
      ['todo', 'done', null].map(() => ({
        count: 'exact',
        mode: 'offset',
        pageIndex: 1,
        pageSize: 5,
      })),
    )
    expect(requests.map((request) => request.sorting)).toStrictEqual(
      requests.map(() => [{ dir: 'asc', key: 'rank' }]),
    )
    expect(pageContextRows).toStrictEqual(['row-1', 'row-2', 'row-3'])

    requests.length = 0
    await executeQueryPrefetchPlan(
      prefetchTable({ route: { query: { 'f.ui.status': 'todo' } }, schema }),
      { queryClient: new QueryClient() },
    )
    expect(requests).toHaveLength(1)
  })

  it('leaves out the filters the destination layout does not show', async () => {
    const asked: string[] = []
    const schema = defineTableSchema({
      filters: {
        ui: (filter) => [filter.text('name', { label: 'Name', layouts: ['grid'] })],
      },
      grid: { renderItem: ({ row }) => row.name },
      rowKey: 'id',
      source: tableSource({
        mode: 'remote',
        query: (request) => ({
          queryFn: () => {
            asked.push(JSON.stringify(request.filters))
            return { rowCount: 1, rows: [{ id: 'a', name: 'Ada' }] }
          },
          queryKey: ['per-layout', request],
        }),
      }),
      table: { columns: (column) => [column.field('name', { label: 'Name' })] },
      tableKey: 'per-layout',
    })
    for (const l of ['table', 'grid']) {
      await executeQueryPrefetchPlan(
        prefetchTable({ route: { query: { 'f.ui.name': 'Ada', l } }, schema }),
        { queryClient: new QueryClient() },
      )
    }
    expect(asked.map((filters) => filters.includes('Ada'))).toStrictEqual([false, true])
  })

  it('prefetches cursor sources into the runtime infinite-query cache shape', async () => {
    let pageContextRows = 0
    const schema = defineTableSchema({
      pageContext: [
        {
          key: 'summary',
          query: ({ rows }) => ({
            queryFn: () => {
              pageContextRows = rows.length
              return rows.length
            },
            queryKey: ['cursor-summary', rows.length],
          }),
        },
      ],
      pagination: { count: 'exact', mode: 'cursor', pageSize: 20 },
      rowKey: 'id',
      source: tableSource({
        mode: 'remote',
        query: (request) => ({
          queryFn: () => ({
            pageInfo: {
              count: 'exact',
              mode: 'cursor',
              nextCursor: 'page-2',
              pageSize: 20,
              rowCount: 2,
            },
            rows: [
              { id: 'audit-1', request },
              { id: 'audit-2', request },
            ],
          }),
          queryKey: ['audit', request],
        }),
      }),
      table: { columns: (column) => [column.field('id')] },
      tableKey: 'audit',
    })
    const queryClient = new QueryClient()
    const plan = prefetchTable({ route: { query: {} }, schema })

    await executeQueryPrefetchPlan(plan, { queryClient })

    const request = {
      facets: undefined,
      filters: [],
      pagination: { count: 'exact', cursor: null, mode: 'cursor', pageSize: 20 },
      search: { fields: [], value: '' },
      sorting: [],
    }
    expect(
      queryClient.getQueryData(createTableCursorQueryKey(['audit', request], 0)),
    ).toMatchObject({
      pageParams: [null],
      pages: [{ rows: [{ id: 'audit-1' }, { id: 'audit-2' }] }],
    })
    expect(pageContextRows).toBe(2)
  })
})
