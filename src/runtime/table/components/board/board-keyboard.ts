import type { BoardMoving } from './board-moving'

const HOLD_KEYS = new Set([
  ' ',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'Enter',
  'Escape',
])

export interface BoardKeyboardOptions {
  moving: BoardMoving
  rowId: string
  /** What the reader pressed was this card itself, not one of its controls. */
  onCard: boolean
  canPickUp: boolean
  t: (key: string, options?: Record<string, string | number>) => string
}

/** Everything the keyboard does on a card: walk the board, select, pick up, place, drop. */
export function handleBoardKey(event: KeyboardEvent, options: BoardKeyboardOptions) {
  if (event.altKey || event.ctrlKey || event.metaKey) return
  if (options.moving.heldBy.value === 'keyboard') return placeHeldCards(event, options)
  if (!options.onCard) return

  const { moving, rowId } = options
  if (event.key === ' ') {
    event.preventDefault()
    if (!options.canPickUp) return
    moving.pickUp(rowId, 'keyboard')
    const key = moving.board.columnOf(rowId)?.key
    if (key) moving.aim({ after: placeAbove(moving, key, rowId), key })
    return
  }
  if (event.key.startsWith('Arrow')) {
    const next = neighbour(moving, rowId, event.key)
    event.preventDefault()
    if (next) moving.focusCard(next)
  }
}

function placeHeldCards(event: KeyboardEvent, { moving, rowId, t }: BoardKeyboardOptions) {
  if (!HOLD_KEYS.has(event.key)) return
  event.preventDefault()
  event.stopPropagation()

  if (event.key === 'Escape') return moving.cancel()
  if (event.key === ' ' || event.key === 'Enter') {
    moving.drop()
    moving.focusCard(rowId)
    return
  }
  const aimed = moving.target.value
  if (!aimed) return

  if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
    if (!moving.board.isManualOrder.value) return
    const places = moving.placesIn(aimed.key)
    const from = aimed.after === null ? -1 : places.indexOf(aimed.after)
    const step = event.key === 'ArrowDown' ? 1 : -1
    const place = Math.max(-1, Math.min(places.length - 1, from + step))
    moving.aim({ after: places[place] ?? null, key: aimed.key })
    moving.announce(
      t('table.board.announce.overPosition', { position: place + 2, total: places.length + 1 }),
    )
    return
  }

  const columns = moving.board.columns.value
  const at = columns.findIndex((column) => column.key === aimed.key)
  const next = columns[at + (event.key === 'ArrowRight' ? 1 : -1)]
  if (!next) return
  moving.aim({ after: null, key: next.key })
  const refused = moving.refusalOf(next.key)
  if (refused) return moving.announceRefusal(next.key, refused)
  moving.announce(
    moving.board.isManualOrder.value
      ? t('table.board.announce.overColumn', { column: moving.columnLabel(next.key), position: 1 })
      : moving.columnLabel(next.key),
  )
}

function placeAbove(moving: BoardMoving, key: string, rowId: string) {
  if (!moving.board.isManualOrder.value) return null
  const rows = (moving.board.columnOf(rowId)?.rows ?? []).map(moving.board.rowId)
  const above = rows.slice(0, rows.indexOf(rowId))
  const places = new Set(moving.placesIn(key))
  return above.filter((id) => places.has(id)).at(-1) ?? null
}

/** The card an arrow key leads to: above, below, or at the same height in the next open column. */
function neighbour(moving: BoardMoving, rowId: string, key: string) {
  const { board } = moving
  const column = board.columnOf(rowId)
  if (!column) return undefined
  const index = moving.indexOf(rowId)
  if (key === 'ArrowUp' || key === 'ArrowDown') {
    const row = column.rows[index + (key === 'ArrowDown' ? 1 : -1)]
    return row && board.rowId(row)
  }
  const columns = board.openColumns.value.filter((candidate) => candidate.rows.length)
  const at = columns.findIndex((candidate) => candidate.key === column.key)
  const next = columns[at + (key === 'ArrowRight' ? 1 : -1)]
  const row = next?.rows[Math.min(index, next.rows.length - 1)]
  return row && board.rowId(row)
}
