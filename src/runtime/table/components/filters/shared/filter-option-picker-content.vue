<script setup lang="ts">
import UIcon from '@nuxt/ui/components/Icon.vue'
import { useMediaQuery } from '@vueuse/core'
import { computed } from 'vue'

import { useUiToolsLocale } from '#ui-tools/i18n'

import { isNullish } from '../../../../shared/utils/predicate'
import type { useOptionFilterEditorState } from '../../../composables/use-option-filter-editor-state'
import { TABLE_FILTER_NONE_VALUE } from '../../../constants/query-state'
import type { DataListControlSize, DataListFilterEditorUi } from '../../../types'
import FilterOptionListEnd from './filter-option-list-end.vue'
import FilterOptionLoadingList from './filter-option-loading-list.vue'
import FilterOptionMultipleList from './filter-option-multiple-list.vue'
import FilterOptionSingleList from './filter-option-single-list.vue'
import FilterOptionTreeContent from './filter-option-tree-content.vue'
import FilterSearchablePanel from './filter-searchable-panel.vue'

interface FilterOptionMultipleListSection {
  key: string
  entries: ReturnType<typeof useOptionFilterEditorState>['displayEntries']['value'][number][]
  dividerBefore?: boolean
}

const props = defineProps<{
  state: ReturnType<typeof useOptionFilterEditorState>
  sections?: FilterOptionMultipleListSection[]
  size?: DataListControlSize
  ui?: DataListFilterEditorUi
}>()

const searchQuery = defineModel<string>('searchQuery', { default: '' })
const { t } = useUiToolsLocale()
const countsSkipped = computed(() => props.state.optionSource.countsSkipped.value)
const showEmpty = computed(
  () =>
    !props.state.optionSource.isLoading.value &&
    (props.state.filterUi.value.presentation === 'tree'
      ? !props.state.visibleTreeEntries.value.length
      : !props.state.displayEntries.value.length),
)
/**
 * Past the server's count cap a facet-only list has no values at all: nothing to search or pick, so
 * the editor drops its search field and says what to do instead of showing an empty state.
 */
const listSkipped = computed(
  () => countsSkipped.value && showEmpty.value && !searchQuery.value.trim(),
)

/** Without caller sections, the `source.none` entry still gets its own first section. */
const defaultSections = computed<FilterOptionMultipleListSection[]>(() => {
  const entries = props.state.displayEntries.value
  const none = entries.filter((entry) => entry.value === TABLE_FILTER_NONE_VALUE)
  if (!none.length) return [{ entries, key: 'default' }]
  return [
    { entries: none, key: 'none' },
    {
      dividerBefore: true,
      entries: entries.filter((entry) => entry.value !== TABLE_FILTER_NONE_VALUE),
      key: 'default',
    },
  ]
})
const finePointer = useMediaQuery('(pointer: fine)')
const flatRadioValue = defineModel<string | undefined>('flatRadioValue', { default: undefined })
const treeRadioValue = defineModel<string | undefined>('treeRadioValue', { default: undefined })

const emit = defineEmits<{
  selectEntry: [
    options: {
      event: MouseEvent
      value: string | number | boolean
      index: number
      sectionKey: string
    },
  ]
  toggleTreeEntry: [entryId: string]
  toggleExpanded: [entryId: string]
}>()

function handleSelect(options: {
  event: MouseEvent
  entry: { value?: string | number | boolean }
  index: number
  sectionKey: string
}) {
  if (isNullish(options.entry.value)) {
    return
  }

  emit('selectEntry', {
    event: options.event,
    index: options.index,
    sectionKey: options.sectionKey,
    value: options.entry.value,
  })
}
</script>

<template>
  <FilterSearchablePanel
    v-model:search-query="searchQuery"
    :searchable="props.state.filterUi.value.searchable && !listSkipped"
    :autofocus="props.state.filterUi.value.searchable && !listSkipped && finePointer"
    :search-placeholder="props.state.filterUi.value.labels.searchPlaceholder"
    :search-loading="props.state.optionSource.isStaleLoading.value"
    :show-empty="showEmpty && !listSkipped"
    :empty-label="props.state.filterUi.value.labels.empty"
    :size="props.size"
    :ui="props.ui"
  >
    <template v-if="props.state.filterUi.value.presentation === 'tree'">
      <FilterOptionLoadingList
        v-if="props.state.optionSource.isLoading.value"
        :size="props.size"
        :ui="props.ui"
        indicator="checkbox"
      />
      <FilterOptionTreeContent
        v-else
        v-model="treeRadioValue"
        :entries="props.state.visibleTreeEntries.value"
        :items="props.state.treeRadioItems.value"
        :multiple="props.state.filterUi.value.selection.mode === 'multiple'"
        :count-loading="
          props.state.optionSource.showCounts.value && props.state.optionSource.isCountLoading.value
        "
        :selected-icon="props.state.filterUi.value.row.selectedIcon"
        :size="props.size"
        :ui="props.ui"
        @toggle-entry="emit('toggleTreeEntry', $event)"
        @toggle-expanded="emit('toggleExpanded', $event)"
      />
    </template>

    <template v-else-if="props.state.filterUi.value.selection.mode === 'multiple'">
      <FilterOptionLoadingList
        v-if="props.state.optionSource.isLoading.value"
        :size="props.size"
        :ui="props.ui"
        indicator="checkbox"
      />
      <FilterOptionMultipleList
        v-else
        :sections="props.sections ?? defaultSections"
        :show-counts="props.state.optionSource.showCounts.value"
        :count-loading="props.state.optionSource.isCountLoading.value"
        :selected-icon="props.state.filterUi.value.row.selectedIcon"
        :truncate="props.state.filterUi.value.row.truncate"
        :render-trailing="props.state.filterUi.value.row.renderTrailing"
        :select-all="props.state.selectAllState.value"
        :size="props.size"
        :ui="props.ui"
        @select="handleSelect($event)"
        @toggle-all="props.state.toggleAll()"
      />
    </template>

    <template v-else>
      <FilterOptionLoadingList
        v-if="props.state.optionSource.isLoading.value"
        :size="props.size"
        :ui="props.ui"
        indicator="radio"
      />
      <FilterOptionSingleList
        v-else
        v-model="flatRadioValue"
        :items="props.state.flatRadioItems.value"
        :count-loading="
          props.state.optionSource.showCounts.value && props.state.optionSource.isCountLoading.value
        "
        :render-trailing="props.state.filterUi.value.row.renderTrailing"
        :size="props.size"
        :ui="props.ui"
      />
    </template>

    <div
      v-if="listSkipped"
      class="nut-dl-editor__skipped flex items-start gap-2 px-2.5 py-2 text-[12.5px] leading-[18px]"
      role="status"
    >
      <UIcon
        name="i-lucide-list-filter"
        class="mt-px size-3.5 shrink-0 text-dimmed"
        aria-hidden="true"
      />
      <span class="grid gap-0.5">
        <span class="text-default">{{ t('table.filters.options.skipped') }}</span>
        <span class="text-dimmed">{{ t('table.filters.options.skippedHint') }}</span>
      </span>
    </div>

    <p
      v-if="countsSkipped && !showEmpty && !props.state.optionSource.isLoading.value"
      class="nut-dl-editor__note px-2.5 pt-1 pb-2 text-[11.5px] leading-4 text-dimmed"
    >
      {{ t('table.filters.options.countsSkipped') }}
    </p>

    <FilterOptionListEnd
      v-if="
        props.state.optionSource.remote.enabled.value && !props.state.optionSource.isLoading.value
      "
      :remote="props.state.optionSource.remote"
      :indicator="
        props.state.filterUi.value.selection.mode === 'multiple' ||
        props.state.filterUi.value.presentation === 'tree'
          ? 'checkbox'
          : 'radio'
      "
      :size="props.size"
      :ui="props.ui"
    />
  </FilterSearchablePanel>
</template>
