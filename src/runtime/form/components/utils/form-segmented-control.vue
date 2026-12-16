<script setup lang="ts">
import UIcon from '@nuxt/ui/components/Icon.vue'
import { computed, nextTick, useTemplateRef } from 'vue'

import type { FormOptionValue, FormSegmentedUi } from '../../types'
import { formOptionKey } from '../../utils/options'
import { mergeFormUiClass } from '../../utils/ui'

/** One choice of the control: what it writes, what it reads, its icon, and whether it is offered. */
export interface FormSegmentedItem {
  value: FormOptionValue
  label: string
  icon?: string
  disabled?: boolean
  /** Draws the label in the error color, such as a tab whose fields hold an error. */
  invalid?: boolean
}

/**
 * A track of a few choices side by side, the chosen one raised: the « Particulier | Organisation »
 * control, the switch between languages or views. It is a radio group (`role` tablist when it
 * swaps a panel below it): one tab stop on the chosen item, the arrow keys move and choose,
 * Home and End jump, a disabled choice is skipped. `md` is the height of the other controls (a
 * 3px track around 24px items), `sm` a smaller track for a header or a dense row. `fit` sizes the
 * track to its items, `fill` spreads them over the width it is given. Every label reserves its
 * chosen weight, so choosing never shifts the track.
 */
const props = withDefaults(
  defineProps<{
    modelValue: FormOptionValue | null | undefined
    items: readonly FormSegmentedItem[]
    width?: 'fit' | 'fill'
    size?: 'sm' | 'md'
    disabled?: boolean
    role?: 'radiogroup' | 'tablist'
    ui?: FormSegmentedUi
  }>(),
  { disabled: false, role: 'radiogroup', size: 'md', ui: undefined, width: 'fit' },
)

const emit = defineEmits<{
  'update:modelValue': [value: FormOptionValue]
  blur: [event: FocusEvent]
}>()

const track = useTemplateRef<HTMLElement>('track')
const enabled = computed(() => props.items.filter((item) => !props.disabled && !item.disabled))
/** The item that takes the tab stop: the chosen one, else the first one offered. */
const focusable = computed(
  () => enabled.value.find((item) => item.value === props.modelValue) ?? enabled.value[0],
)

const TRACK = {
  md: 'h-[30px] gap-0.5 rounded-[10px] p-[3px]',
  sm: 'h-6 gap-0.5 rounded-[8px] p-0.5',
} as const
const ITEM = {
  md: 'h-6 rounded-[7px] px-3 text-[13px] leading-[18px]',
  sm: 'h-5 rounded-[6px] px-2 text-[12px] leading-4',
} as const

function choose(item: FormSegmentedItem) {
  if (props.disabled || item.disabled || item.value === props.modelValue) return
  emit('update:modelValue', item.value)
}

function move(event: KeyboardEvent) {
  const values = enabled.value
  if (!values.length) return
  const index = values.findIndex((item) => item.value === props.modelValue)
  const step: Record<string, number | 'first' | 'last' | undefined> = {
    ArrowDown: 1,
    ArrowLeft: -1,
    ArrowRight: 1,
    ArrowUp: -1,
    End: 'last',
    Home: 'first',
  }
  const target = step[event.key]
  if (target === undefined) return
  event.preventDefault()
  const next =
    target === 'first'
      ? values[0]
      : target === 'last'
        ? values.at(-1)
        : values[(Math.max(index, 0) + target + values.length) % values.length]
  if (!next) return
  choose(next)
  void nextTick(() =>
    track.value
      ?.querySelector<HTMLElement>(`[data-value="${CSS.escape(formOptionKey(next.value))}"]`)
      ?.focus(),
  )
}
</script>

<template>
  <div
    ref="track"
    :role="role"
    :aria-disabled="disabled || undefined"
    :class="
      mergeFormUiClass(
        `inline-flex max-w-full items-center bg-elevated ${TRACK[size]} ${width === 'fill' ? 'flex w-full' : 'w-fit'}`,
        ui?.root,
      )
    "
    :data-size="size"
    :data-width="width"
    data-form-segmented
    @keydown="move"
  >
    <button
      v-for="item in items"
      :key="formOptionKey(item.value)"
      type="button"
      :role="role === 'tablist' ? 'tab' : 'radio'"
      :aria-checked="role === 'tablist' ? undefined : item.value === modelValue"
      :aria-selected="role === 'tablist' ? item.value === modelValue : undefined"
      :tabindex="!disabled && item === focusable ? 0 : -1"
      :disabled="disabled || item.disabled"
      :data-state="item.value === modelValue ? 'checked' : 'unchecked'"
      :data-value="formOptionKey(item.value)"
      :data-invalid="item.invalid || undefined"
      :class="
        mergeFormUiClass(
          `inline-flex min-w-0 items-center justify-center gap-1.5 font-medium whitespace-nowrap text-muted transition-[background-color,color,box-shadow] duration-150 outline-none hover:text-highlighted focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:text-muted data-[invalid]:text-error data-[state=checked]:bg-default data-[state=checked]:font-semibold data-[state=checked]:text-highlighted data-[state=checked]:shadow-[0_1px_2px_rgb(0_0_0/0.12)] dark:data-[state=checked]:bg-accented ${ITEM[size]} ${width === 'fill' ? 'flex-1' : 'shrink-0'}`,
          ui?.item,
        )
      "
      data-form-segmented-item
      @click="choose(item)"
      @blur="emit('blur', $event)"
    >
      <UIcon
        v-if="item.icon"
        :name="item.icon"
        :class="
          mergeFormUiClass(size === 'md' ? 'size-4 shrink-0' : 'size-3.5 shrink-0', ui?.itemIcon)
        "
        aria-hidden="true"
      />
      <!-- The bold copy keeps the chosen width, so the track never shifts. -->
      <span :class="mergeFormUiClass('grid min-w-0', ui?.itemLabel)">
        <span class="invisible col-start-1 row-start-1 truncate font-semibold" aria-hidden="true">
          {{ item.label }}
        </span>
        <span class="col-start-1 row-start-1 truncate">{{ item.label }}</span>
      </span>
    </button>
  </div>
</template>
