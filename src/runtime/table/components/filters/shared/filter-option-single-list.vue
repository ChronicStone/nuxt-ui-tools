<script setup lang="ts">
import UIcon from '@nuxt/ui/components/Icon.vue'
import URadioGroup from '@nuxt/ui/components/RadioGroup.vue'
import USkeleton from '@nuxt/ui/components/Skeleton.vue'
import { createReusableTemplate } from '@vueuse/core'
import { computed } from 'vue'
import type { VNodeChild } from 'vue'

import { useDataListUi } from '../../../composables/use-data-list-ui'
import type {
  DataListControlSize,
  DataListFilterEditorUi,
  TableFilterOptionEntry,
} from '../../../types'
import {
  mergeDataListUiClass,
  resolveDataListControlGeometry,
  resolveFilterEditorSizeClasses,
} from '../../../utils'
import type { toRowOptionEntry } from '../../../utils/filters/options'
import FilterOptionTrailing from './filter-option-trailing'

const props = defineProps<{
  items: {
    label: string
    value: string
    count?: number
    /** Counts are shown but this option's is not known yet. */
    countPending?: boolean
    icon?: string
    truncate?: boolean
    /** The option behind the radio item, for `renderTrailing`. */
    entry?: Parameters<typeof toRowOptionEntry>[0]
  }[]
  countLoading: boolean
  renderTrailing?: (entry: TableFilterOptionEntry) => VNodeChild
  size?: DataListControlSize
  ui?: DataListFilterEditorUi
}>()

const dataListUi = useDataListUi()
const size = computed(
  () => props.size ?? dataListUi.ui.value.filterTags?.size ?? dataListUi.controlSize.value,
)
const ui = computed(() => props.ui ?? dataListUi.ui.value.filterTags?.ui)
const sizeClasses = computed(() => resolveFilterEditorSizeClasses(size.value))
const geometry = computed(() => resolveDataListControlGeometry(size.value))

const [DefineCount, ReuseCount] = createReusableTemplate<{
  count?: number
  pending: boolean
}>()

const modelValue = defineModel<string | undefined>({
  default: undefined,
})
</script>

<template>
  <DefineCount v-slot="{ count, pending }">
    <USkeleton v-if="pending" :class="[sizeClasses.skeletonCount, 'shrink-0 rounded-full']" />
    <span v-else-if="count != null" class="shrink-0 text-muted">
      {{ count }}
    </span>
  </DefineCount>
  <URadioGroup
    v-if="items.length"
    v-model="modelValue"
    :items="items"
    color="neutral"
    variant="list"
    :size="size"
    :ui="{
      root: 'w-full',
      fieldset: mergeDataListUiClass('grid grid-cols-1 gap-0.5', undefined, ui?.list),
      item: mergeDataListUiClass(
        `relative flex min-w-0 cursor-pointer items-center rounded-md transition-colors hover:bg-elevated data-[state=checked]:bg-elevated ${sizeClasses.option}`,
        undefined,
        ui?.option,
      ),
      container: 'self-center',
      base: 'cursor-pointer',
      wrapper: props.renderTrailing
        ? `flex min-w-0 flex-1 items-center ${geometry.toolbarGap}`
        : 'min-w-0 flex-1',
      description: mergeDataListUiClass(
        `flex shrink-0 items-center ${geometry.toolbarGap} ${sizeClasses.optionLabel}`,
      ),
      label: mergeDataListUiClass(
        `w-full cursor-pointer text-default before:absolute before:inset-0 ${props.renderTrailing ? 'min-w-0 ' : ''}${sizeClasses.optionLabel}`,
        undefined,
        ui?.optionLabel,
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
              ui?.optionIcon,
            )
          "
        />

        <span class="min-w-0 flex-1 truncate" :title="item.label">
          {{ item.label }}
        </span>
        <ReuseCount
          v-if="!props.renderTrailing"
          :count="item.count"
          :pending="countLoading || !!item.countPending"
        />
      </div>
    </template>

    <!-- The label is the radio's click target, so interactive trailing content sits outside it. -->
    <template v-if="props.renderTrailing" #description="{ item }">
      <!-- Above the label's full-row hit area; the count stays under it and still selects. -->
      <span class="relative z-10 flex shrink-0 items-center empty:hidden">
        <FilterOptionTrailing
          v-if="item.entry"
          :entry="item.entry"
          :render="props.renderTrailing"
        />
      </span>
      <ReuseCount :count="item.count" :pending="countLoading || !!item.countPending" />
    </template>
  </URadioGroup>
</template>
