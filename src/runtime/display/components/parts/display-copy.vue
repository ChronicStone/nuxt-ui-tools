<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import { useClipboard } from '@vueuse/core'

import { useDisplayIcons } from '../../composables/use-display-icons'
import { useDisplayLocale } from '../../composables/use-display-locale'

/**
 * A copy button. Once the value is copied, it says so where the eye is for 1.5s: the icon turns
 * into a check and « Copied » shows beside it, in the success color, and a polite live region
 * reads the same word to assistive technology. No toast.
 */
defineOptions({ inheritAttrs: false })
const { value } = defineProps<{ value: string }>()

const { t } = useDisplayLocale()
const icons = useDisplayIcons()
const { copy, copied } = useClipboard({ copiedDuring: 1500, legacy: true })
</script>

<template>
  <UButton
    v-bind="$attrs"
    :icon="copied ? icons.copyCheck : icons.copy"
    :label="copied ? t('display.copied') : undefined"
    :aria-label="copied ? undefined : t('display.copy')"
    :title="copied ? undefined : t('display.copy')"
    :class="copied ? 'text-success' : 'text-dimmed'"
    :square="!copied"
    :data-copied="copied ? '' : undefined"
    color="neutral"
    variant="ghost"
    size="xs"
    data-display-copy
    @click.stop="copy(value)"
  />
  <span class="sr-only" aria-live="polite" data-display-copy-status>{{
    copied ? t('display.copied') : ''
  }}</span>
</template>
