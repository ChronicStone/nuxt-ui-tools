<script setup lang="ts">
import UIcon from '@nuxt/ui/components/Icon.vue'
import UProgress from '@nuxt/ui/components/Progress.vue'

import { useUiToolsLocale } from '../../../i18n/use-locale'

/**
 * The checklist of a password field's `requirements`. `inline` lists the rules under the field, a
 * check per rule that turns green once it holds. `popover` is the floating card with a count and a
 * progress bar, drawn only when the field asks for `requirementsDisplay: 'popover'`.
 */
defineProps<{
  variant: 'inline' | 'popover'
  results: readonly { key: string; label: string; passed: boolean }[]
  passed: number
}>()

const { t } = useUiToolsLocale()
</script>

<template>
  <ul
    v-if="variant === 'inline'"
    class="mt-2 space-y-1 text-[13px] leading-[18px] text-muted"
    data-form-password-requirements=""
    :aria-label="t('form.fields.password.requirements')"
  >
    <li
      v-for="requirement in results"
      :key="requirement.key"
      class="flex items-start gap-1.5"
      :data-passed="requirement.passed"
    >
      <UIcon
        name="i-lucide-check"
        class="mt-0.5 size-3.5 shrink-0"
        :class="requirement.passed ? 'text-success' : 'text-dimmed'"
        aria-hidden="true"
      />
      <span>{{ requirement.label }}</span>
      <span v-if="requirement.passed" class="sr-only">✓</span>
    </li>
  </ul>
  <div v-else class="space-y-3" data-form-password-requirements="">
    <div class="flex items-center justify-between gap-3 text-xs font-medium text-toned">
      <span>{{ t('form.fields.password.requirements') }}</span>
      <span class="tabular-nums">{{ passed }}/{{ results.length }}</span>
    </div>
    <UProgress
      :model-value="passed"
      :max="results.length"
      size="sm"
      color="success"
      data-form-password-progress=""
      :data-value="passed"
      :data-max="results.length"
    />
    <ul class="space-y-1.5">
      <li
        v-for="requirement in results"
        :key="requirement.key"
        class="flex items-start gap-2 text-xs"
        :class="requirement.passed ? 'text-success' : 'text-muted'"
      >
        <UIcon
          :name="requirement.passed ? 'i-lucide-check' : 'i-lucide-x'"
          class="mt-0.5 size-3.5 shrink-0"
        />
        <span>{{ requirement.label }}</span>
      </li>
    </ul>
  </div>
</template>
