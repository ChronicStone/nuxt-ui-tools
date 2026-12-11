<script setup lang="ts">
import UIcon from '@nuxt/ui/components/Icon.vue'
import { twMerge } from 'tailwind-merge'
import { computed } from 'vue'

import { useFormUi } from '../../composables/use-form-ui'
import type { FormBandTone, FormRuntime } from '../../types'

/**
 * The band of a form: what a submit handler returned or set through `api.setFormBand` and
 * `api.setFormError`, in the error, warning, info, success or loading tone. It is the only
 * component that draws a band, and the form root mounts it once, so its place in the form changes
 * there and nowhere else.
 *
 * A band is a full-width strip with a hairline above and below. It is announced (`role="alert"`
 * for errors and warnings, `role="status"` otherwise), has no close button, and clears when a field
 * is edited or the form is submitted again. Its horizontal padding comes from the caller (a `class`), so
 * its icon lines up with the title of the header it sits under.
 */
const props = defineProps<{ runtime: FormRuntime }>()
const formUi = useFormUi()

const band = computed(() => props.runtime.formBand.value)

interface BandTone {
  surface: string
  line: string
  title: string
  description: string
  icon: string
}

const TONES: Record<Exclude<FormBandTone, 'loading'>, BandTone> = {
  error: {
    description: 'text-(--ui-color-error-800) dark:text-(--ui-color-error-200)',
    icon: 'text-error',
    line: 'border-error/20',
    surface: 'bg-error/10',
    title: 'text-(--ui-color-error-900) dark:text-(--ui-color-error-100)',
  },
  info: {
    description: 'text-(--ui-color-info-800) dark:text-(--ui-color-info-200)',
    icon: 'text-info',
    line: 'border-info/20',
    surface: 'bg-info/10',
    title: 'text-(--ui-color-info-900) dark:text-(--ui-color-info-100)',
  },
  success: {
    description: 'text-(--ui-color-success-800) dark:text-(--ui-color-success-200)',
    icon: 'text-success',
    line: 'border-success/20',
    surface: 'bg-success/10',
    title: 'text-(--ui-color-success-900) dark:text-(--ui-color-success-100)',
  },
  warning: {
    description: 'text-(--ui-color-warning-800) dark:text-(--ui-color-warning-200)',
    icon: 'text-warning',
    line: 'border-warning/20',
    surface: 'bg-warning/10',
    title: 'text-(--ui-color-warning-900) dark:text-(--ui-color-warning-100)',
  },
}

/** Filled 20px glyphs: an exclamation, a check, an "i". */
const GLYPHS: Record<Exclude<FormBandTone, 'loading'>, string> = {
  error:
    'M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm-.75-11.5a.75.75 0 0 1 1.5 0v4a.75.75 0 0 1-1.5 0v-4ZM10 15a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z',
  info: 'M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm.75-10.75a.75.75 0 0 0-1.5 0v4.5a.75.75 0 0 0 1.5 0v-4.5ZM10 6.5a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z',
  success:
    'M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.7-9.8a.75.75 0 0 0-1.06-1.06L9 10.78 7.36 9.14a.75.75 0 0 0-1.06 1.06l2.17 2.17a.75.75 0 0 0 1.06 0l4.17-4.17Z',
  warning:
    'M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm-.75-11.5a.75.75 0 0 1 1.5 0v4a.75.75 0 0 1-1.5 0v-4ZM10 15a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z',
}

/** A loading band reads as the neutral wait the submit button already shows. */
const tone = computed(
  () => TONES[band.value && band.value.tone !== 'loading' ? band.value.tone : 'info'],
)
/** The app sets its own palette: shared `band*` slots, then the slots of the tone. */
const slots = computed(() => {
  const ui = formUi.ui.value.root?.ui
  const own = band.value ? ui?.bands?.[band.value.tone] : undefined
  return {
    description: twMerge(tone.value.description, ui?.bandDescription, own?.description),
    icon: twMerge(tone.value.icon, ui?.bandIcon, own?.icon),
    root: twMerge(`${tone.value.surface} ${tone.value.line}`, ui?.band, own?.root),
    title: twMerge(tone.value.title, ui?.bandTitle, own?.title),
  }
})
const glyph = computed(() =>
  band.value && band.value.tone !== 'loading' ? GLYPHS[band.value.tone] : undefined,
)
const role = computed(() =>
  band.value?.tone === 'error' || band.value?.tone === 'warning' ? 'alert' : 'status',
)
</script>

<template>
  <div
    v-if="band"
    :role="role"
    data-form-band
    :data-tone="band.tone"
    :class="twMerge('flex items-start gap-2.5 border-y py-3', slots.root)"
  >
    <UIcon
      v-if="band.tone === 'loading'"
      name="i-lucide-loader-circle"
      :class="['mt-px size-[18px] shrink-0 animate-spin', slots.icon]"
      aria-hidden="true"
    />
    <svg
      v-else
      viewBox="0 0 20 20"
      aria-hidden="true"
      :class="['mt-px size-[18px] shrink-0', slots.icon]"
    >
      <path fill="currentColor" fill-rule="evenodd" clip-rule="evenodd" :d="glyph" />
    </svg>
    <div class="grid min-w-0 flex-1 gap-0.5">
      <p :class="['text-sm leading-5 font-semibold', slots.title]">{{ band.title }}</p>
      <p v-if="band.description" :class="['text-[13.5px] leading-5', slots.description]">
        {{ band.description }}
      </p>
    </div>
  </div>
</template>
