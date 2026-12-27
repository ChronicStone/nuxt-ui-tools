<script setup lang="ts">
/**
 * One card and the space under it. It is patched by key and re-renders only when its own props
 * change, so a board that scrolls or receives a move leaves the other cards alone.
 */
import ULink from '@nuxt/ui/components/Link.vue'
import { computed, h, onBeforeUnmount, useTemplateRef, watch } from 'vue'

import { useUiToolsLocale } from '#ui-tools/i18n'

import { isNullish } from '../../../shared/utils/predicate'
import { useTableInternals } from '../../composables/use-table-internals'
import { TABLE_BOARD_GEOMETRY, TABLE_BOARD_SLOT_CLASSES } from '../../constants/board'
import { TABLE_SUMMARY_DETAILS_SEPARATOR } from '../../constants/summary'
import type { DataListBoardUi, GenericObject } from '../../types'
import { hasVisibleTableRowActions, mergeDataListUiClass } from '../../utils'
import TableRowScopeProvider from '../actions/table-row-scope-provider.vue'
import TableRowActionsControl from '../table/table-row-actions-control.vue'
import TableSelectionControl from '../table/table-selection-control.vue'
import BoardContent from './board-content'
import { handleBoardKey } from './board-keyboard'
import { useBoardMoving } from './board-moving'
import type { BoardCardParams } from './board-moving'

const props = defineProps<{
  row: GenericObject
  rowId: string
  /** Its place in its column. */
  index: number
  /** The column's stop in the tab order. */
  tabStop: boolean
  /** The sentence that tells a screen reader how to move a card. */
  instructionsId: string
  ui?: DataListBoardUi
}>()

const internals = useTableInternals()
const moving = useBoardMoving()
const { t } = useUiToolsLocale()
const { board } = moving

const options = computed(() => internals.schema.value.board)
const card = computed(() => (options.value?.renderItem ? undefined : options.value?.card))
const selectable = computed(() => internals.selection.selectionEnabled.value)
const selected = computed(() => internals.selection.isRowSelected({ rowId: props.rowId }))
const selecting = computed(() => internals.selection.selectedCount.value > 0)
const held = computed(() => board.heldRowIds.value.has(props.rowId))
const pending = computed(() => board.pendingRowIds.value.has(props.rowId))
const failure = computed(() => board.failures.value.get(props.rowId))
const movable = computed(() => board.canPickUp(props.row))

const params = computed<BoardCardParams>(() => ({
  context: internals.queryContent.contextData.value,
  index: props.index,
  layout: 'board',
  pageContext: internals.queryContent.pageContextData.value,
  row: props.row,
  selection: {
    enabled: selectable.value,
    renderControl,
    selected: selected.value,
    toggle: (event) => toggleSelection(event ?? {}),
  },
  tableApi: internals.tableApi,
}))
const name = computed(() => moving.nameOf(props.row))
const title = computed(() => String(card.value?.title(params.value) ?? name.value))
const target = computed(() => card.value?.to?.(params.value))
const opens = computed(() => target.value !== undefined || Boolean(card.value?.onSelect))
/** Skips what a record has no value for, so a missing city leaves no stray separator. */
const details = computed(() =>
  (card.value?.details?.(params.value) ?? [])
    .filter((value) => value !== false && value !== '' && !isNullish(value))
    .join(TABLE_SUMMARY_DETAILS_SEPARATOR),
)
const hasActions = computed(
  () =>
    board.isMovable.value ||
    hasVisibleTableRowActions({
      context: params.value.context,
      layout: 'board',
      pageContext: params.value.pageContext,
      rows: [props.row],
      schema: internals.schema.value,
      tableApi: internals.tableApi,
    }),
)

function toggleSelection(event: { shiftKey?: boolean }) {
  internals.selection.toggleRowSelection({
    rowId: props.rowId,
    selected: !selected.value,
    shiftKey: event.shiftKey,
  })
}

function renderControl() {
  if (!selectable.value) return null
  return h(TableSelectionControl, {
    index: props.index,
    modelValue: selected.value,
    onToggle: toggleSelection,
    row: props.row,
  })
}

function css(slot: keyof DataListBoardUi, extra = '') {
  return mergeDataListUiClass(
    `${TABLE_BOARD_SLOT_CLASSES[slot]} ${extra}`,
    undefined,
    props.ui?.[slot],
  )
}

/* ── gestures ────────────────────────────────────────────────── */
const itemElement = useTemplateRef<HTMLElement>('itemElement')
const cardElement = useTemplateRef<HTMLElement>('cardElement')
let detach: (() => void) | undefined

watch(
  [moving.drag, itemElement, cardElement],
  ([drag, item, element]) => {
    detach?.()
    detach =
      drag && item && element
        ? drag.attachCard({
            canDrag: () => movable.value,
            card: element,
            item,
            moving,
            rowId: () => props.rowId,
          })
        : undefined
  },
  { flush: 'post', immediate: true },
)
onBeforeUnmount(() => detach?.())

function onKeydown(event: KeyboardEvent) {
  const onCard = event.target === event.currentTarget
  if (onCard && event.key === 'x' && selectable.value && !moving.heldBy.value) {
    toggleSelection(event)
    return
  }
  if (onCard && event.key === 'Enter' && opens.value && !moving.heldBy.value) {
    cardElement.value?.querySelector<HTMLElement>('.nut-dl-board__open')?.click()
    return
  }
  handleBoardKey(event, { canPickUp: movable.value, moving, onCard, rowId: props.rowId, t })
}

/** Clicking elsewhere while cards are held from the keyboard puts them back. */
function onFocusout(event: FocusEvent) {
  if (moving.heldBy.value !== 'keyboard' || !document.hasFocus()) return
  const next = event.relatedTarget
  if (!(next instanceof Node && cardElement.value?.contains(next))) moving.cancel()
}
</script>

<template>
  <div
    ref="itemElement"
    class="nut-dl-board__item"
    role="listitem"
    :data-index="index"
    :data-row-id="rowId"
    :style="{ paddingBottom: `${TABLE_BOARD_GEOMETRY.cardGap}px` }"
  >
    <article
      ref="cardElement"
      :class="
        css(
          'card',
          card || !options?.renderItem
            ? 'border border-default bg-default px-3 pt-[11px] pb-2.5 hover:border-accented'
            : '',
        )
      "
      :tabindex="tabStop ? 0 : -1"
      :aria-label="name"
      :aria-describedby="movable ? instructionsId : undefined"
      :aria-busy="pending || undefined"
      :data-movable="movable"
      :data-held="held ? moving.heldBy.value : undefined"
      :data-selected="selectable ? selected : undefined"
      :data-selecting="selecting"
      :data-landed="moving.landed.value.has(rowId) || undefined"
      :data-failed="Boolean(failure) || undefined"
      @keydown="onKeydown"
      @focusin="moving.currentRowId.value = rowId"
      @focusout="onFocusout"
    >
      <TableRowScopeProvider :scope="params">
        <BoardContent v-if="options?.renderItem" :render="() => options?.renderItem?.(params)" />
        <template v-else>
          <div class="flex min-w-0 items-start gap-2.5">
            <span v-if="card?.leading" :class="css('leading')">
              <BoardContent :render="() => card?.leading?.(params)" />
            </span>
            <div class="min-w-0 flex-1">
              <ULink
                v-if="opens"
                as="button"
                :to="target"
                raw
                tabindex="-1"
                draggable="false"
                :class="
                  css(
                    'cardTitle',
                    `nut-dl-board__open outline-none ${hasActions ? 'pe-6' : ''} after:absolute after:inset-0 after:content-['']`,
                  )
                "
                :title="title"
                @click="card?.onSelect?.(params)"
              >
                {{ title }}
              </ULink>
              <span v-else :class="css('cardTitle', hasActions ? 'pe-6' : '')" :title="title">{{
                title
              }}</span>
              <span v-if="details" :class="css('details')">{{ details }}</span>
              <div v-if="card?.status" class="mt-1.5 flex empty:hidden">
                <BoardContent :render="() => card?.status?.(params)" />
              </div>
              <div v-if="card?.footer" :class="css('footer')">
                <BoardContent :render="() => card?.footer?.(params)" />
              </div>
            </div>
          </div>

          <div
            v-if="selectable"
            class="nut-dl-board__select absolute z-[1] grid size-10 place-items-center"
            :class="card?.leading ? 'top-[5px] left-1.5' : 'top-0 right-7'"
          >
            <TableSelectionControl
              class="size-7 justify-center rounded-[7px]"
              :model-value="selected"
              :row="row"
              :index="index"
              @toggle="toggleSelection"
            />
          </div>
          <div
            v-if="hasActions && !pending"
            class="nut-dl-board__actions absolute top-1.5 right-1.5 z-[1] max-md:top-0 max-md:right-0"
          >
            <TableRowActionsControl />
          </div>
        </template>

        <span
          v-if="pending"
          class="nut-dl-board__saving nut-dl-spinner absolute top-3 right-3 size-3.5 rounded-full border-2 border-accented border-t-primary"
          role="img"
          :aria-label="t('table.board.saving')"
        />
        <p v-if="failure" :class="css('failure', 'relative z-[1]')" role="alert">
          <span>{{ t('table.board.notSaved') }}</span>
          <button
            type="button"
            class="font-semibold text-highlighted underline underline-offset-2"
            @click.stop="moving.retry(rowId)"
          >
            {{ t('table.board.retry') }}
          </button>
        </p>
      </TableRowScopeProvider>
    </article>
  </div>
</template>
