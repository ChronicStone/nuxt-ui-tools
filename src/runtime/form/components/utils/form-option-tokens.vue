<script setup lang="ts">
import UIcon from '@nuxt/ui/components/Icon.vue'
import { useResizeObserver } from '@vueuse/core'
import { computed, nextTick, onMounted, ref, useTemplateRef, watch } from 'vue'
import type { VNodeChild } from 'vue'

import type { FormOptionValueRenderContext, ResolvedFormOption } from '../../types'
import { formOptionKey } from '../../utils/options'
import { mergeFormUiClass } from '../../utils/ui'
import FormOptionToken from './form-option-token.vue'

/**
 * The chosen options of a multiple selection as its closed control shows them: one token each,
 * with the option's icon, avatar or chip before its label, on a single line. The tokens that do not
 * fit fold into a « +N » token that names them in its tooltip, so the control never grows past the
 * height of the inputs beside it. The tokens ignore the pointer, so a click still opens the control. They look
 * like the tags of a multiple auto-complete, so both read alike. A visually hidden comma between
 * them keeps the value reading as a list ("Euro, Dollar") for assistive technology.
 */
const props = defineProps<{
  options: readonly ResolvedFormOption[]
  render?: (context: FormOptionValueRenderContext) => VNodeChild
  /** Shown instead of each label, such as the path of a hierarchy option. */
  labelOf?: (option: ResolvedFormOption) => string
  /** Classes of each token. */
  tokenClass?: string
  /** Names the remove button of a token; shows one on each token when set. */
  removeLabel?: (option: ResolvedFormOption) => string
}>()

const emit = defineEmits<{ remove: [option: ResolvedFormOption] }>()

const GAP = 4
const root = useTemplateRef<HTMLElement>('root')
const mirror = useTemplateRef<HTMLElement>('mirror')
const shown = ref(Number.POSITIVE_INFINITY)
/** The measuring copy exists only once the line has a width, so a layout-less render has none. */
const laidOut = ref(false)

const hidden = computed(() => props.options.slice(shown.value))
const hiddenTitle = computed(() =>
  hidden.value.map((option) => props.labelOf?.(option) ?? option.label).join(', '),
)

/**
 * How many tokens fit on the line, measured on an invisible copy of all of them: as many as fit
 * beside the « +N » token, at least one (it shortens its label), or all when the whole set fits.
 */
function measure() {
  const line = root.value
  const copy = mirror.value
  if (!line || !copy) return
  const widths = [...copy.querySelectorAll<HTMLElement>('[data-form-option-token-measure]')].map(
    (token) => token.offsetWidth,
  )
  const more =
    copy.querySelector<HTMLElement>('[data-form-option-token-more-measure]')?.offsetWidth ?? 0
  const available = line.clientWidth
  // Not laid out (hidden, or no layout engine): nothing to fold.
  if (available === 0) {
    shown.value = widths.length
    return
  }
  const total = widths.reduce((sum, width) => sum + width, 0) + GAP * Math.max(widths.length - 1, 0)
  if (total <= available) {
    shown.value = widths.length
    return
  }
  let used = more
  let count = 0
  for (const width of widths) {
    if (used + GAP + width > available) break
    used += GAP + width
    count += 1
  }
  shown.value = Math.max(count, 1)
}

function relayout() {
  if (!laidOut.value) {
    if (!root.value?.clientWidth) return
    laidOut.value = true
    void nextTick(measure)
    return
  }
  measure()
}

useResizeObserver(root, relayout)
// The measuring copy is as wide as every token together: it resizes when a label changes without
// the value changing (options loaded later, another language, a web font arriving).
useResizeObserver(mirror, () => measure())
onMounted(relayout)
watch(
  () => props.options.map((option) => formOptionKey(option.value)).join('|'),
  () => nextTick(measure),
)

/**
 * A small raised chip on the field: white, a hairline shadow, its avatar inset by 3px. The remove
 * cross is a span, not a button, since the tokens sit inside the control's trigger button.
 */
const TOKEN =
  'inline-flex h-6 max-w-full min-w-0 items-center gap-1 rounded-[7px] bg-default ps-2 pe-1 text-[13px] leading-4 font-medium text-highlighted shadow-[0_1px_2px_rgb(0_0_0/0.1)] has-[[data-form-option-leading]]:ps-[3px] [&_[data-form-option-leading=avatar]]:text-[8px] [&_[data-form-option-leading=avatar]]:font-semibold [&_[data-slot=root]:has([data-form-option-leading])]:size-[18px] dark:bg-elevated'
</script>

<template>
  <span
    ref="root"
    class="pointer-events-none relative flex min-w-0 flex-1 flex-nowrap items-center gap-1 overflow-hidden text-start"
    data-form-option-tokens
  >
    <span
      v-if="laidOut"
      ref="mirror"
      class="invisible absolute start-0 top-0 flex w-max flex-nowrap gap-1"
      aria-hidden="true"
    >
      <span
        v-for="option in options"
        :key="formOptionKey(option.value)"
        :class="mergeFormUiClass(TOKEN, tokenClass)"
        class="max-w-none shrink-0"
        data-form-option-token-measure
      >
        <FormOptionToken :option="option" :render="render" :label="labelOf?.(option)" />
        <span v-if="removeLabel" class="grid size-4 shrink-0" />
      </span>
      <span
        :class="mergeFormUiClass(TOKEN, tokenClass)"
        class="shrink-0 pe-2"
        data-form-option-token-more-measure
      >
        +{{ options.length }}
      </span>
    </span>
    <template v-for="(option, index) in options" :key="formOptionKey(option.value)">
      <span v-if="index >= shown" class="sr-only">{{ labelOf?.(option) ?? option.label }}</span>
      <span
        v-else
        :class="mergeFormUiClass(TOKEN, tokenClass)"
        :style="index === shown - 1 && hidden.length > 0 ? undefined : { flexShrink: 0 }"
        data-form-option-token
      >
        <FormOptionToken :option="option" :render="render" :label="labelOf?.(option)" />
        <span
          v-if="removeLabel"
          role="button"
          tabindex="-1"
          :aria-label="removeLabel(option)"
          class="pointer-events-auto grid size-4 shrink-0 cursor-pointer place-items-center rounded-[4px] text-muted hover:bg-elevated hover:text-highlighted"
          data-form-option-token-remove
          @pointerdown.stop.prevent
          @mousedown.stop.prevent
          @click.stop.prevent="emit('remove', option)"
        >
          <UIcon name="i-lucide-x" class="size-3" aria-hidden="true" />
        </span>
      </span>
      <span v-if="index < options.length - 1" class="sr-only">, </span>
    </template>
    <span
      v-if="hidden.length > 0"
      :class="mergeFormUiClass(TOKEN, tokenClass)"
      class="pointer-events-auto shrink-0 pe-2 text-muted"
      :title="hiddenTitle"
      aria-hidden="true"
      data-form-option-token-more
    >
      +{{ hidden.length }}
    </span>
  </span>
</template>
