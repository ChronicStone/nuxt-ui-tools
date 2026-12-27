import { describe, expectTypeOf, it } from 'vitest'

import { defineTableSchema, tableSource } from '#ui-tools/table'

interface Deal {
  id: string
  name: string
  amount: number
  rank: number
  tags: string[]
  stage: 'lead' | 'quote' | 'won' | null
  owner: { id: string; team: 'north' | 'south' }
}
interface DealPage {
  rows: Deal[]
  rowCount: number
  summary: { total: number }
}

const source = tableSource({
  mode: 'remote',
  query: (request) => ({
    queryFn: async (): Promise<DealPage> => ({ rowCount: 0, rows: [], summary: { total: 0 } }),
    queryKey: ['deals', request],
  }),
})

describe('board inference', () => {
  it('types columns, moves and cards from the field it groups by', () => {
    defineTableSchema({
      board: {
        canMove: ({ row, to }) => {
          expectTypeOf(row).toEqualTypeOf<Deal>()
          expectTypeOf(to).toEqualTypeOf<'lead' | 'quote' | 'won' | null>()
          return row.amount > 0 || 'Amount required'
        },
        card: {
          details: ({ row }) => [row.owner.id, row.amount],
          title: ({ row }) => row.name,
        },
        columns: [
          { label: 'Lead', value: 'lead' },
          { label: 'Won', limit: 5, value: 'won' },
          { label: 'None', value: null },
        ],
        groupBy: 'stage',
        manualOrder: 'rank',
        onMove: ({ after, rows, to }) => {
          expectTypeOf(rows).toEqualTypeOf<Deal[]>()
          expectTypeOf(to).toEqualTypeOf<'lead' | 'quote' | 'won' | null>()
          expectTypeOf(after).toEqualTypeOf<Deal | null>()
        },
        summary: ({ data }) => {
          expectTypeOf(data?.summary.total).toEqualTypeOf<number | undefined>()
          return data?.summary.total
        },
      },
      rowKey: 'id',
      source,
      tableKey: 'deals',
    })
  })

  it('reads nested fields and columns that come from context', () => {
    defineTableSchema({
      board: {
        columns: ({ context }) => {
          expectTypeOf(context.teams).toEqualTypeOf<{ id: 'north' | 'south'; name: string }[]>()
          return context.teams.map((team) => ({ label: team.name, value: team.id }))
        },
        groupBy: 'owner.team',
        renderItem: ({ row }) => row.name,
      },
      context: [
        {
          key: 'teams',
          query: () => ({
            queryFn: async (): Promise<{ id: 'north' | 'south'; name: string }[]> => [],
            queryKey: ['teams'],
          }),
        },
      ],
      rowKey: 'id',
      source,
      tableKey: 'deals',
    })
  })

  it('rejects a value the field cannot hold, an unknown field and a field that is a list', () => {
    defineTableSchema({
      board: {
        columns: [
          // @ts-expect-error `lost` is not a stage
          { label: 'Lost', value: 'lost' },
        ],
        groupBy: 'stage',
      },
      rowKey: 'id',
      source,
      tableKey: 'deals',
    })
    defineTableSchema({
      board: {
        columns: [],
        // @ts-expect-error not a field of the row
        groupBy: 'stages',
      },
      rowKey: 'id',
      source,
      tableKey: 'deals',
    })
    defineTableSchema({
      board: {
        columns: [],
        // @ts-expect-error a list has no single column
        groupBy: 'tags',
      },
      rowKey: 'id',
      source,
      tableKey: 'deals',
    })
  })
})
