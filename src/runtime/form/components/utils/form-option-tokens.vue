<script setup lang="ts">
import UIcon from '@nuxt/ui/components/Icon.vue'
import type { VNodeChild } from 'vue'

import type { FormOptionValueRenderContext, ResolvedFormOption } from '../../types'
import { formOptionKey } from '../../utils/options'
import { mergeFormUiClass } from '../../utils/ui'
import FormOptionToken from './form-option-token.vue'

/**
 * The chosen options of a multiple selection as its closed control shows them: one token each,
 * with the option's icon, avatar or chip before its label, wrapping onto more lines when they do
 * not fit. A token is no taller than a line of text, so one row keeps the control as high as the
 * inputs beside it. The tokens ignore the pointer, so a click still opens the control. They look
 * like the tags of a multiple auto-complete, so both read alike. A visually hidden comma between
 * them keeps the value reading as a list ("Euro, Dollar") for assistive technology.
 */
defineProps<{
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

/**
 * A small raised chip on the field: white, a hairline shadow, its avatar inset by 3px. The remove
 * cross is a span, not a button, since the tokens sit inside the control's trigger button.
 */
const TOKEN =
  'inline-flex h-6 max-w-full min-w-0 items-center gap-1 rounded-[7px] bg-default ps-2 pe-1 text-[13px] leading-4 font-medium text-highlighted shadow-[0_1px_2px_rgb(0_0_0/0.1)] has-[[data-form-option-leading]]:ps-[3px] [&_[data-form-option-leading=avatar]]:text-[8px] [&_[data-form-option-leading=avatar]]:font-semibold [&_[data-slot=root]:has([data-form-option-leading])]:size-[18px] dark:bg-elevated'
</script>

<template>
  <span
    class="pointer-events-none flex min-w-0 flex-1 flex-wrap gap-1 text-start"
    data-form-option-tokens
  >
    <template v-for="(option, index) in options" :key="formOptionKey(option.value)">
      <span :class="mergeFormUiClass(TOKEN, tokenClass)" data-form-option-token>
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
  </span>
</template>
