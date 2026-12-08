<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import URadioGroup from '@nuxt/ui/components/RadioGroup.vue'
import USkeleton from '@nuxt/ui/components/Skeleton.vue'
import { computed, ref } from 'vue'

import { isBoolean, isNullish } from '../../../../shared/utils/predicate'
import { useDataListUi } from '../../../composables/use-data-list-ui'
import { useFilterTagSession } from '../../../composables/use-filter-tag-session'
import { useTableFilterOptions } from '../../../composables/use-table-filter-options'
import { useTableInternals } from '../../../composables/use-table-internals'
import type { TableBooleanFilterDefinition, TableBooleanFilterOperator } from '../../../types'
import {
  mergeDataListUiClass,
  resolveDataListControlGeometry,
  resolveBooleanFilterUi,
  resolveFilterEditorSizeClasses,
  resolveFilterTriggerIcon,
} from '../../../utils'
import FilterEditorHeader from '../shared/filter-editor-header.vue'
import FilterPopoverShell from '../shared/filter-popover-shell.vue'
import TableFilterTrigger from '../shared/filter-trigger-tag.vue'

const props = withDefaults(
  defineProps<{
    definition: TableBooleanFilterDefinition
    dynamic?: boolean
    session?: boolean
    embedded?: boolean
    header?: boolean
  }>(),
  { header: true },
)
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
const searchQuery = ref<string>('')
const isSessionOpen = ref<boolean>(false)
const isContentReady = ref<boolean>(false)
const localValue = ref<boolean | null>(null)

const optionSource = useTableFilterOptions({
  active: computed(() => isSessionOpen.value),
  definition: props.definition,
  filters: internals.filters,
  queryContent: internals.queryContent,
  ready: isContentReady,
  schema: internals.schema,
  searchQuery,
})

const preview = computed(() =>
  internals.filters.getFilterPreview({
    entries: optionSource.sourceEntries.value,
    key: props.definition.key,
  }),
)

const operator = computed<TableBooleanFilterOperator>(() => {
  const value = internals.filters.getFilterOperator({
    key: props.definition.key,
  })

  return value === 'isNot' ? 'isNot' : 'is'
})

const filterUi = computed(() => resolveBooleanFilterUi(props.definition, operator.value))

const entries = computed(() =>
  optionSource.filteredEntries.value
    .filter((entry) => isBoolean(entry.value))
    .map((entry) => ({
      ...entry,
      icon: entry.value === true ? filterUi.value.icons.true : filterUi.value.icons.false,
      label: entry.value === true ? filterUi.value.labels.true : filterUi.value.labels.false,
      selected: localValue.value === entry.value,
    })),
)

const radioItems = computed(() =>
  entries.value.map((entry) => ({
    color: entry.color,
    count: entry.count,
    icon: entry.icon,
    label: entry.label,
    value: String(entry.value),
  })),
)

const radioValue = computed({
  get: () => (isNullish(localValue.value) ? undefined : String(localValue.value)),
  set: (value: string | undefined) => {
    if (value === 'true') {
      localValue.value = true
    } else if (value === 'false') {
      localValue.value = false
    } else {
      return
    }

    if (filterUi.value.commitMode === 'auto') {
      applyFilter()
    }
  },
})

const session = useFilterTagSession({
  dynamic: props.dynamic,
  embedded: props.embedded,
  hasCommittedState: () =>
    !isNullish(internals.filters.getActiveFilterState({ key: props.definition.key })),
  isOpen: isSessionOpen,
  onClose: () => {
    isContentReady.value = false
  },
  onDismiss: () => emit('dismiss'),
  onOpen: initLocalState,
  onSessionClosed: () => emit('sessionClosed'),
  session: props.session,
})

function initLocalState() {
  const committedRule = internals.filters.getFilterState({
    key: props.definition.key,
  })

  if (committedRule?.value === true || committedRule?.value === false) {
    localValue.value = committedRule.value
    return
  }

  localValue.value = null
}

function handleActivate() {
  session.open()
}

function handleContentMounted() {
  isContentReady.value = true
}

function applyFilter() {
  if (isNullish(localValue.value)) {
    internals.filters.clearFilter({ key: props.definition.key })
  } else {
    internals.filters.setScalarFilterValue({
      key: props.definition.key,
      value: localValue.value,
    })
  }

  session.close()
}

function clearFilter() {
  internals.filters.clearFilter({ key: props.definition.key })
  session.close()
}
</script>

<template>
  <FilterPopoverShell
    :open="session.isOpen.value"
    :anchored="!$slots.trigger"
    :embedded="embedded"
    :content-class="
      mergeDataListUiClass(
        `${sizeClasses.editor} overflow-hidden p-0`,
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
        operator-label="is"
        :operator-items="[]"
        :preview-tags="preview.tags"
        :preview-entries="preview.entries"
        :preview-summary="preview.summary"
        :dynamic="dynamic"
        :active="preview.active"
        @activate="handleActivate"
        @clear="clearFilter"
      />
    </slot>

    <template #content>
      <div
        :class="
          mergeDataListUiClass(
            `${sizeClasses.editor} w-full min-w-0 max-w-full bg-default`,
            undefined,
            dataListFilterUi?.editor,
          )
        "
        @vue:mounted="handleContentMounted"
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
        <div
          :class="mergeDataListUiClass(sizeClasses.scrollArea, undefined, dataListFilterUi?.list)"
        >
          <URadioGroup
            v-model="radioValue"
            :items="radioItems"
            color="neutral"
            variant="list"
            :size="size"
            :ui="{
              root: 'w-full',
              fieldset: 'grid gap-0.5',
              item: mergeDataListUiClass(
                `relative flex items-center rounded-md transition-colors hover:bg-elevated data-[state=checked]:bg-elevated ${sizeClasses.option}`,
                undefined,
                dataListFilterUi?.option,
              ),
              container: 'self-center',
              base: 'cursor-pointer',
              wrapper: 'min-w-0 flex-1',
              label: mergeDataListUiClass(
                `w-full cursor-pointer text-default before:absolute before:inset-0 ${sizeClasses.optionLabel}`,
                undefined,
                dataListFilterUi?.optionLabel,
              ),
            }"
          >
            <template #label="{ item }">
              <div :class="['flex min-w-0 items-center', geometry.toolbarGap]">
                <UIcon
                  v-if="typeof item.icon === 'string'"
                  :name="item.icon"
                  :class="
                    mergeDataListUiClass(
                      `${sizeClasses.optionIcon} shrink-0 text-muted`,
                      undefined,
                      dataListFilterUi?.optionIcon,
                    )
                  "
                />

                <span class="min-w-0 flex-1 truncate">
                  {{ item.label }}
                </span>
                <USkeleton v-if="optionSource.isCountLoading.value" class="h-3.5 w-6 shrink-0" />
                <span
                  v-else-if="item.count != null"
                  :class="
                    mergeDataListUiClass(
                      'shrink-0 text-muted',
                      undefined,
                      dataListFilterUi?.optionCount,
                    )
                  "
                >
                  {{ item.count }}
                </span>
              </div>
            </template>
          </URadioGroup>
        </div>

        <div
          v-if="filterUi.commitMode !== 'auto'"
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
    </template>
  </FilterPopoverShell>
</template>
