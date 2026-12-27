<script setup lang="ts">
/** What tells a column apart before its label: its icon, or a dot. Hollow for records without a value. */
import UIcon from '@nuxt/ui/components/Icon.vue'
import { computed } from 'vue'

import type { TableBoardColumn } from '../../types'

const props = withDefaults(
  defineProps<{
    column: Pick<TableBoardColumn, 'value' | 'color' | 'icon'>
    dotClass?: string
    iconClass?: string
  }>(),
  { dotClass: 'size-2 rounded-full', iconClass: 'size-4' },
)
/** A Nuxt UI colour name reads the theme's variable; any other value is a CSS colour. */
const colour = computed(() => {
  const { color } = props.column
  if (!color || color === 'neutral') return undefined
  return /^[a-z]+$/u.test(color) ? `var(--ui-${color}, ${color})` : color
})
const dot = computed(() =>
  props.column.value === null && !props.column.color
    ? { boxShadow: 'inset 0 0 0 1.5px var(--ui-text-dimmed)' }
    : { background: colour.value ?? 'var(--ui-border-accented)' },
)
</script>

<template>
  <UIcon
    v-if="column.icon"
    :name="column.icon"
    class="nut-dl-board__mark shrink-0 text-muted"
    :class="iconClass"
    :style="{ color: colour }"
  />
  <span v-else :class="dotClass" :style="dot" />
</template>
