<script setup lang="ts">
import { CalendarDate, getLocalTimeZone } from '@internationalized/date'
import UButton from '@nuxt/ui/components/Button.vue'
import UCalendar from '@nuxt/ui/components/Calendar.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import UInputDate from '@nuxt/ui/components/InputDate.vue'
import { useMediaQuery } from '@vueuse/core'
import { computed, ref, shallowRef, watch } from 'vue'

import { useUiToolsLocale } from '#ui-tools/i18n'

import {
  isArray,
  isDate,
  isNumber,
  isObject,
  isString,
  isNullish,
} from '../../../../shared/utils/predicate'
import { useDataListUi } from '../../../composables/use-data-list-ui'
import { useDeferredCommit } from '../../../composables/use-deferred-commit'
import { useFilterTagSession } from '../../../composables/use-filter-tag-session'
import { useTableInternals } from '../../../composables/use-table-internals'
import type { TableDateFilterOperator, TableFilterOperator } from '../../../types'
import type { TableDateFilterDefinition } from '../../../types/filters'
import {
  getDateRangeValue,
  mergeDataListUiClass,
  resolveFilterEditorSizeClasses,
  resolveFilterTriggerIcon,
  resolveDateFilterRangeCalendarPanels,
  resolveDateFilterRangePresets,
  resolveDateFilterScalarPresets,
  resolveDateFilterUi,
} from '../../../utils'
import FilterMatchModePanel from '../shared/filter-match-mode-panel.vue'
import FilterPopoverShell from '../shared/filter-popover-shell.vue'
import FilterStageTransition from '../shared/filter-stage-transition.vue'
import TableFilterTrigger from '../shared/filter-trigger-tag.vue'

const props = withDefaults(
  defineProps<{
    definition: TableDateFilterDefinition
    dynamic?: boolean
    session?: boolean
    embedded?: boolean
    header?: boolean
    initialOperator?: TableFilterOperator
  }>(),
  { header: true },
)
interface PendingDateRange {
  from?: Date
  to?: Date
}
const emit = defineEmits<{
  back: []
  dismiss: []
  sessionClosed: []
}>()

const internals = useTableInternals()
const dataListUi = useDataListUi()
const dataListFilterUi = computed(() => dataListUi.ui.value.filterTags?.ui)
const size = computed(() => dataListUi.ui.value.filterTags?.size ?? dataListUi.controlSize.value)
const showHeader = computed(
  () => props.header && dataListUi.ui.value.filterTags?.props?.editorHeader !== false,
)
const { t } = useUiToolsLocale()
const isMobile = useMediaQuery('(max-width: 639px)')
const pendingOperator = ref<TableFilterOperator | undefined>(props.initialOperator)
const localDate = shallowRef<CalendarDate | undefined>()
const localRangeStart = shallowRef<CalendarDate | undefined>()
const localRangeEnd = shallowRef<CalendarDate | undefined>()
const stage = ref<'editor' | 'match-mode'>('editor')
const stageDirection = ref<'forward' | 'backward'>('forward')
const stageTransitioning = ref<boolean>(false)

const preview = computed(() =>
  internals.filters.getFilterPreview({
    key: props.definition.key,
  }),
)

const operator = computed<TableDateFilterOperator>(() => {
  const value =
    pendingOperator.value ??
    internals.filters.getFilterOperator({
      key: props.definition.key,
    })

  return value === 'isNot' || value === 'before' || value === 'after' || value === 'between'
    ? value
    : 'is'
})

const filterUi = computed(() => resolveDateFilterUi(props.definition, operator.value))
const autoCommit = computed(() => filterUi.value.commitMode === 'auto')
const deferred = useDeferredCommit({ commit: commitValue, flushOnDispose: props.embedded })

const operatorLabel = computed(
  () =>
    internals.filters
      .getFilterOperatorOptions({
        key: props.definition.key,
      })
      .find((item) => item.value === operator.value)?.label ?? 'is',
)

const operatorItems = computed(() =>
  internals.filters.getFilterOperatorOptions({
    key: props.definition.key,
  }),
)

const scalarPresets = computed(() =>
  resolveDateFilterScalarPresets({
    definition: props.definition,
    operator:
      operator.value === 'before' || operator.value === 'after' || operator.value === 'isNot'
        ? operator.value
        : 'is',
    translate: (key) => t(`table.filters.date.presets.${key}`),
  }),
)

const rangePresets = computed(() =>
  resolveDateFilterRangePresets({
    definition: props.definition,
    translate: (key) => t(`table.filters.date.presets.${key}`),
  }),
)

const rangeCalendarPanels = computed(() =>
  resolveDateFilterRangeCalendarPanels({
    definition: props.definition,
    mobile: isMobile.value,
  }),
)

/** A phone: one column, the shortcuts as a row of chips you scroll. */
const compact = computed(() => isMobile.value)
/** The footer geometry every filter popover shares. */
const sizeClasses = computed(() => resolveFilterEditorSizeClasses(size.value))
const isRange = computed(() => operator.value === 'between')
const showRangeInput = computed(() => isRange.value && filterUi.value.range.display !== 'calendar')
const showRangeCalendar = computed(() => isRange.value && filterUi.value.range.display !== 'inputs')
const showScalarInput = computed(
  () =>
    !isRange.value &&
    (filterUi.value.scalar.display === 'input' ||
      filterUi.value.scalar.display === 'input-calendar'),
)
const showScalarCalendar = computed(
  () =>
    !isRange.value &&
    (filterUi.value.scalar.display === 'calendar' ||
      filterUi.value.scalar.display === 'input-calendar'),
)
/** Range shortcuts stand in a column beside the calendar on a desktop; everywhere else they are chips. */
const showPresetColumn = computed(
  () =>
    isRange.value &&
    !compact.value &&
    rangePresets.value.length > 0 &&
    filterUi.value.range.presetsPlacement === 'side',
)
const chipPresets = computed(() => {
  if (!isRange.value) {
    return scalarPresets.value.map((preset) => ({
      active: areSameCalendarDay(localDate.value, toCalendarDate(preset.value)),
      label: preset.label,
      pick: () => applyScalarPreset(preset.value),
    }))
  }
  if (showPresetColumn.value) {
    return []
  }
  return rangePresets.value.map((preset) => ({
    active: isRangePresetActive(preset.value),
    label: preset.label,
    pick: () => applyRangePreset(preset.value),
  }))
})
const canChangeOperator = computed(() => operatorItems.value.length > 1)
const showBack = computed(() => Boolean(props.embedded) || canChangeOperator.value)
const filterLabel = computed(() =>
  internals.filters.getFilterLabelText({ label: props.definition.label }),
)
const editorWidthClass = computed(() => {
  if (compact.value) {
    return 'w-[min(22rem,calc(100vw-1rem))]'
  }
  // Literal classes, so Tailwind finds them: the calendar column is 18rem a month, the shortcut column 12.5rem.
  const twoMonths = showRangeCalendar.value && rangeCalendarPanels.value > 1
  if (showPresetColumn.value) {
    return twoMonths ? 'w-[48.5rem]' : 'w-[30.5rem]'
  }
  return twoMonths ? 'w-[36rem]' : 'w-[18rem]'
})

const calendarRange = computed<
  | {
      start: CalendarDate
      end: CalendarDate
    }
  | undefined
>(() => {
  if (!localRangeStart.value || !localRangeEnd.value) {
    return undefined
  }

  return {
    end: localRangeEnd.value,
    start: localRangeStart.value,
  }
})

/** The one field of a range: both days, typed or picked, `start → end`. */
const inputRange = computed(() => {
  if (!localRangeStart.value && !localRangeEnd.value) {
    return undefined
  }
  return { end: localRangeEnd.value, start: localRangeStart.value }
})

const session = useFilterTagSession({
  dynamic: props.dynamic,
  embedded: props.embedded,
  hasCommittedState: () =>
    !isNullish(internals.filters.getActiveFilterState({ key: props.definition.key })),
  onClose: () => {
    if (autoCommit.value) {
      deferred.flush()
    } else {
      deferred.cancel()
    }
    pendingOperator.value = undefined
  },
  onDismiss: () => emit('dismiss'),
  onOpen: initLocalState,
  onSessionClosed: () => emit('sessionClosed'),
  session: props.session,
})

watch(
  () => operator.value,
  () => {
    if (session.isOpen.value) {
      initLocalState()
    }
  },
)

function handleActivate(op: TableFilterOperator) {
  pendingOperator.value = op
  stage.value = 'editor'
  stageDirection.value = 'backward'
  session.open()
}

function handleRequestMatchMode() {
  stageDirection.value = 'forward'
  stageTransitioning.value = true
  stage.value = 'match-mode'
  session.open()
}

function initLocalState() {
  const rule = internals.filters.getFilterState({ key: props.definition.key })

  if (operator.value === 'between') {
    const range = getDateRangeValue({
      value: rule?.value,
    })

    localRangeStart.value = range?.from ? toCalendarDate(range.from) : undefined
    localRangeEnd.value = range?.to ? toCalendarDate(range.to) : undefined
    localDate.value = undefined
    return
  }

  const date =
    rule?.value instanceof Date
      ? rule.value
      : rule?.value
        ? new Date(String(rule.value))
        : undefined

  localDate.value = date ? toCalendarDate(date) : undefined
  localRangeStart.value = undefined
  localRangeEnd.value = undefined
}

function commitValue() {
  if (operator.value === 'between') {
    const from = localRangeStart.value ? toJsDate(localRangeStart.value) : undefined
    const to = localRangeEnd.value ? toJsDate(localRangeEnd.value) : undefined
    const value: PendingDateRange = {}
    if (from) {
      value.from = from
    }
    if (to) {
      value.to = to
    }

    internals.filters.setScalarFilterValue({
      key: props.definition.key,
      operator: pendingOperator.value,
      value: from || to ? value : undefined,
    })
    return
  }

  internals.filters.setScalarFilterValue({
    key: props.definition.key,
    operator: pendingOperator.value,
    value: localDate.value ? toJsDate(localDate.value) : undefined,
  })
}

function applyFilter() {
  deferred.cancel()
  commitValue()
  pendingOperator.value = undefined
  session.close()
}

function scheduleCommit() {
  if (autoCommit.value) {
    deferred.schedule()
  }
}

function clearFilter() {
  deferred.cancel()
  internals.filters.clearFilter({ key: props.definition.key })
  localDate.value = undefined
  localRangeStart.value = undefined
  localRangeEnd.value = undefined
  session.close()
}

function handleOperatorChange(op: TableFilterOperator) {
  deferred.cancel()
  localDate.value = undefined
  localRangeStart.value = undefined
  localRangeEnd.value = undefined

  pendingOperator.value = op
  stageDirection.value = 'forward'
  stageTransitioning.value = true
  stage.value = 'editor'
}

function applyScalarPreset(value: Date) {
  localDate.value = toCalendarDate(value)
  if (autoCommit.value) {
    applyFilter()
  }
}

function applyRangePreset(value: { from?: Date; to?: Date }) {
  localRangeStart.value = value.from ? toCalendarDate(value.from) : undefined
  localRangeEnd.value = value.to ? toCalendarDate(value.to) : undefined
  if (autoCommit.value) {
    applyFilter()
  }
}

function isRangePresetActive(value: { from?: Date; to?: Date }) {
  const fromMatches = areSameCalendarDay(localRangeStart.value, toCalendarDate(value.from))
  const toMatches = areSameCalendarDay(localRangeEnd.value, toCalendarDate(value.to))
  return fromMatches && toMatches
}

function pickSingleDate<TValue>(value: TValue) {
  localDate.value = coerceCalendarDate(value)
  if (autoCommit.value) {
    applyFilter()
  }
}

function typeSingleDate<TValue>(value: TValue) {
  localDate.value = coerceCalendarDate(value)
  scheduleCommit()
}

function setInputRange<TValue>(value: TValue) {
  if (!isObject(value) || isArray(value)) {
    localRangeStart.value = undefined
    localRangeEnd.value = undefined
  } else {
    localRangeStart.value = 'start' in value ? coerceCalendarDate(value.start) : undefined
    localRangeEnd.value = 'end' in value ? coerceCalendarDate(value.end) : undefined
  }
  scheduleCommit()
}

function goBack() {
  if (props.embedded) {
    emit('back')
    return
  }
  handleRequestMatchMode()
}

function setCalendarRange<TValue>(value: TValue) {
  if (!isObject(value) || isArray(value)) {
    localRangeStart.value = undefined
    localRangeEnd.value = undefined
    return
  }

  localRangeStart.value = 'start' in value ? coerceCalendarDate(value.start) : undefined
  localRangeEnd.value = 'end' in value ? coerceCalendarDate(value.end) : undefined

  if (autoCommit.value && localRangeStart.value && localRangeEnd.value) {
    applyFilter()
  }
}

function coerceCalendarDate<TValue>(value: TValue) {
  if (
    value &&
    isObject(value) &&
    'year' in value &&
    'month' in value &&
    'day' in value &&
    isNumber(value.year) &&
    isNumber(value.month) &&
    isNumber(value.day)
  ) {
    return new CalendarDate(value.year, value.month, value.day)
  }
}

function toCalendarDate<TValue>(value: TValue) {
  if (!isDate(value) && !isString(value) && !isNumber(value)) {
    return
  }

  const resolvedDate = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(resolvedDate.getTime())) {
    return
  }

  return new CalendarDate(
    resolvedDate.getFullYear(),
    resolvedDate.getMonth() + 1,
    resolvedDate.getDate(),
  )
}

function toJsDate(value: CalendarDate) {
  return value.toDate(getLocalTimeZone())
}

function areSameCalendarDay(left: CalendarDate | undefined, right: CalendarDate | undefined) {
  if (!left && !right) {
    return true
  }
  if (!left || !right) {
    return false
  }

  return left.year === right.year && left.month === right.month && left.day === right.day
}
</script>

<template>
  <FilterPopoverShell
    :open="session.isOpen.value"
    :anchored="!$slots.trigger"
    :embedded="embedded"
    :transitioning="stageTransitioning"
    :content-class="
      mergeDataListUiClass(
        `${editorWidthClass} max-w-[calc(100vw-1rem)] overflow-hidden p-0`,
        undefined,
        dataListFilterUi?.popoverContent,
      )
    "
    @update-open="session.handleOpenChange"
  >
    <slot
      name="trigger"
      :preview="preview"
      :active="preview.active"
      :open="session.isOpen.value"
      :trigger-props="{
        type: 'button',
        'aria-haspopup': 'dialog',
        'aria-expanded': session.isOpen.value,
      }"
    >
      <TableFilterTrigger
        :expanded="session.isOpen.value"
        :label="internals.filters.getFilterLabelText({ label: definition.label })"
        :leading-icon="resolveFilterTriggerIcon(definition)"
        :operator="operator"
        :operator-label="operatorLabel"
        :operator-items="operatorItems"
        :preview-summary="preview.summary"
        :dynamic="dynamic"
        :active="preview.active"
        @activate="handleActivate"
        @request-match-mode="handleRequestMatchMode"
        @clear="clearFilter"
      />
    </slot>

    <template #content>
      <FilterStageTransition
        :stage-key="stage"
        :direction="stageDirection"
        @settled="stageTransitioning = false"
      >
        <FilterMatchModePanel
          v-if="stage === 'match-mode'"
          :items="operatorItems"
          :selected="operator"
          :size="size"
          :ui="dataListFilterUi"
          @select="handleOperatorChange"
        />
        <div v-else class="nut-dl-date min-w-0 max-w-full bg-default">
          <!-- The width lives one level down: a host popover (the « add filter » picker) stretches
          its direct children to its own width. -->
          <div
            :class="
              mergeDataListUiClass(
                `${editorWidthClass} flex max-h-[var(--reka-popover-content-available-height,100dvh)] max-w-full flex-col`,
                undefined,
                dataListFilterUi?.editor,
              )
            "
          >
            <div
              v-if="showHeader"
              :class="
                mergeDataListUiClass(
                  'nut-dl-editor__head flex shrink-0 items-center gap-2 border-b border-default py-2 pr-3',
                  showBack ? 'pl-1.5' : 'pl-3',
                  dataListFilterUi?.editorHeader,
                )
              "
            >
              <button
                v-if="showBack"
                type="button"
                class="nut-dl-editor__back flex size-6 items-center justify-center rounded-md text-muted outline-none hover:bg-elevated hover:text-default focus-visible:ring-2 focus-visible:ring-primary/40"
                :aria-label="t('table.filters.sheet.back')"
                @click="goBack"
              >
                <UIcon name="i-lucide-arrow-left" class="size-4" />
              </button>
              <div class="flex min-w-0 flex-1 items-baseline gap-1 text-[12.5px]">
                <span class="min-w-0 truncate font-semibold text-highlighted">{{
                  filterLabel
                }}</span>
                <button
                  v-if="canChangeOperator"
                  type="button"
                  class="shrink-0 rounded text-muted outline-none hover:text-default focus-visible:ring-2 focus-visible:ring-primary/40"
                  @click="handleRequestMatchMode"
                >
                  {{ operatorLabel }}
                </button>
                <span v-else class="shrink-0 text-muted">{{ operatorLabel }}</span>
              </div>
              <button
                type="button"
                class="nut-dl-editor__clear rounded text-[12.5px] font-semibold text-primary outline-none focus-visible:ring-2 focus-visible:ring-primary/40 disabled:opacity-40"
                :disabled="!preview.active"
                @click="clearFilter"
              >
                {{ t('table.filters.editor.clear') }}
              </button>
            </div>

            <div class="flex min-h-0 min-w-0 flex-1 overflow-y-auto">
              <div
                v-if="showPresetColumn"
                :class="
                  mergeDataListUiClass(
                    'nut-dl-date__presets flex w-50 shrink-0 flex-col gap-0.5 border-r border-default p-1.5',
                    undefined,
                    dataListFilterUi?.presets,
                  )
                "
              >
                <button
                  v-for="preset in rangePresets"
                  :key="preset.label"
                  type="button"
                  :aria-pressed="isRangePresetActive(preset.value)"
                  :class="
                    mergeDataListUiClass(
                      'flex h-8 shrink-0 items-center truncate rounded-md px-2.5 text-left text-[13px] text-default outline-none hover:bg-elevated focus-visible:ring-2 focus-visible:ring-primary/40',
                      isRangePresetActive(preset.value)
                        ? 'bg-primary/10 font-semibold text-highlighted hover:bg-primary/10'
                        : undefined,
                      dataListFilterUi?.preset,
                    )
                  "
                  @click="applyRangePreset(preset.value)"
                >
                  {{ preset.label }}
                </button>
              </div>

              <div
                :class="
                  mergeDataListUiClass(
                    'nut-dl-date__body flex min-w-0 flex-1 flex-col gap-3 p-3.5 sm:px-4',
                    undefined,
                    dataListFilterUi?.inputs,
                  )
                "
              >
                <div
                  v-if="isRange && chipPresets.length"
                  :class="[
                    'nut-dl-date__chips flex gap-1',
                    compact
                      ? '-mx-3.5 overflow-x-auto px-3.5 [scrollbar-width:none] sm:-mx-4 sm:px-4'
                      : 'flex-wrap',
                  ]"
                >
                  <button
                    v-for="chip in chipPresets"
                    :key="chip.label"
                    type="button"
                    :aria-pressed="chip.active"
                    :class="
                      mergeDataListUiClass(
                        'flex h-7 shrink-0 items-center whitespace-nowrap rounded-md bg-elevated px-2.5 text-[12.5px] font-medium text-default outline-none hover:bg-accented/60 focus-visible:ring-2 focus-visible:ring-primary/40',
                        chip.active ? 'bg-primary/10 font-semibold text-highlighted' : undefined,
                        dataListFilterUi?.preset,
                      )
                    "
                    @click="chip.pick"
                  >
                    {{ chip.label }}
                  </button>
                </div>

                <UInputDate
                  v-if="showRangeInput"
                  :model-value="inputRange"
                  range
                  :fixed="filterUi.range.input.fixed"
                  :highlight="filterUi.range.input.highlight"
                  :granularity="filterUi.range.input.granularity"
                  :hide-time-zone="filterUi.range.input.hideTimeZone"
                  :hour-cycle="filterUi.range.input.hourCycle"
                  separator-icon="i-lucide-arrow-right"
                  :size="size"
                  class="w-full"
                  @update:model-value="setInputRange"
                />

                <UInputDate
                  v-if="showScalarInput"
                  :model-value="localDate"
                  :fixed="filterUi.scalar.input.fixed"
                  :highlight="filterUi.scalar.input.highlight"
                  :granularity="filterUi.scalar.input.granularity"
                  :hide-time-zone="filterUi.scalar.input.hideTimeZone"
                  :hour-cycle="filterUi.scalar.input.hourCycle"
                  leading-icon="i-lucide-calendar"
                  :size="size"
                  class="w-full"
                  @update:model-value="typeSingleDate"
                />

                <div
                  v-if="!isRange && chipPresets.length"
                  :class="[
                    'nut-dl-date__chips flex gap-1',
                    compact ? '-mx-3.5 overflow-x-auto px-3.5 [scrollbar-width:none]' : 'flex-wrap',
                  ]"
                >
                  <button
                    v-for="chip in chipPresets"
                    :key="chip.label"
                    type="button"
                    :aria-pressed="chip.active"
                    :class="
                      mergeDataListUiClass(
                        'flex h-7 shrink-0 items-center whitespace-nowrap rounded-md bg-elevated px-2.5 text-[12.5px] font-medium text-default outline-none hover:bg-accented/60 focus-visible:ring-2 focus-visible:ring-primary/40',
                        chip.active ? 'bg-primary/10 font-semibold text-highlighted' : undefined,
                        dataListFilterUi?.preset,
                      )
                    "
                    @click="chip.pick"
                  >
                    {{ chip.label }}
                  </button>
                </div>

                <UCalendar
                  v-if="showRangeCalendar"
                  :model-value="calendarRange"
                  :size="size"
                  :calendar-label="filterLabel"
                  :year-controls="false"
                  range
                  :number-of-months="rangeCalendarPanels"
                  :paged-navigation="
                    filterUi.range.calendar.pagedNavigation ?? rangeCalendarPanels > 1
                  "
                  :fixed-weeks="filterUi.range.calendar.fixedWeeks"
                  :maximum-days="filterUi.range.calendar.maxRangeDays"
                  :ui="{
                    cellTrigger: 'rounded-md',
                    root: mergeDataListUiClass(
                      'border-0 bg-transparent p-0',
                      undefined,
                      dataListFilterUi?.calendar,
                    ),
                  }"
                  @update:model-value="setCalendarRange"
                />

                <UCalendar
                  v-if="showScalarCalendar"
                  :model-value="localDate"
                  :size="size"
                  :calendar-label="filterLabel"
                  :year-controls="false"
                  :fixed-weeks="filterUi.scalar.calendar.fixedWeeks"
                  :ui="{
                    cellTrigger: 'rounded-md',
                    root: mergeDataListUiClass(
                      'border-0 bg-transparent p-0',
                      undefined,
                      dataListFilterUi?.calendar,
                    ),
                  }"
                  @update:model-value="pickSingleDate"
                />
              </div>
            </div>

            <div
              v-if="!autoCommit"
              :class="
                mergeDataListUiClass(
                  `flex items-center justify-between border-t border-default ${sizeClasses.footer}`,
                  undefined,
                  dataListFilterUi?.footer,
                )
              "
            >
              <UButton
                color="neutral"
                variant="ghost"
                :size="size"
                :label="filterUi.actions.clear"
                :ui="{ base: dataListFilterUi?.clear }"
                @click="clearFilter"
              />
              <UButton
                color="neutral"
                variant="subtle"
                :size="size"
                :label="filterUi.actions.apply"
                :ui="{ base: dataListFilterUi?.apply }"
                @click="applyFilter"
              />
            </div>
          </div>
        </div>
      </FilterStageTransition>
    </template>
  </FilterPopoverShell>
</template>
