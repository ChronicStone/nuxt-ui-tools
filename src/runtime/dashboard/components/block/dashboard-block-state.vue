<script setup lang="ts">
import UIcon from '@nuxt/ui/components/Icon.vue'
import { computed } from 'vue'

import { useUiToolsLocale } from '#ui-tools/i18n'
import { resolveTextValue } from '#ui-tools/shared/utils/render'

import { useDashboardUi } from '../../composables/use-dashboard-ui'
import type { DashboardEmptyContent } from '../../types'
import { resolveDashboardClasses } from '../../utils/ui'

const props = defineProps<{
  kind: 'error' | 'empty'
  empty?: DashboardEmptyContent
  /** A retry is in flight: the button spins and waits for it. */
  retrying?: boolean
}>()
const emit = defineEmits<{ retry: [] }>()
const { t } = useUiToolsLocale()
const appUi = useDashboardUi()

const content = computed(() =>
  props.kind === 'error'
    ? { description: undefined, icon: 'i-lucide-cloud-alert', title: t('dashboard.states.error') }
    : {
        description: resolveTextValue(props.empty?.description),
        icon: props.empty?.icon ?? 'i-lucide-chart-no-axes-column',
        title: resolveTextValue(props.empty?.title, t('dashboard.states.empty')),
      },
)
const classes = computed(() =>
  resolveDashboardClasses(
    {
      description: 'max-w-72 text-xs text-muted',
      error: 'flex min-h-40 flex-col items-center justify-center gap-1.5 px-4 py-6 text-center',
      errorRetry:
        'text-xs font-medium text-muted underline-offset-2 hover:text-default hover:underline',
      errorTitle: 'inline-flex items-center gap-1.5 text-[13px] text-muted',
      icon: 'mb-1 size-6.5 text-dimmed',
      root: 'flex min-h-40 flex-col items-center justify-center gap-1 px-4 py-10 text-center',
      title: 'text-sm font-semibold text-highlighted',
    },
    appUi.value.state,
  ),
)
</script>

<template>
  <!-- An error is one quiet line and a retry: the card keeps its place, nothing shouts. -->
  <div v-if="kind === 'error'" role="alert" data-state="error" :class="classes.error">
    <p :class="classes.errorTitle">
      <UIcon :name="content.icon" class="size-4 shrink-0 text-[var(--nut-dash-down)]" />
      {{ content.title }}
    </p>
    <button
      type="button"
      :class="classes.errorRetry"
      :disabled="retrying"
      :data-loading="retrying ? 'true' : undefined"
      :aria-busy="retrying || undefined"
      data-retry
      @click="emit('retry')"
    >
      <UIcon
        v-if="retrying"
        name="i-lucide-loader-circle"
        class="me-1 size-3 animate-spin align-[-2px]"
      />{{ t('dashboard.states.retry') }}
    </button>
  </div>
  <div v-else data-state="empty" :class="classes.root">
    <UIcon :name="content.icon" :class="classes.icon" />
    <p :class="classes.title">{{ content.title }}</p>
    <p v-if="content.description" :class="classes.description">{{ content.description }}</p>
  </div>
</template>
