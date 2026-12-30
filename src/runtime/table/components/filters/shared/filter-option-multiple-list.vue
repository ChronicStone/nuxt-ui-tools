<script setup lang="ts">
import UCheckbox from '@nuxt/ui/components/Checkbox.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import USkeleton from '@nuxt/ui/components/Skeleton.vue'
import { computed } from 'vue'
import type { VNodeChild } from 'vue'

import { useUiToolsLocale } from '#ui-tools/i18n'

import { useDataListUi } from '../../../composables/use-data-list-ui'
import { TABLE_FILTER_NONE_VALUE } from '../../../constants/query-state'
import type {
  DataListCheckboxProps,
  DataListControlSize,
  DataListFilterEditorUi,
  TableFilterOptionEntry,
  TableResolvedFilterOptionEntry,
} from '../../../types'
import {
  mergeDataListProps,
  mergeDataListUiClass,
  resolveDataListControlGeometry,
  resolveFilterEditorSizeClasses,
} from '../../../utils'
import FilterOptionTrailing from './filter-option-trailing'

interface FilterOptionMultipleListSection {
  key: string
  entries: (TableResolvedFilterOptionEntry & { selected?: boolean; icon?: string })[]
  dividerBefore?: boolean
}

const props = withDefaults(
  defineProps<{
    sections: FilterOptionMultipleListSection[]
    showCounts: boolean
    countLoading: boolean
    selectedIcon?: string
    truncate?: boolean
    renderTrailing?: (entry: TableFilterOptionEntry) => VNodeChild
    /** Whether every option in view is picked; `null` leaves the « Select all » row out. */
    selectAll?: boolean | 'indeterminate' | null
    size?: DataListControlSize
    ui?: DataListFilterEditorUi
  }>(),
  { selectAll: null, truncate: true },
)

const emit = defineEmits<{
  select: [
    options: {
      event: MouseEvent
      entry: TableResolvedFilterOptionEntry & { selected?: boolean; icon?: string }
      index: number
      sectionKey: string
    },
  ]
  toggleAll: []
}>()

const { t } = useUiToolsLocale()
const dataListUi = useDataListUi()
const size = computed(
  () => props.size ?? dataListUi.ui.value.filterTags?.size ?? dataListUi.controlSize.value,
)
const ui = computed(() => props.ui ?? dataListUi.ui.value.filterTags?.ui)
const sizeClasses = computed(() => resolveFilterEditorSizeClasses(size.value))
const checkboxProps = computed(() =>
  mergeDataListProps<DataListCheckboxProps>(
    { color: 'primary' },
    dataListUi.ui.value.filterTags?.props?.optionCheckbox,
  ),
)
const geometry = computed(() => resolveDataListControlGeometry(size.value))
</script>

<template>
  <div :class="mergeDataListUiClass('grid grid-cols-1 gap-0.5', undefined, ui?.list)">
    <template v-if="props.selectAll !== null">
      <div
        :class="
          mergeDataListUiClass(
            `nut-dl-option flex min-w-0 cursor-pointer items-center rounded-md text-left text-default outline-none transition-colors hover:bg-elevated ${sizeClasses.option}`,
            undefined,
            ui?.option,
          )
        "
        data-filter-option-select-all
        @click="emit('toggleAll')"
      >
        <UCheckbox
          :model-value="props.selectAll"
          v-bind="checkboxProps"
          :size="size"
          :aria-label="t('table.filters.options.selectAll')"
          :icon="props.selectedIcon"
          :ui="{ base: ui?.optionCheckbox }"
          @click.stop="emit('toggleAll')"
        />
        <span
          :class="
            mergeDataListUiClass(
              `min-w-0 flex-1 truncate ${sizeClasses.optionLabel}`,
              undefined,
              ui?.optionLabel,
            )
          "
        >
          {{ t('table.filters.options.selectAll') }}
        </span>
      </div>
      <div
        :class="mergeDataListUiClass('my-1 border-t border-default', undefined, ui?.listDivider)"
      />
    </template>

    <template v-for="section in props.sections" :key="section.key">
      <div
        v-if="section.dividerBefore && section.entries.length"
        :class="mergeDataListUiClass('my-1 border-t border-default', undefined, ui?.listDivider)"
      />

      <div
        v-for="(entry, index) in section.entries"
        :key="entry.value == null ? entry.label : String(entry.value)"
        :class="
          mergeDataListUiClass(
            `nut-dl-option flex min-w-0 cursor-pointer items-center rounded-md text-left outline-none transition-colors hover:bg-elevated ${sizeClasses.option} ${entry.selected ? 'text-highlighted' : 'text-default'}`,
            undefined,
            ui?.option,
          )
        "
        @click="emit('select', { event: $event, entry, index, sectionKey: section.key })"
      >
        <UCheckbox
          :model-value="entry.selected ?? false"
          v-bind="checkboxProps"
          :size="size"
          :aria-label="entry.label"
          :icon="props.selectedIcon"
          :ui="{ base: ui?.optionCheckbox }"
          @click.stop="emit('select', { event: $event, entry, index, sectionKey: section.key })"
        />

        <button
          type="button"
          :class="['flex min-w-0 flex-1 items-center text-left', geometry.toolbarGap]"
        >
          <span
            v-if="entry.color"
            class="nut-dl-option__dot size-[7px] shrink-0 rounded-full"
            :style="{ background: entry.color }"
            aria-hidden="true"
          />
          <UIcon
            v-else-if="entry.icon"
            :name="entry.icon"
            :class="
              mergeDataListUiClass(
                `${sizeClasses.optionIcon} shrink-0 text-muted`,
                undefined,
                ui?.optionIcon,
              )
            "
          />
          <span
            :class="
              mergeDataListUiClass(
                `min-w-0 flex-1 ${sizeClasses.optionLabel} ${props.truncate ? 'truncate' : ''}`,
                undefined,
                ui?.optionLabel,
              )
            "
            :title="entry.label"
          >
            {{ entry.label }}
          </span>
        </button>

        <FilterOptionTrailing
          v-if="props.renderTrailing"
          :entry="entry"
          :render="props.renderTrailing"
        />

        <USkeleton
          v-if="
            props.showCounts &&
            (props.countLoading || (entry.count == null && entry.value !== TABLE_FILTER_NONE_VALUE))
          "
          :class="[sizeClasses.skeletonCount, 'shrink-0 rounded-full']"
        />
        <span
          v-else-if="
            props.showCounts && (entry.count != null || entry.value !== TABLE_FILTER_NONE_VALUE)
          "
          :class="mergeDataListUiClass('shrink-0 text-muted', undefined, ui?.optionCount)"
        >
          {{ entry.count ?? 0 }}
        </span>
      </div>
    </template>
  </div>
</template>
