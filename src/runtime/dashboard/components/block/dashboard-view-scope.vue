<script setup lang="ts" generic="TView extends string">
import { provideDashboardView } from '../../composables/use-dashboard-context'

/**
 * Renders the content of one view and tells the components inside which view it is, so a tab
 * component resolves `useDashboardView(consumptionView)` to it. Keyed by view by its parent.
 */
const props = defineProps<{ dashboard: object; view: TView }>()
const fixedView: TView = props.view
const getView = (): TView => fixedView

defineSlots<{ default?: (props: { view: TView }) => unknown }>()

provideDashboardView(props.dashboard, fixedView)
</script>

<template>
  <div class="contents">
    <slot :view="getView()" />
  </div>
</template>
