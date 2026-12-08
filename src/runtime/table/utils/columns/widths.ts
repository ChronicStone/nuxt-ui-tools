export type GrowableColumnSize = {
  id: string
  size: number
  maxSize?: number
}

/**
 * Shares spare body width between growable columns, in proportion to their size,
 * without growing a column past its `maxSize`. Width a capped column cannot take
 * goes to the columns that still have room. When every column is capped, the rest
 * is shared as before so the table still fills its body.
 */
export function distributeSpareWidth(options: {
  columns: GrowableColumnSize[]
  spare: number
}): Map<string, number> {
  const widths = new Map(options.columns.map((column) => [column.id, column.size]))
  let remaining = Math.max(0, Math.floor(options.spare))
  let open = options.columns.filter((column) => roomOf(column, widths) > 0)

  while (remaining > 0 && open.length > 0) {
    const base = open.reduce((sum, column) => sum + column.size, 0)

    if (base <= 0) {
      break
    }

    const round = remaining
    let given = 0

    open.forEach((column, index) => {
      const wanted =
        index === open.length - 1 ? round - given : Math.floor((round * column.size) / base)
      const share = Math.min(wanted, roomOf(column, widths))
      widths.set(column.id, (widths.get(column.id) ?? column.size) + share)
      given += share
    })

    remaining -= given
    const next = open.filter((column) => roomOf(column, widths) > 0)

    if (given === 0 || next.length === open.length) {
      break
    }

    open = next
  }

  if (remaining > 0) {
    shareUncapped({ columns: options.columns, remaining, widths })
  }

  return widths
}

function roomOf(column: GrowableColumnSize, widths: Map<string, number>) {
  const current = widths.get(column.id) ?? column.size
  return column.maxSize === undefined
    ? Number.POSITIVE_INFINITY
    : Math.max(0, column.maxSize - current)
}

function shareUncapped(options: {
  columns: GrowableColumnSize[]
  remaining: number
  widths: Map<string, number>
}) {
  const open = options.columns.filter((column) => roomOf(column, options.widths) > 0)
  const targets = open.length > 0 ? open : options.columns
  const base = targets.reduce((sum, column) => sum + column.size, 0)

  if (base <= 0) {
    return
  }

  let given = 0
  targets.forEach((column, index) => {
    const share =
      index === targets.length - 1
        ? options.remaining - given
        : Math.floor((options.remaining * column.size) / base)
    options.widths.set(column.id, (options.widths.get(column.id) ?? column.size) + share)
    given += share
  })
}
