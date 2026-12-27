import type { TableLayout } from '../types'

/** What the library knows of each layout: its icon and its name in the switch. */
export const TABLE_LAYOUTS = {
  board: { icon: 'i-lucide-square-kanban', labelKey: 'table.header.boardView' },
  grid: { icon: 'i-lucide-box', labelKey: 'table.header.gridView' },
  table: { icon: 'i-lucide-menu', labelKey: 'table.header.tableView' },
} as const satisfies Record<TableLayout, { icon: string; labelKey: string }>

/** Every layout, in the order the switch offers them. */
export const TABLE_LAYOUT_KEYS = ['table', 'grid', 'board'] as const satisfies TableLayout[]
