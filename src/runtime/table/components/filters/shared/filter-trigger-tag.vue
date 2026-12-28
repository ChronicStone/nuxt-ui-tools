<script setup lang="ts">
import UBadge from '@nuxt/ui/components/Badge.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import UFieldGroup from '@nuxt/ui/components/FieldGroup.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import { computed, useAttrs } from 'vue'

import { useDataListUi } from '../../../composables/use-data-list-ui'
import type { DataListBadgeProps, DataListButtonProps, TableFilterOperator } from '../../../types'
import {
  mergeDataListProps,
  mergeDataListUiClass,
  resolveDataListControlGeometry,
  resolveDataListNestedControlSize,
} from '../../../utils'

defineOptions({ inheritAttrs: false })
const props = defineProps<{
  label: string
  leadingIcon: string
  operator: TableFilterOperator
  operatorLabel: string
  operatorItems: { label: string; value: TableFilterOperator }[]
  previewTags?: string[]
  previewEntries?: { label: string; icon?: string; color?: string }[]
  previewSummary?: string
  active?: boolean
  dynamic?: boolean
}>()

const emit = defineEmits<{
  activate: [operator: TableFilterOperator]
  requestMatchMode: []
  clear: []
}>()

/**
 * The tag is the popover's trigger: Reka places the editor on it, names the dialog after it, and keeps
 * the editor open when it is pressed. What Reka says about the popup is for the buttons that open it,
 * not for the `div` around them.
 */
const attrs = useAttrs()

function popupAttrs() {
  return {
    'aria-controls': attrs['aria-controls'],
    'aria-expanded': attrs['aria-expanded'],
    'aria-haspopup': attrs['aria-haspopup'],
  }
}

const showMatchMode = computed(() => props.operatorItems.length > 1)
const showOperatorPickerFirst = computed(() => !props.active && showMatchMode.value)
const dataListUi = useDataListUi()
const size = computed(() => dataListUi.ui.value.filterTags?.size ?? dataListUi.controlSize.value)
const nestedSize = computed(() => resolveDataListNestedControlSize(size.value))
const geometry = computed(() => resolveDataListControlGeometry(size.value))
const ui = computed(() => dataListUi.ui.value.filterTags?.ui)
const controlProps = computed(() => dataListUi.ui.value.filterTags?.props)
const triggerProps = computed(() =>
  mergeDataListProps<DataListButtonProps>(
    { color: 'neutral', size: size.value, variant: 'ghost' },
    controlProps.value?.trigger,
  ),
)
const activeProps = computed(() =>
  mergeDataListProps<DataListButtonProps>(
    { color: 'neutral', size: size.value, variant: 'ghost' },
    controlProps.value?.activeTrigger,
  ),
)
const operatorProps = computed(() =>
  mergeDataListProps<DataListButtonProps>(activeProps.value, controlProps.value?.operatorTrigger),
)
const valueProps = computed(() =>
  mergeDataListProps<DataListButtonProps>(activeProps.value, controlProps.value?.value),
)
const dismissProps = computed(() =>
  mergeDataListProps<DataListButtonProps>(activeProps.value, controlProps.value?.dismiss),
)
const badgeProps = computed(() =>
  controlProps.value?.previewBadge
    ? mergeDataListProps<DataListBadgeProps>(
        { color: 'neutral', size: nestedSize.value, variant: 'subtle' },
        controlProps.value.previewBadge,
      )
    : null,
)
const DORMANT_CLASS =
  'nut-dl-tag nut-dl-tag--dormant min-w-0 shrink-0 border border-dashed border-[var(--ui-border-accented)] text-muted hover:text-default hover:border-[var(--ui-text-dimmed)]'
const previewItems = computed<{ label: string; icon?: string; color?: string }[]>(() =>
  props.previewEntries?.length
    ? props.previewEntries
    : (props.previewTags ?? []).map((label) => ({ label })),
)
const labelClass = computed(() => `flex min-w-0 items-center ${geometry.value.toolbarGap}`)
</script>

<template>
  <div
    v-bind="$attrs"
    :type="undefined"
    :aria-controls="undefined"
    :aria-expanded="undefined"
    :aria-haspopup="undefined"
    :class="
      mergeDataListUiClass(
        // A chip keeps its labels whole: in a wrapping bar it moves to the next line instead of
        // squeezing every value (« Nouve… · En co… »). It still never outgrows the bar.
        'nut-dl-tag-wrap inline-flex min-w-0 max-w-full shrink-0 align-top',
        undefined,
        ui?.root,
      )
    "
  >
    <template v-if="showOperatorPickerFirst">
      <UButton
        v-bind="{ ...triggerProps, ...popupAttrs() }"
        :ui="{ base: mergeDataListUiClass(DORMANT_CLASS, undefined, ui?.trigger) }"
        @click.stop="emit('requestMatchMode')"
      >
        <span :class="mergeDataListUiClass(labelClass, undefined, ui?.label)">
          <UIcon
            v-if="controlProps?.icon !== false"
            :name="props.leadingIcon"
            :class="[geometry.icon, 'shrink-0 text-muted']"
          />
          <span class="truncate">{{ props.label }}</span>
        </span>
      </UButton>
    </template>

    <UButton
      v-else-if="!props.active"
      v-bind="{ ...triggerProps, ...popupAttrs() }"
      :ui="{ base: mergeDataListUiClass(DORMANT_CLASS, undefined, ui?.trigger) }"
      @click.stop="emit('activate', props.operator)"
    >
      <span :class="mergeDataListUiClass(labelClass, undefined, ui?.label)">
        <UIcon
          v-if="controlProps?.icon !== false"
          :name="props.leadingIcon"
          :class="[geometry.icon, 'shrink-0 text-muted']"
        />
        <span class="truncate">{{ props.label }}</span>
      </span>
    </UButton>

    <UFieldGroup
      v-else
      :size="size"
      :class="
        mergeDataListUiClass(
          'nut-dl-tag nut-dl-tag--active min-w-0 max-w-full rounded-md ring ring-inset ring-default',
          undefined,
          ui?.activeRoot,
        )
      "
    >
      <UButton
        v-bind="{ ...activeProps, ...popupAttrs() }"
        :ui="{
          base: mergeDataListUiClass(
            'nut-dl-tag__label min-w-0 shrink-0 pr-1 text-muted hover:bg-transparent',
            undefined,
            ui?.activeTrigger,
          ),
        }"
        @click.stop="emit('activate', props.operator)"
      >
        <span :class="mergeDataListUiClass(labelClass, undefined, ui?.label)">
          <UIcon
            v-if="controlProps?.icon !== false"
            :name="props.leadingIcon"
            :class="[geometry.icon, 'shrink-0 text-muted']"
          />
          <span class="truncate">{{ props.label }}</span>
        </span>
      </UButton>

      <UButton
        v-if="showMatchMode"
        v-bind="{ ...operatorProps, ...popupAttrs() }"
        :label="props.operatorLabel"
        trailing-icon="i-lucide-chevron-down"
        :ui="{ base: mergeDataListUiClass('shrink-0', undefined, ui?.operatorTrigger) }"
        @click.stop="emit('requestMatchMode')"
      />

      <UButton
        v-bind="{ ...valueProps, ...popupAttrs() }"
        :ui="{
          base: mergeDataListUiClass(
            'nut-dl-tag__value min-w-0 max-w-[min(22rem,45vw)] overflow-hidden px-1 hover:bg-transparent',
            undefined,
            ui?.value,
          ),
        }"
        @click.stop="emit('activate', props.operator)"
      >
        <span class="flex min-w-0 items-center gap-[5px] overflow-hidden">
          <template v-if="badgeProps">
            <UBadge
              v-for="item in previewItems"
              :key="item.label"
              v-bind="badgeProps"
              class="nut-dl-tag__badge max-w-28 min-w-0 shrink"
            >
              <span class="truncate">{{ item.label }}</span>
            </UBadge>
          </template>
          <template v-else>
            <template v-for="(item, index) in previewItems" :key="item.label">
              <span
                v-if="index && !item.color"
                class="nut-dl-tag__sep text-dimmed"
                aria-hidden="true"
                >·</span
              >
              <!-- When the chips overflow the value cap, the last one gives way (ellipsis, full label in
                   its title): the others keep their whole label instead of each losing a few pixels. -->
              <span
                class="nut-dl-tag__text flex min-w-0 items-center gap-[5px] font-medium text-highlighted"
                :class="index === previewItems.length - 1 ? 'shrink' : 'shrink-[0.05]'"
              >
                <span
                  v-if="item.color"
                  class="nut-dl-tag__dot size-[7px] shrink-0 rounded-full"
                  :style="{ background: item.color }"
                  aria-hidden="true"
                />
                <UIcon
                  v-else-if="item.icon"
                  :name="item.icon"
                  class="size-3.5 shrink-0 text-muted"
                />
                <!-- One value takes the whole value width (« RS6905 · VTest Business English - 4
                     Skills »); several share it, up to 14rem each. -->
                <span
                  class="truncate"
                  :class="previewItems.length > 1 ? 'max-w-56' : 'max-w-none'"
                  :title="item.label"
                  >{{ item.label }}</span
                >
              </span>
            </template>
          </template>

          <span v-if="props.previewSummary" class="min-w-0 truncate">
            {{ props.previewSummary }}
          </span>

          <span
            v-if="!(props.previewTags?.length ?? 0) && !props.previewSummary"
            class="truncate text-muted"
          >
            Select…
          </span>
        </span>
      </UButton>

      <UButton
        v-bind="props.dynamic ? dismissProps : { ...dismissProps, ...popupAttrs() }"
        :icon="props.dynamic ? 'i-lucide-x' : 'i-lucide-chevron-down'"
        square
        :aria-label="props.dynamic ? 'Clear filter' : props.label"
        :ui="{
          base: mergeDataListUiClass(
            'nut-dl-tag__dismiss min-w-6 shrink-0 justify-center pl-0.5 text-dimmed hover:bg-transparent hover:text-default',
            undefined,
            ui?.dismiss,
          ),
          leadingIcon: 'size-3',
        }"
        @pointerdown.stop
        @click.stop="props.dynamic ? emit('clear') : emit('activate', props.operator)"
      />
    </UFieldGroup>
  </div>
</template>

<style>
.nut-dl-tag--active {
  --nut-dl-tag-bg: var(--ui-bg-elevated);
  background-color: var(--nut-dl-tag-bg);
  transition: background-color 0.12s ease;
}
.nut-dl-tag--active:hover {
  --tw-ring-color: var(--ui-border-accented);
  background-color: color-mix(in srgb, var(--nut-dl-tag-bg), var(--ui-text-highlighted) 6%);
}
/* The buttons of a tag touch each other: the ring stays inside the one that has the focus, or the next cuts it. */
.nut-dl-tag--active > button:focus-visible {
  border-radius: calc(var(--ui-radius) * 1.5);
  outline: 2px solid color-mix(in srgb, var(--ui-primary) 50%, transparent);
  outline-offset: -2px;
}
</style>
