<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UDropdownMenu from '@nuxt/ui/components/DropdownMenu.vue'
import { useElementSize, useResizeObserver } from '@vueuse/core'
import { computed, nextTick, onBeforeUnmount, ref, useTemplateRef, watch, watchEffect } from 'vue'

import { useUiToolsLocale } from '#ui-tools/i18n'

import { isString, isNullish } from '../../../shared/utils/predicate'
import { useDataListBreakpoint } from '../../composables/use-data-list-breakpoint'
import { useDataListOverlayInset } from '../../composables/use-data-list-overlay-inset'
import { useDataListUi } from '../../composables/use-data-list-ui'
import { useRowCountFormat } from '../../composables/use-row-count-format'
import type { TableActionController } from '../../composables/use-table-actions'
import { useTableInternals } from '../../composables/use-table-internals'
import type {
  DataListButtonProps,
  DataListControlSize,
  DataListSelectionActionsProps,
  DataListSelectionActionsUi,
  GenericObject,
  TableActionSlotProps,
  TableApi,
  TableRuntimeRecord,
} from '../../types'
import { mergeDataListProps, mergeDataListUiClass } from '../../utils'
import { resolveTableActionLabel } from '../../utils/actions'
import BoardMoveMark from '../board/board-move-mark.vue'
import { useBoardMoveMenu } from '../board/board-move-menu'
import BoardMoveState from '../board/board-move-state.vue'
import DataListSelectionSheet from './data-list-selection-sheet.vue'

const props = withDefaults(
  defineProps<{
    size?: DataListControlSize
    /** `absolute` docks the bar inside the nearest positioned ancestor; `fixed` pins it to the viewport. */
    position?: 'absolute' | 'fixed'
    /** Number of actions the desktop bar renders inline before the overflow menu. Below `md` every action opens from a sheet. */
    maxVisible?: number
    /** Shows the selection / all-results scope switch when the schema allows an `all` scope. */
    scope?: boolean
    ui?: DataListSelectionActionsUi
    props?: DataListSelectionActionsProps
  }>(),
  { maxVisible: undefined, position: 'absolute', scope: true },
)
const internals = useTableInternals()
const dataListUi = useDataListUi()
const { isMobile } = useDataListBreakpoint()
const { t } = useUiToolsLocale()
const formatRowCount = useRowCountFormat()
const config = computed(() => dataListUi.ui.value.selectionActions)
const size = computed(() => props.size ?? config.value?.size ?? 'sm')
const ui = computed<DataListSelectionActionsUi>(() => ({ ...config.value?.ui, ...props.ui }))
const controlProps = computed<DataListSelectionActionsProps>(() =>
  mergeDataListProps(config.value?.props, props.props),
)
const actionProps = computed(() =>
  mergeDataListProps<DataListButtonProps>(
    { color: 'neutral', size: size.value, variant: 'ghost' },
    controlProps.value.action,
  ),
)
const overflowProps = computed(() =>
  mergeDataListProps<DataListButtonProps>(
    {
      color: 'neutral',
      icon: 'i-lucide-ellipsis-vertical',
      size: size.value,
      square: true,
      variant: 'ghost',
    },
    controlProps.value.overflow,
  ),
)
const dismissProps = computed(() =>
  mergeDataListProps<DataListButtonProps>(
    { color: 'neutral', icon: 'i-lucide-x', size: size.value, square: true, variant: 'ghost' },
    controlProps.value.dismiss,
  ),
)

const actions = computed(() => internals.actions.bulkActions.value)
/** On a board, the selection can change column from here too. It never reaches cards not loaded. */
const move = useBoardMoveMenu({
  onMoved: () => internals.selection.clearSelection(),
  rowIds: () => internals.selection.selectedKeys.value,
})
const movable = computed(() => move.available.value && bulkScope.value === 'selection')
const shown = computed(() => selectedCount.value > 0 && (actions.value.length > 0 || movable.value))
const selectedCount = computed(() => internals.selection.selectedCount.value)
const matchingCount = computed(() => internals.pagination.rowCount.value)
/** `10,000+` when the server capped its count: "all results" never claims fewer rows than match. */
const formattedMatching = computed(() =>
  formatRowCount(matchingCount.value ?? 0, internals.pagination.countFlags.value),
)
const scopeEnabled = computed(
  () =>
    props.scope &&
    actions.value.length > 0 &&
    internals.schema.value.selection?.scope !== 'page' &&
    !isNullish(matchingCount.value) &&
    matchingCount.value > 0,
)
const bulkScope = computed(() => internals.selection.bulkScope.value)
const maxVisible = computed(() => props.maxVisible ?? 3)
const placement = computed(() => {
  if (props.position === 'fixed')
    return isMobile.value
      ? 'fixed inset-x-0 bottom-[calc(12px+env(safe-area-inset-bottom))]'
      : 'fixed inset-x-0 bottom-4'
  return isMobile.value ? 'absolute inset-x-0 bottom-3' : 'absolute inset-x-0 bottom-[22px]'
})
const fitted = ref<number>(Number.POSITIVE_INFINITY)
const visibleCount = computed(() => Math.min(maxVisible.value, fitted.value))
const visibleActions = computed(() => actions.value.slice(0, visibleCount.value))
const overflowActions = computed(() => actions.value.slice(visibleCount.value))
const rootElement = useTemplateRef<HTMLElement>('rootElement')
const actionsElement = useTemplateRef<HTMLElement>('actionsElement')
let fitting = 0
const overflowItems = computed(() =>
  overflowActions.value.map((action) => ({
    disabled: action.state.disabled,
    icon: isString(action.definition.icon) ? action.definition.icon : undefined,
    label: resolveTableActionLabel(action.definition.label) ?? action.definition.key,
    onSelect: () => action.execute(),
  })),
)
const { selection } = internals.tableApi

type TableActionSlot = TableActionSlotProps<GenericObject, TableRuntimeRecord, TableRuntimeRecord>

defineSlots<{
  default?: (props: {
    actions: TableActionController[]
    selectedCount: number
    selection: TableApi['selection']
    clearSelection: () => void
  }) => import('vue').VNodeChild
  action?: (props: TableActionSlot) => import('vue').VNodeChild
}>()

function formatCount(value: number) {
  return formatRowCount(value)
}

function clearSelection() {
  internals.selection.clearSelection()
}

function overflowing() {
  const strip = actionsElement.value

  return Boolean(strip && strip.scrollWidth > strip.clientWidth + 1)
}

async function fit() {
  const run = ++fitting

  fitted.value = Number.POSITIVE_INFINITY
  await nextTick()

  while (run === fitting && visibleCount.value > 0 && overflowing()) {
    fitted.value = visibleCount.value - 1
    await nextTick()
  }
}

watch(
  () => [
    selectedCount.value > 0,
    isMobile.value,
    maxVisible.value,
    movable.value,
    actions.value.map((action) => resolveTableActionLabel(action.definition.label)).join('\n'),
  ],
  () => void fit(),
  { flush: 'post' },
)

// Distance from the docked bar to the bottom of the list, which an app can change through `ui.root`.
const dockOffset = ref<number>(0)
function measureDock() {
  const element = rootElement.value
  const parent = element?.offsetParent
  dockOffset.value =
    element && parent
      ? Math.max(0, parent.getBoundingClientRect().bottom - element.getBoundingClientRect().bottom)
      : 0
}

useResizeObserver(rootElement, () => {
  measureDock()
  void fit()
})

// The rows end above the bar on every width, so it never hides the last row's cells.
const overlayInset = useDataListOverlayInset()
const { height: rootHeight } = useElementSize(rootElement)
watchEffect(() => {
  if (!overlayInset) return
  if (!rootHeight.value) {
    overlayInset.bottom.value = 0
    return
  }
  overlayInset.bottom.value = isMobile.value
    ? rootHeight.value + 24
    : props.position === 'absolute'
      ? rootHeight.value + dockOffset.value + 8
      : 0
})
onBeforeUnmount(() => {
  if (overlayInset) overlayInset.bottom.value = 0
})
</script>

<template>
  <Transition name="nut-dl-selbar">
    <div
      v-if="shown"
      ref="rootElement"
      :class="
        mergeDataListUiClass(
          `nut-dl-selbar pointer-events-none z-40 flex justify-center px-4 ${placement}`,
          undefined,
          ui.root,
        )
      "
    >
      <div
        class="pointer-events-auto flex max-w-full justify-center"
        :class="{ 'w-full': isMobile }"
      >
        <slot
          :actions="actions"
          :selected-count="selectedCount"
          :selection="selection"
          :clear-selection="clearSelection"
        >
          <DataListSelectionSheet
            v-if="isMobile"
            :scope="scopeEnabled"
            :ui="ui"
            :controls="controlProps"
          />
          <div
            v-else
            :class="
              mergeDataListUiClass(
                'nut-dl-selbar__bar flex h-11 max-w-[min(840px,100%)] items-center gap-2.5 rounded-[10px] bg-inverted px-1.5 text-[13px] text-inverted shadow-[0_20px_50px_-18px_rgb(31_29_26/0.6)]',
                undefined,
                ui.bar,
              )
            "
            role="region"
            :aria-label="t('table.selectionBar.selection')"
          >
            <div
              v-if="scopeEnabled"
              :class="
                mergeDataListUiClass(
                  'nut-dl-selbar__scope flex shrink-0 items-center gap-0.5 rounded-lg bg-white/8 p-0.5',
                  undefined,
                  ui.scope,
                )
              "
            >
              <button
                type="button"
                class="nut-dl-selbar__scope-btn flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[12.5px] font-medium whitespace-nowrap transition-colors"
                :class="
                  bulkScope === 'selection'
                    ? 'bg-white/16 text-inverted'
                    : 'text-inverted/60 hover:text-inverted'
                "
                @click="internals.selection.setBulkScope('selection')"
              >
                <span>{{ t('table.selectionBar.selection') }}</span>
                <b class="font-semibold text-primary">{{ formatCount(selectedCount) }}</b>
              </button>
              <button
                type="button"
                class="nut-dl-selbar__scope-btn flex h-7 items-center gap-1.5 rounded-md px-2.5 text-[12.5px] font-medium whitespace-nowrap transition-colors"
                :class="
                  bulkScope === 'all'
                    ? 'bg-white/16 text-inverted'
                    : 'text-inverted/60 hover:text-inverted'
                "
                @click="internals.selection.setBulkScope('all')"
              >
                <span>{{ t('table.selectionBar.allResults') }}</span>
                <b
                  class="font-semibold"
                  :class="bulkScope === 'all' ? 'text-primary' : 'text-primary/70'"
                >
                  {{ formattedMatching }}
                </b>
              </button>
            </div>
            <span
              v-else
              :class="
                mergeDataListUiClass(
                  'nut-dl-selbar__count px-2 font-semibold whitespace-nowrap',
                  undefined,
                  ui.count,
                )
              "
              role="status"
            >
              {{ t('table.selectionBar.selection') }}
              <b class="text-primary">{{ formatCount(selectedCount) }}</b>
            </span>

            <div
              ref="actionsElement"
              :class="
                mergeDataListUiClass(
                  `nut-dl-selbar__actions flex min-w-0 items-center gap-0.5 ${scopeEnabled ? 'ml-1 pl-2' : ''}`,
                  undefined,
                  ui.actions,
                )
              "
            >
              <UDropdownMenu
                v-if="movable"
                :items="move.items.value"
                :content="{ side: 'top', align: 'start', sideOffset: 8 }"
                :modal="false"
                :ui="{ content: 'min-w-56', item: 'gap-2 text-[13px]' }"
              >
                <UButton
                  v-bind="actionProps"
                  icon="i-lucide-arrow-right-left"
                  trailing-icon="i-lucide-chevron-up"
                  :label="move.label.value"
                  :ui="{
                    base: mergeDataListUiClass(
                      'nut-dl-selbar__action nut-dl-selbar__move h-8 shrink-0 px-2.5 text-[12.5px] font-medium text-inverted/90 hover:bg-white/12 hover:text-inverted active:bg-white/16 active:text-inverted data-[state=open]:bg-white/16',
                      undefined,
                      ui.action,
                    ),
                    leadingIcon: 'size-3.5',
                    trailingIcon: 'size-3.5 opacity-60',
                  }"
                />
                <template #board-column-leading="{ item }">
                  <BoardMoveMark :item="item" />
                </template>
                <template #board-column-trailing="{ item }">
                  <BoardMoveState :item="item" />
                </template>
              </UDropdownMenu>
              <template v-for="action in visibleActions" :key="action.definition.key">
                <slot name="action" v-bind="action">
                  <UButton
                    v-bind="actionProps"
                    :icon="isString(action.definition.icon) ? action.definition.icon : undefined"
                    :label="
                      resolveTableActionLabel(action.definition.label) ?? action.definition.key
                    "
                    :disabled="action.state.disabled"
                    :loading="action.state.loading || action.running"
                    :ui="{
                      base: mergeDataListUiClass(
                        'nut-dl-selbar__action h-8 px-2.5 text-[12.5px] font-medium text-inverted/90 hover:bg-white/12 hover:text-inverted active:bg-white/16 active:text-inverted',
                        undefined,
                        ui.action,
                      ),
                      leadingIcon: 'size-3.5',
                    }"
                    @click="action.execute"
                  />
                </slot>
              </template>
              <UDropdownMenu
                v-if="overflowActions.length"
                :items="overflowItems"
                :content="{ side: 'top', align: 'end', sideOffset: 8 }"
                :ui="{
                  content: 'min-w-52',
                  item: 'gap-2 text-[13px]',
                  itemLeadingIcon: 'size-3.5',
                }"
              >
                <UButton
                  v-bind="overflowProps"
                  :aria-label="t('table.selectionBar.more')"
                  :ui="{
                    base: mergeDataListUiClass(
                      'nut-dl-selbar__more h-8 w-8 text-inverted/90 hover:bg-white/12 hover:text-inverted active:bg-white/16 active:text-inverted',
                      undefined,
                      ui.overflow,
                    ),
                  }"
                />
              </UDropdownMenu>
            </div>

            <UButton
              v-bind="dismissProps"
              :aria-label="t('table.selectionBar.clear')"
              :title="t('table.selectionBar.clear')"
              :ui="{
                base: mergeDataListUiClass(
                  'nut-dl-selbar__dismiss h-8 w-8 text-inverted hover:bg-white/12 active:bg-white/16 active:text-inverted',
                  undefined,
                  ui.dismiss,
                ),
              }"
              @click="clearSelection"
            />
          </div>
        </slot>
      </div>
    </div>
  </Transition>
</template>

<style>
.nut-dl-selbar-enter-active,
.nut-dl-selbar-leave-active {
  transition:
    opacity 0.18s ease,
    transform 0.24s cubic-bezier(0.2, 0.9, 0.3, 1);
}
.nut-dl-selbar-enter-from,
.nut-dl-selbar-leave-to {
  opacity: 0;
  transform: translateY(8px) scale(0.98);
}
@media (prefers-reduced-motion: reduce) {
  .nut-dl-selbar-enter-active,
  .nut-dl-selbar-leave-active {
    transition: opacity 80ms linear;
  }
  .nut-dl-selbar-enter-from,
  .nut-dl-selbar-leave-to {
    transform: none;
  }
}
</style>
