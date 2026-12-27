<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import { defaultRangeExtractor, useVirtualizer } from '@tanstack/vue-virtual'
import { computed, nextTick, onBeforeUnmount, useTemplateRef, watch } from 'vue'
import type { ComponentPublicInstance } from 'vue'

import { useUiToolsLocale } from '#ui-tools/i18n'

import { isNumber } from '../../../shared/utils/predicate'
import { resolveTextValue } from '../../../shared/utils/render'
import { useRowCountFormat } from '../../composables/use-row-count-format'
import { useTableInternals } from '../../composables/use-table-internals'
import {
  TABLE_BOARD_GEOMETRY,
  TABLE_BOARD_LOAD_MORE_THRESHOLD,
  TABLE_BOARD_OVERSCAN,
  TABLE_BOARD_SKELETON_CARDS,
  TABLE_BOARD_SLOT_CLASSES,
} from '../../constants/board'
import type { DataListBoardUi, TableBoardColumnState } from '../../types'
import { mergeDataListUiClass } from '../../utils'
import TableOverlayScrollbars from '../table/table-overlay-scrollbars.vue'
import OverlayInsetSpacer from '../utils/overlay-inset-spacer.vue'
import BoardCard from './board-card.vue'
import BoardContent from './board-content'
import BoardMark from './board-mark.vue'
import { labelOf, useBoardMoving } from './board-moving'
import BoardSkeleton from './board-skeleton.vue'

const props = defineProps<{
  column: TableBoardColumnState
  instructionsId: string
  /** No column of the board has a card: only its name shows, and the board says the rest. */
  bare?: boolean
  ui?: DataListBoardUi
}>()

const internals = useTableInternals()
const moving = useBoardMoving()
const { t } = useUiToolsLocale()
const formatRowCount = useRowCountFormat()
const { board } = moving

const options = computed(() => internals.schema.value.board)
const label = computed(() => labelOf(props.column.label))
/** Below `md` one column fills the screen, so none is folded. */
const folded = computed(() => props.column.collapsed && !board.isMobile.value && !props.bare)
const rows = computed(() => props.column.rows)
const rowIds = computed(() => rows.value.map(board.rowId))
/** Something the reader asked for hides cards here, not only columns. */
const filtered = computed(
  () =>
    internals.filters.hasActiveSearch.value ||
    internals.filters.activeUiFilters.value.some((rule) => board.hidesCards(rule.key)),
)
const count = computed(() =>
  props.column.count === null
    ? ''
    : formatRowCount(props.column.count, { isCapped: !props.column.countExact }),
)
const overLimit = computed(
  () => isNumber(props.column.limit) && (props.column.count ?? 0) > props.column.limit,
)

/* ── cards being held over it ────────────────────────────────── */
const aimed = computed(() => moving.target.value?.key === props.column.key)
const refusal = computed(() => (moving.heldBy.value ? moving.refusalOf(props.column.key) : null))
/** Dropping here would change something. */
const receives = computed(
  () =>
    aimed.value &&
    refusal.value === null &&
    !board.isSamePlace(
      [...board.heldRowIds.value],
      props.column.key,
      moving.target.value?.after ?? null,
    ),
)

/* ── a column without cards ──────────────────────────────────── */
const emptyText = computed(() => {
  if (props.column.error) return t('table.board.loadError')
  if (receives.value) return t('table.board.dropHere')
  return filtered.value
    ? t('table.board.emptyFiltered')
    : resolveTextValue(props.column.empty, t('table.board.empty'))
})

/* ── the cards on screen ─────────────────────────────────────── */
const rootElement = useTemplateRef<HTMLElement>('rootElement')
const scrollElement = useTemplateRef<HTMLElement>('scrollElement')
const tabRowId = computed(() => {
  const current = moving.currentRowId.value
  return current !== null && rowIds.value.includes(current) ? current : (rowIds.value[0] ?? null)
})
/** Cards that stay rendered out of view: one being dragged, and the one that has the focus. */
const pinned = computed(() =>
  rowIds.value.flatMap((id, index) =>
    board.heldRowIds.value.has(id) || id === moving.currentRowId.value ? [index] : [],
  ),
)
const virtualizer = useVirtualizer(
  computed(() => {
    const keep = pinned.value
    return {
      count: rows.value.length,
      estimateSize: () => TABLE_BOARD_GEOMETRY.estimatedCard,
      getItemKey: (index: number) => rowIds.value[index] ?? index,
      getScrollElement: () => scrollElement.value,
      measureElement: (element: Element) => element.getBoundingClientRect().height,
      overscan: TABLE_BOARD_OVERSCAN,
      rangeExtractor: (range: Parameters<typeof defaultRangeExtractor>[0]) => {
        const indexes = defaultRangeExtractor(range)
        return keep.length
          ? [...new Set([...indexes, ...keep])].sort((left, right) => left - right)
          : indexes
      },
    }
  }),
)
const cards = computed(() =>
  virtualizer.value.getVirtualItems().flatMap((item) => {
    const row = rows.value[item.index]
    const rowId = rowIds.value[item.index]
    return row && rowId !== undefined ? [{ index: item.index, row, rowId, start: item.start }] : []
  }),
)
const height = computed(() => virtualizer.value.getTotalSize())

function measure(component: Element | ComponentPublicInstance | null) {
  const element = component instanceof Element ? component : component?.$el
  if (!(element instanceof HTMLElement)) return
  if (element.isConnected) {
    virtualizer.value.measureElement(element)
    return
  }
  /* The first cards of a column are handed over before their list is in the page. */
  void nextTick(() => {
    if (element.isConnected) virtualizer.value.measureElement(element)
  })
}

/** Where the line between two cards goes, in px from the first card; `null` for no line. */
const line = computed(() => {
  if (!receives.value || !board.isManualOrder.value || folded.value) return null
  const after = moving.target.value?.after ?? null
  if (after === null) return 0
  const place = virtualizer.value.measurementsCache[rowIds.value.indexOf(after)]
  return place ? place.end - TABLE_BOARD_GEOMETRY.cardGap / 2 : null
})

const lastIndex = computed(() =>
  virtualizer.value.getVirtualItems().reduce((last, item) => Math.max(last, item.index), -1),
)
watch(
  () =>
    props.column.hasNextPage &&
    !props.column.isFetching &&
    !props.column.error &&
    lastIndex.value >= 0 &&
    lastIndex.value >= rows.value.length - TABLE_BOARD_LOAD_MORE_THRESHOLD,
  (due) => {
    if (due) board.loadMore(props.column.key)
  },
  { immediate: true },
)

/* ── bringing cards into view ────────────────────────────────── */
watch(
  moving.focusRequest,
  async (request) => {
    if (!request) return
    const index = rowIds.value.indexOf(request.rowId)
    if (index === -1 || folded.value) return
    moving.focusRequest.value = null
    virtualizer.value.scrollToIndex(index, { align: 'auto' })
    await nextTick()
    rootElement.value
      ?.querySelector<HTMLElement>(`[data-row-id="${CSS.escape(request.rowId)}"] > article`)
      ?.focus({ preventScroll: true })
    rootElement.value?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  },
  { flush: 'post' },
)
watch(moving.target, (target) => {
  if (moving.heldBy.value !== 'keyboard' || target?.key !== props.column.key) return
  rootElement.value?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  const index = target.after === null ? 0 : rowIds.value.indexOf(target.after)
  if (rows.value.length) virtualizer.value.scrollToIndex(Math.max(0, index), { align: 'auto' })
})
/** A new search or sort starts every column from its top. */
watch(
  () => [
    JSON.stringify(internals.tableColumns.sortingState.value),
    JSON.stringify(internals.queryState.filters.value),
  ],
  () => scrollElement.value?.scrollTo({ top: 0 }),
)

/* ── drop target ─────────────────────────────────────────────── */
let detach: (() => void) | undefined
watch(
  [moving.drag, rootElement, scrollElement],
  ([drag, element, scroll]) => {
    detach?.()
    detach =
      drag && element
        ? drag.attachColumn({ element, key: props.column.key, moving, scroll })
        : undefined
  },
  { flush: 'post', immediate: true },
)
onBeforeUnmount(() => detach?.())

function css(slot: keyof DataListBoardUi, extra = '') {
  return mergeDataListUiClass(
    `${TABLE_BOARD_SLOT_CLASSES[slot]} ${extra}`,
    undefined,
    props.ui?.[slot],
  )
}

function fold(collapsed: boolean) {
  board.setCollapsed(props.column.key, collapsed)
}

function create() {
  options.value?.onCreate?.({
    context: internals.queryContent.contextData.value,
    value: props.column.value,
  })
}
</script>

<template>
  <section
    ref="rootElement"
    :class="css('column')"
    :aria-label="count ? `${label}, ${count}` : label"
    :data-column="column.key"
    :data-bare="bare || undefined"
    :data-collapsed="(bare ? column.collapsed : folded) || undefined"
    :data-receives="receives || undefined"
    :data-refuses="refusal !== null || undefined"
  >
    <button
      v-if="folded"
      type="button"
      :class="css('rail')"
      :aria-label="t('table.board.expand', { label })"
      :title="t('table.board.expand', { label })"
      aria-expanded="false"
      @click="fold(false)"
    >
      <BoardMark :column="column" :dot-class="css('dot')" />
      <span v-if="count" :class="css('count')" :data-over-limit="overLimit || undefined">
        {{ count }}
      </span>
      <span :class="css('title', '[writing-mode:vertical-rl]')">{{ label }}</span>
    </button>

    <template v-else>
      <header :class="css('header')">
        <div class="flex min-w-0 flex-1 items-center gap-2">
          <BoardMark :column="column" :dot-class="css('dot')" />
          <h3 :class="css('title')" :title="label">{{ label }}</h3>
          <span v-if="count" :class="css('count')" :data-over-limit="overLimit || undefined">
            {{ count }}<template v-if="column.limit !== undefined"> / {{ column.limit }}</template>
          </span>
        </div>
        <span
          v-if="refusal"
          class="nut-dl-board__refusal min-w-0 shrink-0 truncate text-[12px] font-medium text-error"
        >
          {{ refusal }}
        </span>
        <template v-else>
          <span v-if="options?.summary && !column.isLoading && !bare" :class="css('summary')">
            <BoardContent
              :render="
                () =>
                  options?.summary?.({
                    count: column.count,
                    data: column.data,
                    rows: column.rows,
                    value: column.value,
                  })
              "
            />
          </span>
          <div class="nut-dl-board__tools flex shrink-0 items-center">
            <UButton
              v-if="!board.isMobile.value && !bare"
              color="neutral"
              variant="ghost"
              size="xs"
              square
              icon="i-lucide-fold-horizontal"
              class="nut-dl-board__fold text-muted hover:text-default"
              :aria-label="t('table.board.collapse', { label })"
              :title="t('table.board.collapse', { label })"
              aria-expanded="true"
              @click="fold(true)"
            />
            <UButton
              v-if="options?.onCreate"
              color="neutral"
              variant="ghost"
              size="xs"
              square
              icon="i-lucide-plus"
              class="text-muted hover:text-default max-md:size-11"
              :aria-label="t('table.board.create', { label })"
              :title="t('table.board.create', { label })"
              @click="create"
            />
          </div>
        </template>
      </header>

      <div v-if="!bare" ref="scrollElement" :class="css('body')">
        <div v-if="column.isLoading" class="grid gap-2" aria-hidden="true">
          <BoardSkeleton
            v-for="index in TABLE_BOARD_SKELETON_CARDS"
            :key="index"
            :style="{ '--nut-dl-i': index }"
          />
        </div>
        <div
          v-else-if="!rows.length"
          :class="css('empty')"
          :role="column.error ? 'alert' : undefined"
          :data-receives="receives || undefined"
        >
          <span>{{ emptyText }}</span>
          <button
            v-if="column.error"
            type="button"
            class="font-semibold text-highlighted underline underline-offset-2"
            @click="board.retryColumn(column.key)"
          >
            {{ t('table.board.retry') }}
          </button>
        </div>
        <template v-else>
          <div
            class="nut-dl-board__cards relative"
            role="list"
            :aria-label="label"
            :data-settling="moving.settling.value || undefined"
            :style="{ height: `${height}px` }"
          >
            <BoardCard
              v-for="card in cards"
              :key="card.rowId"
              :ref="measure"
              class="absolute inset-x-0 top-0"
              :row="card.row"
              :row-id="card.rowId"
              :index="card.index"
              :tab-stop="card.rowId === tabRowId"
              :instructions-id="instructionsId"
              :ui="ui"
              :style="{ transform: `translateY(${card.start}px)` }"
            />
            <span
              v-if="line !== null"
              class="nut-dl-board__line pointer-events-none absolute inset-x-0 top-0 z-[3] -mt-px h-0.5 rounded-full bg-primary"
              :style="{ transform: `translateY(${line}px)` }"
              aria-hidden="true"
            />
          </div>
          <BoardSkeleton v-if="column.isLoadingMore" aria-hidden="true" />
          <p
            v-else-if="column.error"
            class="flex flex-wrap items-center gap-x-1.5 px-1.5 py-2.5 text-[13px] text-muted"
            role="alert"
          >
            <span>{{ t('table.board.loadError') }}</span>
            <button
              type="button"
              class="font-semibold text-highlighted underline underline-offset-2"
              @click="board.retryColumn(column.key)"
            >
              {{ t('table.board.retry') }}
            </button>
          </p>
        </template>
        <OverlayInsetSpacer />
      </div>
      <div
        v-if="!bare"
        class="nut-dl-board__bars pointer-events-none absolute inset-x-0 top-9 bottom-0"
      >
        <TableOverlayScrollbars :target="scrollElement" />
      </div>
    </template>
  </section>
</template>
