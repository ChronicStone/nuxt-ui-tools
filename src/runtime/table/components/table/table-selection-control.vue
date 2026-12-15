<script setup lang="ts">
import theme from '#build/ui/checkbox'
import UIcon from '@nuxt/ui/components/Icon.vue'
import { tv } from '@nuxt/ui/utils/tv'
import { useAppConfig } from 'nuxt/app'
import { computed } from 'vue'

import { useDataListUi } from '../../composables/use-data-list-ui'
import { useTableRowLabels } from '../../composables/use-table-row-labels'
import type { DataListCheckboxProps, GenericObject } from '../../types'
import { mergeDataListProps, mergeDataListUiClass } from '../../utils'

const props = defineProps<{
  modelValue: boolean | 'indeterminate'
  /** The record this checkbox selects; without one it selects every row. */
  row?: GenericObject
  /** Where the record sits in the rendered rows: it names the record when the schema has no `rowLabel`. */
  index?: number
  /** Names what it selects when that is neither one record nor every row. */
  label?: string
}>()
const emit = defineEmits<{
  toggle: [event: MouseEvent]
}>()
const appConfig = useAppConfig() as { ui?: { checkbox?: object; icons?: Record<string, string> } }
const dataListUi = useDataListUi()
const labels = useTableRowLabels()
const areaClass = computed(() =>
  mergeDataListUiClass(
    // The box stays 18px; a centred 24px layer around it takes the click (WCAG 2.5.8 target size).
    "nut-dl-select relative inline-flex items-center before:absolute before:top-1/2 before:left-1/2 before:size-6 before:-translate-1/2 before:content-['']",
    undefined,
    dataListUi.ui.value.table?.ui?.selectControl,
  ),
)
const ariaLabel = computed(
  () =>
    props.label ??
    (props.row
      ? labels.selectRow({ index: props.index ?? 0, row: props.row })
      : labels.selectAll()),
)
const checkboxProps = computed(() =>
  mergeDataListProps<DataListCheckboxProps>(
    { color: 'primary', size: dataListUi.controlSize.value },
    dataListUi.ui.value.table?.props?.checkbox,
  ),
)
const state = computed(() =>
  props.modelValue === 'indeterminate'
    ? 'indeterminate'
    : props.modelValue
      ? 'checked'
      : 'unchecked',
)
// The checkbox is drawn here with Nuxt UI's own checkbox theme instead of UCheckbox: its
// indicator leaves through reka's Presence, which reads each row's computed style one after the
// other, so unticking every row of a page blocked the page for about half a second.
const ui = computed(() =>
  tv({ extend: tv(theme), ...appConfig.ui?.checkbox })({
    color: checkboxProps.value.color,
    disabled: checkboxProps.value.disabled,
    indicator: 'start',
    size: checkboxProps.value.size,
  }),
)
const slotClass = computed(
  () => (checkboxProps.value.ui ?? {}) as Partial<Record<keyof typeof theme.slots, unknown>>,
)
const icon = computed(() =>
  state.value === 'indeterminate'
    ? (checkboxProps.value.indeterminateIcon ?? appConfig.ui?.icons?.minus ?? 'i-lucide-minus')
    : (checkboxProps.value.icon ?? appConfig.ui?.icons?.check ?? 'i-lucide-check'),
)

function toggle(event: MouseEvent) {
  event.preventDefault()
  event.stopPropagation()
  emit('toggle', event)
}
</script>

<template>
  <span :class="areaClass" @click="toggle">
    <span data-slot="root" :class="ui.root({ class: [slotClass.root, 'nut-dl-check'] })">
      <span data-slot="container" :class="ui.container({ class: slotClass.container })">
        <button
          type="button"
          role="checkbox"
          data-slot="base"
          :aria-checked="state === 'indeterminate' ? 'mixed' : state === 'checked'"
          :aria-label="ariaLabel"
          :data-state="state"
          :disabled="checkboxProps.disabled || undefined"
          :class="ui.base({ class: slotClass.base })"
          @keydown.enter.prevent
        >
          <span
            v-if="state !== 'unchecked'"
            data-slot="indicator"
            :data-state="state"
            :class="ui.indicator({ class: slotClass.indicator })"
            style="pointer-events: none"
          >
            <UIcon :name="icon" data-slot="icon" :class="ui.icon({ class: slotClass.icon })" />
          </span>
        </button>
      </span>
    </span>
  </span>
</template>
