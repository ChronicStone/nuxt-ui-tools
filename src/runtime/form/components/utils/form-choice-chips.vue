<script setup lang="ts">
import UIcon from '@nuxt/ui/components/Icon.vue'
import { useFormField } from '@nuxt/ui/composables/useFormField'
import { computed, nextTick, useTemplateRef } from 'vue'

import { displayToneClass } from '../../../display/utils/tone'
import { choiceCardTone } from '../../fields/choice-card/use-choice-card'
import type { FormChoiceChipsUi, FormControlSize, ResolvedFormOption } from '../../types'
import { formOptionKey } from '../../utils/options'
import { mergeFormUiClass } from '../../utils/ui'
import FormOptionLeading from './form-option-leading.vue'

/**
 * The `chip` variant of the radio and checkbox groups: each option a chip on one wrapping line,
 * as tall as an input of the same control size (Nuxt UI's 24 / 28 / 32 / 36 / 40px), so a row
 * of chips stays level with the fields beside it; an app that re-heights its inputs gives the
 * chips the same height through `ui.chip` (`data-[size=md]:h-…`). An option's `tone` draws a small square mark before
 * its label (a category color), else its icon, avatar or chip shows there. A chosen radio chip is
 * raised with a ring; a chosen checkbox chip is tinted and starts with a check. Radio chips are
 * one tab stop that the arrow keys move and choose; checkbox chips are each a stop, Space toggles.
 */
const props = withDefaults(
  defineProps<{
    options: readonly ResolvedFormOption[]
    /** Keys (`formOptionKey`) of the chosen options. */
    selected: readonly string[]
    multiple: boolean
    disabled?: boolean
    /** Id of the visible label that names the group. */
    labelledby?: string
    /** A control size, like an input's; the form's control size by default. */
    size?: FormControlSize
    ui?: FormChoiceChipsUi
  }>(),
  { size: 'md' },
)

const emit = defineEmits<{ toggle: [option: ResolvedFormOption]; blur: [event: FocusEvent] }>()

const root = useTemplateRef<HTMLElement>('root')
const enabled = computed(() =>
  props.options.filter((option) => !props.disabled && !option.disabled),
)
const chosen = (option: ResolvedFormOption) => props.selected.includes(formOptionKey(option.value))
/** A radio group has one tab stop: the chosen chip, else the first one offered. */
const stop = computed(() => enabled.value.find(chosen) ?? enabled.value[0])

/** Same heights as Nuxt UI's inputs of each size. */
const SIZE = {
  xs: 'h-6 gap-1.5 px-2 text-xs',
  sm: 'h-7 gap-1.5 px-2.5 text-xs',
  md: 'h-8 gap-2 px-3 text-[13px]',
  lg: 'h-9 gap-2 px-3.5 text-sm',
  xl: 'h-10 gap-2 px-4 text-base',
} satisfies Record<FormControlSize, string>
const CHIP =
  'inline-flex max-w-full min-w-0 items-center rounded-[10px] bg-elevated leading-[18px] font-medium text-toned ring ring-transparent ring-inset outline-none transition-[background-color,box-shadow,color] duration-150 hover:bg-accented/60 hover:text-highlighted focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-50 data-[state=checked]:text-highlighted'
const CHECKED = {
  checkbox:
    'data-[state=checked]:bg-primary/10 data-[state=checked]:ring-primary/30 data-[state=checked]:hover:bg-primary/15',
  radio:
    'data-[state=checked]:bg-default data-[state=checked]:shadow-[0_0_0_3px_color-mix(in_oklab,var(--ui-primary)_16%,transparent)] data-[state=checked]:ring-primary data-[state=checked]:hover:bg-default',
} as const

/** Inside a form field: its hint and error describe the group, and an error marks it invalid. */
const { ariaAttrs } = useFormField()
const groupAttrs = computed(() => ({ ...ariaAttrs.value, 'aria-labelledby': props.labelledby }))

function toggle(option: ResolvedFormOption) {
  if (props.disabled || option.disabled) return
  if (!props.multiple && chosen(option)) return
  emit('toggle', option)
}

function move(event: KeyboardEvent) {
  if (props.multiple) return
  // Right to left, the left arrow goes on to the next chip, as in Nuxt UI's radio group.
  const forward = root.value && getComputedStyle(root.value).direction === 'rtl' ? -1 : 1
  const steps: Record<string, number> = {
    ArrowDown: 1,
    ArrowLeft: -forward,
    ArrowRight: forward,
    ArrowUp: -1,
  }
  const step = steps[event.key]
  const list = enabled.value
  if (step === undefined || !list.length) return
  event.preventDefault()
  const index = list.findIndex(chosen)
  const next = list[(Math.max(index, 0) + step + list.length) % list.length]
  if (!next) return
  toggle(next)
  void nextTick(() =>
    root.value
      ?.querySelector<HTMLElement>(`[data-value="${CSS.escape(formOptionKey(next.value))}"]`)
      ?.focus(),
  )
}
</script>

<template>
  <div
    ref="root"
    :role="multiple ? 'group' : 'radiogroup'"
    v-bind="groupAttrs"
    :class="mergeFormUiClass('flex flex-wrap gap-1.5', ui?.root)"
    :data-size="size"
    data-form-choice-chips
    @keydown="move"
  >
    <button
      v-for="option in options"
      :key="formOptionKey(option.value)"
      type="button"
      :role="multiple ? 'checkbox' : 'radio'"
      :aria-checked="chosen(option)"
      :tabindex="multiple || option === stop ? 0 : -1"
      :disabled="disabled || option.disabled"
      :data-state="chosen(option) ? 'checked' : 'unchecked'"
      :data-value="formOptionKey(option.value)"
      :data-size="size"
      :class="
        mergeFormUiClass(
          `${CHIP} ${SIZE[size]} ${CHECKED[multiple ? 'checkbox' : 'radio']} ${choiceCardTone(option) ? displayToneClass(choiceCardTone(option)!) : ''}`,
          ui?.chip,
        )
      "
      data-form-choice-chip
      @click="toggle(option)"
      @blur="emit('blur', $event)"
    >
      <UIcon
        v-if="multiple && chosen(option)"
        name="i-lucide-check"
        :class="mergeFormUiClass('size-3.5 shrink-0 text-primary', ui?.check)"
        aria-hidden="true"
        data-form-choice-chip-check
      />
      <span
        v-if="choiceCardTone(option)"
        :class="mergeFormUiClass('size-2.5 shrink-0 rounded-[3px] bg-(--nut-tone)', ui?.mark)"
        aria-hidden="true"
        data-form-choice-chip-mark
      />
      <FormOptionLeading
        v-else
        :option="option"
        icon-class="size-4 text-muted"
        chip-class="size-3"
      />
      <span class="truncate">{{ option.label }}</span>
    </button>
  </div>
</template>
