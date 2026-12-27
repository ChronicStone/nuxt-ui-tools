<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId, useTemplateRef, watch } from 'vue'

import { useUiToolsLocale } from '#ui-tools/i18n'

import { useDataListOverlayInset } from '../../composables/use-data-list-overlay-inset'
import { useRowCountFormat } from '../../composables/use-row-count-format'
import { useTableInternals } from '../../composables/use-table-internals'
import { TABLE_BOARD_GEOMETRY, TABLE_BOARD_SLOT_CLASSES } from '../../constants/board'
import type { DataListBoardUi, DataListControlSize, TableBoardColumnState } from '../../types'
import { mergeDataListUiClass } from '../../utils'
import DataListErrorState from '../data-list/data-list-error-state.vue'
import ProgressLine from '../layout/progress-line.vue'
import TableEmptyState from '../table/table-empty-state.vue'
import TableOverlayScrollbars from '../table/table-overlay-scrollbars.vue'
import BoardColumn from './board-column.vue'
import BoardEmptyArt from './board-empty-art.vue'
import BoardMark from './board-mark.vue'
import { labelOf, provideBoardMoving } from './board-moving'

const props = defineProps<{
  height?: string
  size?: DataListControlSize
  fill?: boolean
  ui?: DataListBoardUi
}>()

const internals = useTableInternals()
const moving = provideBoardMoving()
const overlayInset = useDataListOverlayInset()
const { t } = useUiToolsLocale()
const formatRowCount = useRowCountFormat()
const { board } = moving
const instructionsId = useId()

/**
 * A phone shows columns in full. While the bar shows the filter on them, one it leaves out is only
 * offered by « Move to »; without that filter every column has its tab.
 */
const columns = computed(() =>
  board.columns.value.filter(
    (column) => !column.filteredOut || !board.isMobile.value || board.replacesFilter.value,
  ),
)
const status = computed(() => internals.queryContent.status.value)
const error = computed(() => internals.queryContent.error.value)
/**
 * Every column has answered and none has a card. Their names stay where they are, so a search that
 * finds nothing does not take the board away, and the message is said once under them. A column the
 * hidden filter leaves out may hold some while its count is unknown: it stays there to be opened.
 */
const empty = computed(
  () =>
    !status.value.isBooting &&
    !status.value.isPending &&
    columns.value.every(
      (column) =>
        (column.count ?? (column.filteredOut && !board.replacesFilter.value ? 0 : null)) === 0 &&
        !column.isLoading &&
        !column.error,
    ),
)

/** The line on top answers a refresh or a new search, never the quiet reload after a move. */
const refreshing = ref<boolean>(false)
watch(internals.queryContent.refreshes, () => (refreshing.value = true))
watch(
  () => status.value.isFetching,
  (fetching) => {
    if (!fetching) refreshing.value = false
  },
)
const replacing = computed(() => status.value.isReplacing)

/* ── dragging ────────────────────────────────────────────────── */
const columnsElement = useTemplateRef<HTMLElement>('columnsElement')
let mounted = false
let detach: (() => void) | undefined
async function loadDrag() {
  if (!mounted || moving.drag.value || !board.isMovable.value) return
  const drag = await import('./board-drag')
  if (mounted) moving.drag.value = drag
}
onMounted(() => {
  mounted = true
  void loadDrag()
})
watch(board.isMovable, () => void loadDrag())
watch(
  [moving.drag, columnsElement],
  ([drag, element]) => {
    detach?.()
    detach = drag && element ? drag.attachBoard({ element, moving }) : undefined
  },
  { flush: 'post' },
)
onBeforeUnmount(() => {
  mounted = false
  detach?.()
})

/* ── a phone: one column at a time ───────────────────────────── */
const tabsElement = useTemplateRef<HTMLElement>('tabsElement')
/** Space before the first column, in px; the stylesheet's `padding`. */
const PHONE_GUTTER = 12
const activeKey = ref<string | null>(null)
/** Where a phone starts: the first column the filter keeps. */
const firstColumn = computed(
  () => columns.value.find((column) => !column.filteredOut) ?? columns.value[0],
)
const shownKey = computed(() =>
  columns.value.some((column) => column.key === activeKey.value)
    ? activeKey.value
    : (firstColumn.value?.key ?? null),
)
/** The bar watches the columns it was given: a new or a lost one changes what there is to scroll. */
const scrollbars = useTemplateRef<InstanceType<typeof TableOverlayScrollbars>>('scrollbars')
watch(
  () => columns.value.length,
  () => scrollbars.value?.measure(),
  { flush: 'post' },
)
function columnElement(key: string) {
  return columnsElement.value?.querySelector<HTMLElement>(`[data-column="${CSS.escape(key)}"]`)
}
function showColumn(key: string) {
  const element = columnElement(key)
  const strip = columnsElement.value
  if (!element || !strip) return
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  strip.scrollTo({
    behavior: reduced ? 'auto' : 'smooth',
    left: element.offsetLeft - PHONE_GUTTER,
  })
}
watch(
  () => (board.isMobile.value && columnsElement.value ? firstColumn.value?.key : undefined),
  (key) => {
    const element = key !== undefined && activeKey.value === null ? columnElement(key) : null
    if (element) columnsElement.value?.scrollTo({ left: element.offsetLeft - PHONE_GUTTER })
  },
  { flush: 'post' },
)
function onScroll() {
  const strip = columnsElement.value
  if (!board.isMobile.value || !strip) return
  const middle = strip.scrollLeft + strip.clientWidth / 2
  const centred = columns.value.find((column) => {
    const element = columnElement(column.key)
    return element && element.offsetLeft + element.offsetWidth >= middle
  })
  if (centred) activeKey.value = centred.key
}
watch(
  () => (board.isMobile.value ? shownKey.value : null),
  (key) => {
    if (key === null) return
    board.visit(key)
    const tab = tabsElement.value?.querySelector<HTMLElement>(`[data-tab="${CSS.escape(key)}"]`)
    const tabs = tabsElement.value
    if (tab && tabs) {
      tabs.scrollTo({ left: tab.offsetLeft - (tabs.clientWidth - tab.offsetWidth) / 2 })
    }
  },
  { flush: 'post', immediate: true },
)

const rootStyle = computed(() => ({
  '--nut-dl-board-column': `${TABLE_BOARD_GEOMETRY.column}px`,
  '--nut-dl-board-column-max': `${TABLE_BOARD_GEOMETRY.columnMax}px`,
  '--nut-dl-board-rail': `${TABLE_BOARD_GEOMETRY.rail}px`,
  height: props.fill ? undefined : (props.height ?? 'min(70dvh, 44rem)'),
}))
const hintStyle = computed(() => ({
  bottom: `${Math.max(20, (overlayInset?.bottom.value ?? 0) + 8)}px`,
}))

function css(slot: keyof DataListBoardUi, extra = '') {
  return mergeDataListUiClass(
    `${TABLE_BOARD_SLOT_CLASSES[slot]} ${extra}`,
    undefined,
    props.ui?.[slot],
  )
}
function isOverLimit(column: TableBoardColumnState) {
  return column.limit !== undefined && (column.count ?? 0) > column.limit
}
function countOf(column: TableBoardColumnState) {
  if (column.count === null) return ''
  const count = formatRowCount(column.count, { isCapped: !column.countExact })
  return column.limit === undefined ? count : `${count} / ${column.limit}`
}
function refresh() {
  void internals.queryContent.refreshData()()
}
</script>

<template>
  <div
    :class="css('root', fill ? 'h-full' : '')"
    :style="rootStyle"
    :data-holding="moving.heldBy.value ?? undefined"
    :data-replacing="replacing || undefined"
  >
    <slot v-if="error" name="error" :error="error" :retry="refresh">
      <DataListErrorState class="flex-1" :size="size" @retry="refresh" />
    </slot>
    <template v-else>
      <nav v-if="board.isMobile.value && !empty" ref="tabsElement" :class="css('tabs')">
        <button
          v-for="column in columns"
          :key="column.key"
          type="button"
          :class="css('tab')"
          :data-tab="column.key"
          :aria-current="column.key === shownKey ? 'true' : undefined"
          @click="showColumn(column.key)"
        >
          <BoardMark :column="column" :dot-class="css('dot')" />
          <span class="max-w-44 truncate">{{ labelOf(column.label) }}</span>
          <span
            v-if="countOf(column)"
            :class="css('count', 'font-normal')"
            :data-over-limit="isOverLimit(column) || undefined"
          >
            {{ countOf(column) }}
          </span>
        </button>
      </nav>

      <div
        ref="columnsElement"
        :class="css('columns')"
        :data-empty="empty || undefined"
        @scroll.passive="onScroll"
      >
        <BoardColumn
          v-for="column in columns"
          :key="column.key"
          :column="column"
          :instructions-id="instructionsId"
          :bare="empty"
          :ui="ui"
        />
      </div>
      <div v-if="empty" class="flex min-h-0 flex-1 flex-col overflow-y-auto pb-[14vh]">
        <slot name="empty">
          <TableEmptyState class="flex-1" :size="size">
            <template #art="{ filtered }"><BoardEmptyArt :filtered="filtered" /></template>
          </TableEmptyState>
        </slot>
      </div>
      <TableOverlayScrollbars
        v-if="!board.isMobile.value"
        ref="scrollbars"
        :target="columnsElement"
        horizontal-pinned
      />
    </template>

    <ProgressLine
      :active="refreshing || replacing"
      :restart-key="internals.queryContent.refreshes.value"
      class="absolute inset-x-0 top-0 z-10"
    />

    <div
      v-if="moving.heldBy.value === 'keyboard'"
      class="nut-dl-board__hint pointer-events-none absolute inset-x-0 z-50 flex justify-center px-4"
      :style="hintStyle"
      aria-hidden="true"
    >
      <div
        class="flex h-10 items-center gap-1.5 rounded-[10px] bg-inverted px-3.5 text-[12.5px] whitespace-nowrap text-inverted/75 shadow-[0_20px_50px_-18px_rgb(31_29_26/0.6)]"
      >
        <kbd>←</kbd><kbd>→</kbd><span>{{ t('table.board.keys.column') }}</span>
        <template v-if="board.isManualOrder.value">
          <kbd>↑</kbd><kbd>↓</kbd><span>{{ t('table.board.keys.position') }}</span>
        </template>
        <kbd>↵</kbd><span>{{ t('table.board.keys.drop') }}</span> <kbd>Esc</kbd
        ><span>{{ t('table.board.keys.cancel') }}</span>
      </div>
    </div>

    <p :id="instructionsId" class="sr-only">{{ t('table.board.announce.instructions') }}</p>
    <div class="sr-only" aria-live="assertive" role="status">{{ moving.announcement.value }}</div>
  </div>
</template>

<style>
.nut-dl-board {
  --nut-dl-board-hover: color-mix(in srgb, var(--ui-text) 6%, transparent);
  --nut-dl-board-selected: color-mix(in srgb, var(--ui-primary) 9%, var(--ui-bg));
}
.nut-dl-board__columns {
  overflow-anchor: none;
  scrollbar-width: none;
  transition: opacity 0.16s ease-out;
}
.nut-dl-board__columns::-webkit-scrollbar,
.nut-dl-board__body::-webkit-scrollbar,
.nut-dl-board__tabs::-webkit-scrollbar {
  display: none;
}
.nut-dl-board[data-replacing] .nut-dl-board__columns {
  opacity: 0.55;
  transition: opacity 0.2s ease-in 0.18s;
}
.nut-dl-board__body {
  overflow-anchor: none;
  overscroll-behavior-y: contain;
  scrollbar-width: none;
}
.nut-dl-board__column {
  flex: 1 0 var(--nut-dl-board-column);
  max-width: var(--nut-dl-board-column-max);
}
.nut-dl-board__column[data-collapsed] {
  flex: 0 0 var(--nut-dl-board-rail);
}
.nut-dl-board__columns[data-empty] {
  flex: none;
}
.nut-dl-board__column[data-bare][data-collapsed] {
  flex: 0 0 auto;
}
.nut-dl-board__column[data-receives] {
  background: var(--nut-dl-board-hover);
}
.nut-dl-board__column[data-refuses] .nut-dl-board__body,
.nut-dl-board__column[data-refuses] .nut-dl-board__rail {
  opacity: 0.45;
}
.nut-dl-board__count[data-over-limit] {
  color: var(--nut-dl-accent-ink, var(--ui-warning));
  font-weight: 600;
}
.nut-dl-board__cards[data-settling] .nut-dl-board__item {
  transition: transform 0.2s cubic-bezier(0.2, 0.8, 0.3, 1);
}
.nut-dl-board__card[data-movable='true'] {
  cursor: grab;
}
.nut-dl-board__card[data-selected='true'] {
  background: var(--nut-dl-board-selected);
  border-color: color-mix(in srgb, var(--ui-primary) 45%, var(--ui-border));
}
.nut-dl-board__card[data-held='pointer'] {
  opacity: 0.42;
}
.nut-dl-board__card[data-held='keyboard'] {
  outline: 2px solid var(--ui-primary);
  outline-offset: 1px;
}
.nut-dl-board__card[data-landed] {
  animation: nut-dl-board-landed 0.9s ease-out;
}
.nut-dl-board__line::before {
  position: absolute;
  top: -3px;
  left: -3px;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--ui-primary);
  content: '';
}
.nut-dl-board__saving {
  animation:
    nut-dl-board-spin 0.7s linear infinite,
    nut-dl-board-in 0.15s ease 0.4s both;
}
.nut-dl-board__hint kbd {
  min-width: 20px;
  padding: 0 5px;
  border-radius: 5px;
  background: rgb(255 255 255 / 0.14);
  color: var(--ui-text-inverted);
  font: 600 11.5px/20px inherit;
  text-align: center;
}
.nut-dl-board__hint span:not(:last-child) {
  margin-inline-end: 8px;
}
.nut-dl-board__select {
  opacity: 0;
}
.nut-dl-board__card:hover .nut-dl-board__select,
.nut-dl-board__card:focus-within .nut-dl-board__select,
.nut-dl-board__card[data-selecting='true'] .nut-dl-board__select {
  opacity: 1;
}
.nut-dl-board__select .nut-dl-select {
  background: var(--ui-bg);
}
.nut-dl-board__card[data-selected='true'] .nut-dl-board__select .nut-dl-select {
  background: var(--nut-dl-board-selected);
}
@media (hover: hover) {
  /* Out of the tab order too, until the card itself has the focus. */
  .nut-dl-board__card:not(:hover, :focus-within, [data-selecting='true']) .nut-dl-board__select,
  .nut-dl-board__card:not(:hover, :focus-within, :has([data-state='open'])) .nut-dl-board__actions {
    visibility: hidden;
  }
  .nut-dl-board__column:not(:hover, :focus-within) .nut-dl-board__fold {
    display: none;
  }
}
.nut-dl-board[data-holding] .nut-dl-board__actions,
.nut-dl-board[data-holding] .nut-dl-board__card[data-selected='false'] .nut-dl-board__select {
  visibility: hidden;
}
@media (max-width: 767px) {
  .nut-dl-board__columns {
    scroll-padding-inline: 12px;
    scroll-snap-type: x mandatory;
  }
  .nut-dl-board[data-holding] .nut-dl-board__columns {
    scroll-snap-type: none;
  }
  .nut-dl-board__column {
    flex: 0 0 calc(100% - 20px);
    max-width: none;
    scroll-snap-align: start;
  }
  .nut-dl-board__columns[data-empty] {
    display: none;
  }
  /* The tabs above already name the column. */
  .nut-dl-board__header .nut-dl-board__dot,
  .nut-dl-board__header .nut-dl-board__mark,
  .nut-dl-board__header .nut-dl-board__label,
  .nut-dl-board__header .nut-dl-board__count {
    display: none;
  }
}

/* The copy under the pointer lives outside the board, in the drag library's own container. */
.nut-dl-board-preview {
  position: relative;
  padding: 4px;
}
.nut-dl-board-preview .nut-dl-board__card {
  animation: none;
  box-shadow: 0 10px 28px -8px rgb(31 29 26 / 0.35);
}
.dark .nut-dl-board-preview .nut-dl-board__card {
  border-color: var(--ui-border-accented);
  box-shadow: 0 12px 30px -6px #000;
}
.nut-dl-board-preview:not([data-count='1']) .nut-dl-board__card {
  box-shadow:
    5px 5px 0 -1px var(--ui-bg),
    5px 5px 0 0 var(--ui-border-accented),
    0 12px 28px -6px rgb(31 29 26 / 0.35);
}
.nut-dl-board-preview .nut-dl-board__select,
.nut-dl-board-preview .nut-dl-board__actions {
  display: none;
}
.nut-dl-board-preview__count {
  position: absolute;
  top: -4px;
  right: -2px;
  min-width: 22px;
  padding: 0 6px;
  border-radius: 11px;
  background: var(--ui-primary);
  color: var(--ui-text-inverted);
  font-size: 12px;
  font-weight: 600;
  line-height: 22px;
  text-align: center;
}
@keyframes nut-dl-board-landed {
  0%,
  40% {
    box-shadow: 0 0 0 3px color-mix(in srgb, var(--ui-primary) 30%, transparent);
  }
  100% {
    box-shadow: 0 0 0 3px transparent;
  }
}
@keyframes nut-dl-board-spin {
  to {
    transform: rotate(1turn);
  }
}
@keyframes nut-dl-board-in {
  from {
    opacity: 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  .nut-dl-board__cards[data-settling] .nut-dl-board__item,
  .nut-dl-board__columns {
    transition: none;
  }
  .nut-dl-board__card[data-landed] {
    animation: none;
  }
}
</style>
