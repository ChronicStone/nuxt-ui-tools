import type { DataListBoardUi } from '../types'

/** Sizes of the board, in px. */
export const TABLE_BOARD_GEOMETRY = {
  /** Space under a card. */
  cardGap: 8,
  /** Narrowest a column gets. */
  column: 276,
  /** Widest it grows when the columns leave room. */
  columnMax: 344,
  /** Height a card is given until it has been measured. */
  estimatedCard: 98,
  rail: 44,
} as const

/** Cards rendered above and below the ones on screen. */
export const TABLE_BOARD_OVERSCAN = 6

/** Cards from the end of a column at which its next page is requested. */
export const TABLE_BOARD_LOAD_MORE_THRESHOLD = 6

/** Placeholder cards of a column's first load. */
export const TABLE_BOARD_SKELETON_CARDS = 3

/** How long a dropped card stays highlighted, in ms. */
export const TABLE_BOARD_LANDED_MS = 900

/** How long cards glide to a new place after a move, in ms. */
export const TABLE_BOARD_SETTLE_MS = 260

/**
 * The classes of every board slot. Columns have no box of their own: cards sit on the page and a
 * column only shows its shape while a card is held over it. The app's `ui.board.ui` is merged over
 * these.
 */
export const TABLE_BOARD_SLOT_CLASSES = {
  body: 'nut-dl-board__body min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-2 pt-1 pb-6 max-md:px-1',
  card: 'nut-dl-board__card group/card relative rounded-[10px] outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-primary',
  cardTitle:
    'nut-dl-board__title line-clamp-2 text-start text-[13px] leading-[1.25] font-medium text-highlighted',
  column:
    'nut-dl-board__column group/column relative flex min-h-0 min-w-0 flex-col rounded-t-xl transition-colors duration-150',
  // Below `md` the 4px a column keeps around its cards line them up with the page's margin.
  columns:
    'nut-dl-board__columns flex min-h-0 flex-1 gap-1 overflow-x-auto overflow-y-hidden px-3.5 pt-3 max-md:gap-2.5 max-md:px-3 max-md:pt-1',
  count: 'nut-dl-board__count shrink-0 text-[12.5px] whitespace-nowrap text-muted tabular-nums',
  details: 'nut-dl-board__details mt-0.5 block truncate text-[11.5px] leading-[1.3] text-muted',
  dot: 'nut-dl-board__dot size-2 shrink-0 rounded-full',
  // As tall as a card of two lines, so a column keeps its shape when its last card leaves.
  empty:
    'nut-dl-board__empty flex min-h-[88px] flex-wrap content-center items-center justify-center gap-x-1.5 rounded-[10px] border border-dashed border-accented px-4 text-center text-[12.5px] leading-[18px] text-muted transition-colors duration-150 data-receives:border-primary data-receives:text-highlighted',
  failure:
    'nut-dl-board__failure mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12px] text-error',
  footer: 'nut-dl-board__footer mt-2.5 flex min-w-0 items-center gap-2.5 text-[12px] text-muted',
  header: 'nut-dl-board__header flex h-9 shrink-0 items-center gap-2 pe-2 ps-3',
  leading:
    'nut-dl-board__leading flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-[7px] bg-elevated text-[10.5px] font-semibold text-muted empty:hidden',
  rail: 'nut-dl-board__rail flex h-full w-full flex-col items-center gap-2.5 rounded-xl py-3.5 outline-none transition-colors hover:bg-elevated focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary',
  root: 'nut-dl-board relative flex min-h-0 flex-col',
  summary: 'nut-dl-board__summary min-w-0 truncate text-[12px] text-muted tabular-nums',
  tab: 'nut-dl-board__tab flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-[13px] whitespace-nowrap text-muted ring ring-inset ring-default outline-none focus-visible:ring-2 focus-visible:ring-primary aria-[current=true]:bg-elevated aria-[current=true]:font-semibold aria-[current=true]:text-highlighted',
  tabs: 'nut-dl-board__tabs flex shrink-0 gap-1.5 overflow-x-auto px-4 pt-1 pb-2.5 [scrollbar-width:none]',
  title: 'nut-dl-board__label min-w-0 truncate text-[13px] font-semibold text-highlighted',
} as const satisfies Record<keyof DataListBoardUi, string>
