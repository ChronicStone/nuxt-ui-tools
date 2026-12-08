<script setup lang="ts">
import { CalendarDate, getLocalTimeZone } from '@internationalized/date'
import UButton from '@nuxt/ui/components/Button.vue'
import UCalendar from '@nuxt/ui/components/Calendar.vue'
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
  formatFilterDate,
  getDateRangeValue,
  mergeDataListUiClass,
  resolveDataListControlGeometry,
  resolveFilterEditorSizeClasses,
  resolveFilterTriggerIcon,
  resolveDateFilterRangeCalendarPanels,
  resolveDateFilterRangePresets,
  resolveDateFilterScalarPresets,
  resolveDateFilterUi,
} from '../../../utils'
import FilterEditorHeader from '../shared/filter-editor-header.vue'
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
const sizeClasses = computed(() => resolveFilterEditorSizeClasses(size.value))
const geometry = computed(() => resolveDataListControlGeometry(size.value))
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
const editorWidthClass = computed(() =>
  operator.value === 'between' &&
  filterUi.value.range.display !== 'inputs' &&
  (rangeCalendarPanels.value > 1 || filterUi.value.range.presetsPlacement === 'side')
    ? sizeClasses.value.wideEditor
    : sizeClasses.value.editor,
)
const rangePresetColumnClass = computed(() => {
  if (size.value === 'xs') {
    return 'lg:grid-cols-[10rem_minmax(0,1fr)]'
  }
  if (size.value === 'sm') {
    return 'lg:grid-cols-[11rem_minmax(0,1fr)]'
  }
  if (size.value === 'md') {
    return 'lg:grid-cols-[12rem_minmax(0,1fr)]'
  }
  if (size.value === 'lg') {
    return 'lg:grid-cols-[13rem_minmax(0,1fr)]'
  }
  return 'lg:grid-cols-[14rem_minmax(0,1fr)]'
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

const rangeSummary = computed(() => {
  const from = localRangeStart.value ? toJsDate(localRangeStart.value) : undefined
  const to = localRangeEnd.value ? toJsDate(localRangeEnd.value) : undefined

  if (from && to) {
    return `${formatFilterDate({ value: from })} - ${formatFilterDate({ value: to })}`
  }
  if (from) {
    return `${t('table.filters.operators.after')} ${formatFilterDate({ value: from })}`
  }
  if (to) {
    return `${t('table.filters.operators.before')} ${formatFilterDate({ value: to })}`
  }
  return t('table.filters.preview.empty')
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

function setRangeStart<TValue>(value: TValue) {
  localRangeStart.value = coerceCalendarDate(value)
  scheduleCommit()
}

function setRangeEnd<TValue>(value: TValue) {
  localRangeEnd.value = coerceCalendarDate(value)
  scheduleCommit()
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
        `${editorWidthClass} overflow-hidden p-0`,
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
        <div
          v-else
          :class="
            mergeDataListUiClass(
              `${editorWidthClass} w-full min-w-0 max-w-full bg-default`,
              undefined,
              dataListFilterUi?.editor,
            )
          "
        >
          <FilterEditorHeader
            v-if="showHeader"
            :label="internals.filters.getFilterLabelText({ label: definition.label })"
            :active="preview.active"
            :embedded="embedded"
            :ui="dataListFilterUi"
            @back="emit('back')"
            @clear="clearFilter"
          />
          <div v-if="operator === 'between'">
            <div
              class="grid gap-0"
              :class="
                filterUi.range.presetsPlacement === 'side' ? rangePresetColumnClass : 'grid-cols-1'
              "
            >
              <div
                v-if="rangePresets.length"
                :class="
                  mergeDataListUiClass(
                    `border-b border-default ${sizeClasses.searchHeader} ${filterUi.range.presetsPlacement === 'side' ? 'lg:border-r lg:border-b-0' : ''}`,
                    undefined,
                    dataListFilterUi?.presets,
                  )
                "
              >
                <div
                  :class="[geometry.caption, 'font-medium uppercase tracking-[0.14em] text-muted']"
                >
                  {{ t('table.filters.date.range') }}
                </div>

                <div
                  :class="[
                    'mt-2 flex',
                    geometry.toolbarGap,
                    filterUi.range.presetsPlacement === 'side' ? 'flex-col' : 'flex-wrap',
                  ]"
                >
                  <UButton
                    v-for="preset in rangePresets"
                    :key="preset.label"
                    :variant="isRangePresetActive(preset.value) ? 'subtle' : 'ghost'"
                    :size="size"
                    :class="
                      mergeDataListUiClass('justify-start', undefined, dataListFilterUi?.preset)
                    "
                    @click="applyRangePreset(preset.value)"
                  >
                    {{ preset.label }}
                  </UButton>
                </div>
              </div>

              <div
                v-if="filterUi.range.display !== 'inputs'"
                :class="
                  mergeDataListUiClass(
                    sizeClasses.searchHeader,
                    undefined,
                    dataListFilterUi?.calendar,
                  )
                "
              >
                <UCalendar
                  :model-value="calendarRange"
                  :size="size"
                  :calendar-label="
                    internals.filters.getFilterLabelText({ label: definition.label })
                  "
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
              </div>
            </div>

            <div
              v-if="filterUi.range.display !== 'calendar'"
              :class="
                mergeDataListUiClass(
                  `border-t border-default ${sizeClasses.searchHeader}`,
                  undefined,
                  dataListFilterUi?.inputs,
                )
              "
            >
              <div :class="['flex items-center justify-between', geometry.toolbarGap]">
                <div
                  :class="[geometry.caption, 'font-medium uppercase tracking-[0.14em] text-muted']"
                >
                  {{ t('table.filters.date.custom') }}
                </div>
                <div :class="[geometry.caption, 'truncate text-muted']">
                  {{ rangeSummary }}
                </div>
              </div>

              <div :class="['mt-2 grid sm:grid-cols-2', geometry.toolbarGap]">
                <div class="space-y-1">
                  <span :class="[geometry.caption, 'px-1 text-muted']">{{
                    t('table.filters.date.start')
                  }}</span>
                  <UInputDate
                    :model-value="localRangeStart"
                    leading
                    :fixed="filterUi.range.input.fixed"
                    :highlight="filterUi.range.input.highlight"
                    :granularity="filterUi.range.input.granularity"
                    :hide-time-zone="filterUi.range.input.hideTimeZone"
                    :hour-cycle="filterUi.range.input.hourCycle"
                    leading-icon="i-lucide-arrow-right"
                    :size="size"
                    class="w-full"
                    @update:model-value="setRangeStart"
                  />
                </div>

                <div class="space-y-1">
                  <span :class="[geometry.caption, 'px-1 text-muted']">{{
                    t('table.filters.date.end')
                  }}</span>
                  <UInputDate
                    :model-value="localRangeEnd"
                    leading
                    :fixed="filterUi.range.input.fixed"
                    :highlight="filterUi.range.input.highlight"
                    :granularity="filterUi.range.input.granularity"
                    :hide-time-zone="filterUi.range.input.hideTimeZone"
                    :hour-cycle="filterUi.range.input.hourCycle"
                    leading-icon="i-lucide-arrow-left"
                    :size="size"
                    class="w-full"
                    @update:model-value="setRangeEnd"
                  />
                </div>
              </div>
            </div>
          </div>

          <div
            v-else
            :class="
              mergeDataListUiClass(
                `grid ${geometry.toolbarGap} ${sizeClasses.searchHeader}`,
                undefined,
                dataListFilterUi?.inputs,
              )
            "
          >
            <div
              v-if="scalarPresets.length"
              :class="
                mergeDataListUiClass(
                  `flex flex-wrap ${geometry.toolbarGap}`,
                  undefined,
                  dataListFilterUi?.presets,
                )
              "
            >
              <UButton
                v-for="preset in scalarPresets"
                :key="preset.label"
                variant="ghost"
                :size="size"
                :class="mergeDataListUiClass(undefined, undefined, dataListFilterUi?.preset)"
                @click="applyScalarPreset(preset.value)"
              >
                {{ preset.label }}
              </UButton>
            </div>

            <UInputDate
              v-if="
                filterUi.scalar.display === 'input' || filterUi.scalar.display === 'input-calendar'
              "
              :model-value="localDate"
              leading
              :fixed="filterUi.scalar.input.fixed"
              :highlight="filterUi.scalar.input.highlight"
              :granularity="filterUi.scalar.input.granularity"
              :hide-time-zone="filterUi.scalar.input.hideTimeZone"
              :hour-cycle="filterUi.scalar.input.hourCycle"
              leading-icon="i-lucide-calendar-days"
              :size="size"
              class="w-full"
              @update:model-value="typeSingleDate"
            />

            <UCalendar
              v-if="
                filterUi.scalar.display === 'calendar' ||
                filterUi.scalar.display === 'input-calendar'
              "
              :model-value="localDate"
              :size="size"
              :calendar-label="internals.filters.getFilterLabelText({ label: definition.label })"
              :fixed-weeks="filterUi.scalar.calendar.fixedWeeks"
              :ui="{
                root: mergeDataListUiClass(
                  'border-0 bg-transparent p-0',
                  undefined,
                  dataListFilterUi?.calendar,
                ),
                cellTrigger: 'rounded-md',
              }"
              @update:model-value="pickSingleDate"
            />
          </div>

          <div
            v-if="!autoCommit"
            :class="
              mergeDataListUiClass(
                `flex items-center border-t border-default ${sizeClasses.footer} ${operator === 'between' ? 'justify-between' : 'justify-end'}`,
                undefined,
                dataListFilterUi?.footer,
              )
            "
          >
            <UButton
              v-if="operator === 'between'"
              color="neutral"
              variant="ghost"
              :size="size"
              :label="filterUi.actions.clear"
              :ui="{ base: dataListFilterUi?.clear }"
              @click="clearFilter"
            />
            <div :class="['flex items-center', geometry.toolbarGap]">
              <UButton
                v-if="operator !== 'between'"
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
