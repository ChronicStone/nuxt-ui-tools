<script setup lang="ts">
import UIcon from '@nuxt/ui/components/Icon.vue'
import { useFormField } from '@nuxt/ui/composables/useFormField'
import { computed, nextTick, useTemplateRef } from 'vue'

import type { FormControlSize, FormOptionValue, FormSegmentedUi } from '../../types'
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
  /** Id of the item, so a panel can point back at it (`aria-labelledby`). */
  id?: string
  /** Id of the panel the item shows, as a tab (`aria-controls`). */
  controls?: string
}

/**
 * A track of a few choices side by side, the chosen one raised: the « Particulier | Organisation »
 * control, the switch between languages or views. It is a radio group (`role` tablist when it
 * swaps a panel below it): one tab stop on the chosen item, the arrow keys move and choose,
 * Home and End jump, a disabled choice is skipped. `size` is a control size, like an input's:
 * the track is exactly as tall as an input of the same size (Nuxt UI's 24 / 28 / 32 / 36 / 40px),
 * and the items stretch to the track, so an app that re-heights its inputs gives the track the
 * same height (`ui.root` with `data-[size=…]:h-…`) and the row stays level to the pixel. `fit`
 * sizes the track to its items, `fill` spreads them over the width in equal parts. Every label
 * reserves its chosen weight, so choosing never shifts the track.
 */
const props = withDefaults(
  defineProps<{
    modelValue: FormOptionValue | null | undefined
    items: readonly FormSegmentedItem[]
    width?: 'fit' | 'fill'
    size?: FormControlSize
    disabled?: boolean
    role?: 'radiogroup' | 'tablist'
    /** Id of the visible label that names the group. */
    labelledby?: string
    ui?: FormSegmentedUi
  }>(),
  {
    disabled: false,
    labelledby: undefined,
    role: 'radiogroup',
    size: 'md',
    ui: undefined,
    width: 'fit',
  },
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

/** Same heights as Nuxt UI's inputs of each size; the padding is the gap around the raised item. */
const TRACK = {
  xs: 'h-6 p-0.5',
  sm: 'h-7 p-0.5',
  md: 'h-8 p-[3px]',
  lg: 'h-9 p-[3px]',
  xl: 'h-10 p-1',
} satisfies Record<FormControlSize, string>
/** Same type sizes as Nuxt UI's inputs; the height comes from the track. */
const ITEM = {
  xs: 'px-2 text-xs',
  sm: 'px-2.5 text-xs',
  md: 'px-3 text-sm',
  lg: 'px-3.5 text-sm',
  xl: 'px-4 text-base',
} satisfies Record<FormControlSize, string>
const ICON = {
  xs: 'size-3.5',
  sm: 'size-3.5',
  md: 'size-4',
  lg: 'size-4',
  xl: 'size-5',
} satisfies Record<FormControlSize, string>

/** Inside a form field: its hint and error describe the group, and an error marks it invalid. */
const { ariaAttrs } = useFormField()
const groupAttrs = computed(() =>
  props.role === 'radiogroup' ? { ...ariaAttrs.value, 'aria-labelledby': props.labelledby } : {},
)

function choose(item: FormSegmentedItem) {
  if (props.disabled || item.disabled || item.value === props.modelValue) return
  emit('update:modelValue', item.value)
}

function move(event: KeyboardEvent) {
  const values = enabled.value
  if (!values.length) return
  const index = values.findIndex((item) => item.value === props.modelValue)
  // Right to left, the left arrow goes on to the next item, as in Nuxt UI's radio group.
  const forward = track.value && getComputedStyle(track.value).direction === 'rtl' ? -1 : 1
  const step: Record<string, number | 'first' | 'last' | undefined> = {
    ArrowDown: 1,
    ArrowLeft: -forward,
    ArrowRight: forward,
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
    v-bind="groupAttrs"
    :aria-disabled="disabled || undefined"
    :class="
      mergeFormUiClass(
        `inline-flex max-w-full items-stretch gap-0.5 rounded-md bg-elevated ${TRACK[size]} ${width === 'fill' ? 'flex w-full' : 'w-fit'}`,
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
      :data-size="size"
      :id="item.id"
      :aria-controls="item.controls"
      :class="
        mergeFormUiClass(
          `inline-flex min-w-0 items-center justify-center gap-1.5 rounded-sm leading-none font-medium whitespace-nowrap text-muted transition-[background-color,color,box-shadow] duration-150 outline-none hover:text-highlighted focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:text-muted data-[invalid]:text-error data-[state=checked]:bg-default data-[state=checked]:font-semibold data-[state=checked]:text-highlighted data-[state=checked]:shadow-[0_1px_2px_rgb(0_0_0/0.12)] dark:data-[state=checked]:bg-accented ${ITEM[size]} ${width === 'fill' ? 'flex-1 basis-0' : 'shrink-0'}`,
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
        :class="mergeFormUiClass(`${ICON[size]} shrink-0`, ui?.itemIcon)"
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
