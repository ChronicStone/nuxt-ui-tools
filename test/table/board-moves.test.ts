import { describe, expect, it } from 'vitest'

import type { GenericObject, TableSortingRule } from '../../src/runtime/table/types'
import {
  activeTableBoardMoves,
  replayTableBoardMoves,
  withRowValue,
} from '../../src/runtime/table/utils/board/moves'
import type {
  TableBoardBaseColumn,
  TableBoardMove,
} from '../../src/runtime/table/utils/board/moves'
import { getTableRowValue } from '../../src/runtime/table/utils/rows'

const row = (id: string, stage: string | null, amount = 1): GenericObject => ({ amount, id, stage })
const rowId = (entry: GenericObject) => String(getTableRowValue({ path: 'id', row: entry }))

function base(): TableBoardBaseColumn[] {
  return [
    { count: 30, key: 'lead', rows: [row('a', 'lead'), row('b', 'lead')], updatedAt: 5 },
    { count: 12, key: 'won', rows: [row('x', 'won'), row('y', 'won')], updatedAt: 5 },
  ]
}

/** The source once it has taken « a » from lead to won, under x. */
function fresh(updatedAt = 20): TableBoardBaseColumn[] {
  return [
    { count: 29, key: 'lead', rows: [row('b', 'lead')], updatedAt },
    {
      count: 13,
      key: 'won',
      rows: [row('x', 'won'), row('a', 'won'), row('y', 'won')],
      updatedAt,
    },
  ]
}

function move(overrides: Partial<TableBoardMove> = {}): TableBoardMove {
  return {
    after: 'x',
    askedAt: null,
    confirmed: false,
    final: false,
    from: ['lead'],
    id: 1,
    rowIds: ['a'],
    rows: [row('a', 'lead')],
    scope: 'all',
    to: 'won',
    value: 'won',
    ...overrides,
  }
}

function replay(
  columns: TableBoardBaseColumn[],
  moves: TableBoardMove[],
  options: { sorting?: TableSortingRule; scope?: string } = {},
) {
  return replayTableBoardMoves({
    columns,
    groupBy: 'stage',
    moves,
    rowId,
    scope: options.scope ?? 'all',
    sorting: options.sorting ?? null,
  }).map((column) => `${column.key}(${column.count}):${column.rows.map(rowId).join(',')}`)
}

describe('optimistic board moves', () => {
  it('puts the card under its anchor and moves both counts', () => {
    expect(replay(base(), [move()])).toStrictEqual(['lead(29):b', 'won(13):x,a,y'])
  })

  it('writes the new value on the card without touching the source row', () => {
    const columns = base()
    const [, won] = replayTableBoardMoves({
      columns,
      groupBy: 'stage',
      moves: [move()],
      rowId,
      scope: 'all',
      sorting: null,
    })
    expect(won?.rows[1]).toStrictEqual(row('a', 'won'))
    expect(columns[0]?.rows[0]).toStrictEqual(row('a', 'lead'))
  })

  it('puts the card on top without an anchor, and last when the anchor is gone', () => {
    expect(replay(base(), [move({ after: null })])[1]).toBe('won(13):a,x,y')
    expect(replay(base(), [move({ after: 'gone' })])[1]).toBe('won(13):x,y,a')
  })

  it('survives a refetch that lands before the move is saved', () => {
    const columns = base()
    columns[1] = {
      count: 13,
      key: 'won',
      rows: [row('z', 'won'), row('x', 'won'), row('y', 'won')],
      updatedAt: 9,
    }
    expect(replay(columns, [move()])).toStrictEqual(['lead(29):b', 'won(14):z,x,a,y'])
  })

  it('leaves the source untouched once a refused move is dropped', () => {
    expect(replay(base(), [])).toStrictEqual(['lead(30):a,b', 'won(12):x,y'])
  })

  it('keeps one of two simultaneous moves when the other is refused', () => {
    const other = move({ id: 2, rowIds: ['b'], rows: [row('b', 'lead')] })
    expect(replay(base(), [move(), other])).toStrictEqual(['lead(28):', 'won(14):x,b,a,y'])
    expect(replay(base(), [other])).toStrictEqual(['lead(29):a', 'won(13):x,b,y'])
  })

  it('counts a card once whichever column answers first', () => {
    const [lead, won] = fresh()
    const [oldLead, oldWon] = base()
    if (!lead || !won || !oldLead || !oldWon) throw new Error('fixture')
    const saved = move({ askedAt: 10, confirmed: true })

    expect(replay([oldLead, won], [saved])).toStrictEqual(['lead(29):b', 'won(13):x,a,y'])
    expect(replay([lead, oldWon], [saved])).toStrictEqual(['lead(29):b', 'won(13):x,a,y'])
  })

  it('does not count a card twice when it lands past the loaded page', () => {
    const [oldLead] = base()
    if (!oldLead) throw new Error('fixture')
    const won = { count: 13, key: 'won', rows: [row('x', 'won')], updatedAt: 20 }
    expect(replay([oldLead, won], [move({ askedAt: 10, confirmed: true })])).toStrictEqual([
      'lead(29):b',
      'won(13):x,a',
    ])
  })

  it('hands over to the source once both columns agree', () => {
    const saved = move({ askedAt: 10, confirmed: true })
    expect(activeTableBoardMoves({ columns: fresh(), moves: [saved], rowId })).toStrictEqual([])
    expect(replay(fresh(), [saved])).toStrictEqual(['lead(29):b', 'won(13):x,a,y'])
  })

  it('ignores answers asked for before the save', () => {
    const saved = move({ askedAt: 30, confirmed: true })
    expect(activeTableBoardMoves({ columns: fresh(20), moves: [saved], rowId })).toHaveLength(1)
  })

  it('holds the card while a lagging index still lists it in its old column, then gives in', () => {
    const lagging = base().map((column) => ({ ...column, updatedAt: 20 }))
    const saved = move({ askedAt: 10, confirmed: true })
    expect(replay(lagging, [saved])[0]).toBe('lead(29):b')
    expect(replay(lagging, [{ ...saved, final: true }])[0]).toBe('lead(30):a,b')
  })

  it('follows a card moved twice in a row, and falls back to the first move if the second fails', () => {
    const columns = [...base(), { count: 3, key: 'lost', rows: [], updatedAt: 5 }]
    const first = move({ confirmed: true })
    const second = move({ after: null, from: ['won'], id: 2, to: 'lost', value: 'lost' })
    expect(replay(columns, [first, second])).toStrictEqual([
      'lead(29):b',
      'won(12):x,y',
      'lost(4):a',
    ])
    expect(replay(columns, [first])).toStrictEqual(['lead(29):b', 'won(13):x,a,y', 'lost(3):'])
  })

  it('does not wait for a folded column that was never loaded', () => {
    const [lead] = fresh()
    if (!lead) throw new Error('fixture')
    const lost = { count: 8, key: 'lost', rows: [], updatedAt: 0 }
    const saved = move({ askedAt: 10, confirmed: true, to: 'lost', value: 'lost' })
    expect(replay([lead, lost], [saved])).toStrictEqual(['lead(29):b', 'lost(8):'])
  })

  it('places a card by the sort, after the ones it ties with', () => {
    const columns: TableBoardBaseColumn[] = [
      { count: 1, key: 'lead', rows: [row('a', 'lead', 50)], updatedAt: 5 },
      {
        count: 3,
        key: 'won',
        rows: [row('x', 'won', 90), row('y', 'won', 50), row('z', 'won', 10)],
        updatedAt: 5,
      },
    ]
    expect(replay(columns, [move()], { sorting: { dir: 'desc', key: 'amount' } })[1]).toBe(
      'won(4):x,y,a,z',
    )
  })

  it('reorders inside a column without changing its count', () => {
    const inside = move({ after: 'b', from: ['lead'], to: 'lead', value: 'lead' })
    expect(replay(base(), [inside])[0]).toBe('lead(30):b,a')
  })

  it('leaves out a moved card the new filters exclude', () => {
    const filtered = [
      { count: 0, key: 'lead', rows: [], updatedAt: 20 },
      { count: 1, key: 'won', rows: [row('x', 'won')], updatedAt: 20 },
    ]
    expect(replay(filtered, [move()], { scope: 'search:x' })).toStrictEqual([
      'lead(0):',
      'won(1):x',
    ])
  })

  it('keeps an unknown count unknown', () => {
    const columns = base()
    columns[1] = { count: null, key: 'won', rows: [], updatedAt: 0 }
    expect(replay(columns, [move()])).toStrictEqual(['lead(29):b', 'won(null):a'])
  })

  it('writes nested values without mutating', () => {
    const source = { id: 'a', stage: { id: 1, name: 'Lead' } }
    expect(withRowValue(source, 'stage.id', 2)).toStrictEqual({
      id: 'a',
      stage: { id: 2, name: 'Lead' },
    })
    expect(source.stage.id).toBe(1)
    expect(withRowValue(source, 'stage.id', 1)).toBe(source)
  })

  it('reads each of 10,000 loaded rows once per move, and once to start', () => {
    const columns = ['lead', 'won', 'lost'].map((key) => ({
      count: 3334,
      key,
      rows: Array.from({ length: 3334 }, (_, index) => row(`${key}-${index}`, key)),
      updatedAt: 5,
    }))
    const moves = Array.from({ length: 20 }, (_, index) =>
      move({
        after: null,
        id: index,
        rowIds: [`lead-${index}`],
        rows: [row(`lead-${index}`, 'lead')],
      }),
    )
    let reads = 0
    replayTableBoardMoves({
      columns,
      groupBy: 'stage',
      moves,
      rowId: (entry) => {
        reads += 1
        return rowId(entry)
      },
      scope: 'all',
      sorting: null,
    })
    expect(reads).toBeLessThanOrEqual((moves.length + 1) * 3 * 3334)
  })
})
