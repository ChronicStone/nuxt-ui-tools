export type GrowableColumnSize = {
  id: string
  size: number
  maxSize?: number
}

/**
 * Shares spare body width between growable columns, in proportion to their size,
 * without ever growing a column past its `maxSize`. Width a capped column cannot
 * take is shared again between the columns that still have room, so those end up
 * proportionally sized. When every column is capped the rest is left unshared.
 */
export function distributeSpareWidth(options: {
  columns: GrowableColumnSize[]
  spare: number
}): Map<string, number> {
  const widths = new Map(options.columns.map((column) => [column.id, column.size]))
  const roomOf = (column: GrowableColumnSize) =>
    column.maxSize === undefined
      ? Number.POSITIVE_INFINITY
      : Math.max(0, column.maxSize - (widths.get(column.id) ?? column.size))
  let remaining = Math.max(0, Math.floor(options.spare))
  let open = options.columns.filter((column) => column.size > 0 && roomOf(column) > 0)

  // A round either hands out everything left or fills at least one column, so this ends.
  while (remaining > 0 && open.length > 0) {
    const round = remaining
    const base = open.reduce((sum, column) => sum + column.size, 0)
    let offered = 0

    open.forEach((column, index) => {
      const offer =
        index === open.length - 1 ? round - offered : Math.floor((round * column.size) / base)
      const share = Math.min(offer, roomOf(column))
      widths.set(column.id, (widths.get(column.id) ?? column.size) + share)
      offered += offer
      remaining -= share
    })

    open = open.filter((column) => roomOf(column) > 0)
  }

  return widths
}
