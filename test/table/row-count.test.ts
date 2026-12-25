import { describe, expect, expectTypeOf, it } from 'vitest'

import { en, fr } from '#ui-tools/i18n'
import { defineTableSchema, tableSource } from '#ui-tools/table'
import type { TableOffsetPageResult } from '#ui-tools/table/types'
import { flattenTableCursorPages } from '#ui-tools/table/utils/pagination'
import { getPaginationCountMode } from '#ui-tools/table/utils/query-state'
import {
  formatRowCount,
  readTableCountState,
  resolveTableRowCountFlags,
} from '#ui-tools/table/utils/row-count'

const page = { hasNextPage: true, mode: 'offset', pageIndex: 1, pageSize: 25 } as const

describe('readTableCountState', () => {
  it.each([
    {
      expected: { count: 'exact', exact: true, hasNextPage: true, rowCount: 1234 },
      info: { ...page, count: 'exact', rowCount: 1234 },
      name: 'exact',
    },
    {
      expected: { count: 'capped', exact: false, hasNextPage: true, rowCount: 10000 },
      info: { ...page, count: 'capped', exact: false, rowCount: 10000 },
      name: 'capped above the cap',
    },
    {
      expected: { count: 'capped', exact: true, hasNextPage: false, rowCount: 812 },
      info: { ...page, count: 'capped', exact: true, hasNextPage: false, rowCount: 812 },
      name: 'capped under the cap',
    },
    {
      expected: { count: 'estimated', exact: false, hasNextPage: true, rowCount: 8_500_000 },
      info: { ...page, count: 'estimated', rowCount: 8_500_000 },
      name: 'estimated',
    },
    {
      expected: { count: 'none', exact: false, hasNextPage: true, rowCount: null },
      info: { ...page, count: 'none', rowCount: null },
      name: 'none',
    },
  ])('reads a $name count', ({ expected, info }) => {
    expect(readTableCountState(info)).toStrictEqual(expected)
  })

  it('reads a backend without count modes as exact (or none without a number)', () => {
    expect(readTableCountState({ rowCount: 42 })).toStrictEqual({
      count: 'exact',
      exact: true,
      hasNextPage: null,
      rowCount: 42,
    })
    expect(readTableCountState({ mode: 'offset', pageIndex: 1, rowCount: null })).toStrictEqual({
      count: 'none',
      exact: false,
      hasNextPage: null,
      rowCount: null,
    })
    expect(readTableCountState(undefined).count).toBe('none')
  })

  it('never claims an exact total for a capped count that does not say so', () => {
    expect(readTableCountState({ count: 'capped', rowCount: 10000 }).exact).toBe(false)
  })

  it('ignores an unknown count mode', () => {
    expect(readTableCountState({ count: 'approximate', rowCount: 5 }).count).toBe('exact')
  })
})

describe('resolveTableRowCountFlags', () => {
  it.each([
    [
      { count: 'exact', exact: true },
      { isCapped: false, isEstimated: false, isExact: true },
    ],
    [
      { count: 'capped', exact: false },
      { isCapped: true, isEstimated: false, isExact: false },
    ],
    [
      { count: 'capped', exact: true },
      { isCapped: false, isEstimated: false, isExact: true },
    ],
    [
      { count: 'estimated', exact: false },
      { isCapped: false, isEstimated: true, isExact: false },
    ],
    [
      { count: 'none', exact: false },
      { isCapped: false, isEstimated: false, isExact: false },
    ],
  ] as const)('%o reads as %o', (state, flags) => {
    expect(resolveTableRowCountFlags(state)).toStrictEqual({ countMode: state.count, ...flags })
  })
})

describe('formatRowCount', () => {
  it('marks capped and estimated counts', () => {
    expect(formatRowCount(10000)).toBe('10,000')
    expect(formatRowCount(10000, { isCapped: true })).toBe('10,000+')
    expect(formatRowCount(10000, { isEstimated: true })).toBe('~10,000')
    expect(formatRowCount(10000, { isCapped: true }, en)).toBe('10,000+')
  })

  it('formats in the locale and reads pagination state as is', () => {
    const state = { countMode: 'estimated', isCapped: false, isEstimated: true, isExact: false }
    expect(formatRowCount(8_500_000, state, fr).replaceAll(/\s/gu, ' ')).toBe('env. 8 500 000')
    expect(formatRowCount(10000, { isCapped: true }, fr).replaceAll(/\s/gu, ' ')).toBe('10 000+')
  })

  it('survives a locale code Intl does not know', () => {
    expect(formatRowCount(1200, {}, { ...en, code: 'pt_BR' })).toBe('1.200')
  })
})

describe('requested count mode', () => {
  it('asks for exact offset counts and no cursor count by default', () => {
    expect(getPaginationCountMode({})).toBe('exact')
    expect(getPaginationCountMode({ pagination: { mode: 'cursor' } })).toBe('none')
    expect(getPaginationCountMode({ pagination: { count: 'capped' } })).toBe('capped')
    expect(getPaginationCountMode({ pagination: { count: 'estimated', mode: 'cursor' } })).toBe(
      'estimated',
    )
    expect(getPaginationCountMode({ pagination: false })).toBe('exact')
  })

  it('types drizzle-resource offset pages as table page results', () => {
    const schema = defineTableSchema({
      pagination: { count: 'capped' },
      rowKey: 'id',
      source: tableSource({
        mode: 'remote',
        query: (request) => ({
          queryFn: () => ({
            pageInfo: {
              count: 'capped' as const,
              exact: false,
              hasNextPage: true,
              mode: 'offset' as const,
              pageIndex: request.pagination?.mode === 'offset' ? request.pagination.pageIndex : 1,
              pageSize: 25,
              rowCount: 10000,
            },
            rows: [{ id: 'row-1' }],
          }),
          queryKey: ['capped-rows'],
        }),
      }),
      tableKey: 'capped-types',
    })

    expect(schema.pagination).toStrictEqual({ count: 'capped' })
    expectTypeOf<{
      count: 'capped'
      exact: boolean
      hasNextPage: boolean
      mode: 'offset'
      pageIndex: number
      pageSize: number
      rowCount: number
    }>().toExtend<TableOffsetPageResult['pageInfo']>()
  })
})

describe('cursor pages', () => {
  it('keep the last page count, without an offset next page', () => {
    const cursorPage = (nextCursor: string | null, id: string) => ({
      pageInfo: {
        count: 'capped',
        exact: false,
        mode: 'cursor',
        nextCursor,
        pageSize: 1,
        rowCount: 10_000,
      },
      rows: [{ id }],
    })
    expect(
      flattenTableCursorPages({
        pages: [cursorPage('b', 'a'), cursorPage(null, 'b')],
        rowKey: 'id',
      }),
    ).toStrictEqual({
      count: 'capped',
      exact: false,
      hasNextPage: null,
      rowCount: 10_000,
      rows: [{ id: 'a' }, { id: 'b' }],
    })
  })
})
