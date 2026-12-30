<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import { computed, nextTick, TransitionGroup, useTemplateRef, watch } from 'vue'
import type { ComponentPublicInstance } from 'vue'

import { useUiToolsLocale } from '#ui-tools/i18n'

import { useDataListUi } from '../../../composables/use-data-list-ui'
import { useTableInternals } from '../../../composables/use-table-internals'
import type { DataListButtonProps, TableUiFilterDefinition } from '../../../types'
import { getFilterLabelText, mergeDataListProps, mergeDataListUiClass } from '../../../utils'
import DynamicFilterPicker from '../shared/dynamic-filter-picker.vue'
import { resolveFilterTagComponent } from './registry'

const internals = useTableInternals()
const dataListUi = useDataListUi()
const { t } = useUiToolsLocale()
const props = withDefaults(defineProps<{ showAdd?: boolean; showClear?: boolean }>(), {
  showAdd: true,
  showClear: true,
})

const visibleDefinitions = computed(() => [
  ...internals.filterPresentation.tagDefinitions.value,
  ...internals.filterPresentation.activeDynamicDefinitions.value,
])
const dynamicSessionDefinition = computed(
  () => internals.filterPresentation.dynamicSessionDefinition.value,
)
const addVisible = computed(
  () =>
    props.showAdd &&
    (internals.filterPresentation.dormantDynamicDefinitions.value.length > 0 ||
      internals.filterPresentation.favoriteDefinitions.value.length > 0 ||
      dynamicSessionDefinition.value !== undefined),
)
const clearVisible = computed(() => props.showClear && internals.filters.hasActiveUiFilters.value)

/* ── the focus of what leaves the bar ────────────────────────── */
const bar = useTemplateRef<ComponentPublicInstance>('bar')
/** They stay in the page while they fade out. */
const leaving = new WeakSet<Element>()

function items() {
  const element: unknown = bar.value?.$el
  return element instanceof HTMLElement ? [...element.children] : []
}

/** The item that has the focus, on itself or in its open editor. */
function focusedItem() {
  const active = document.activeElement
  const editorId = active?.closest('[role="dialog"]')?.id
  return items().find(
    (item) =>
      item.contains(active) ||
      (editorId && item.querySelector(`[aria-controls="${CSS.escape(editorId)}"]`)),
  )
}

function focusTarget(item: Element) {
  const focusable = 'button:not(:disabled), a[href], input:not(:disabled), [tabindex="0"]'
  return item.matches(focusable) ? item : item.querySelector(focusable)
}

/** An item that leaves with the focus hands it to the one after it, or to the last one. */
watch(
  () =>
    [
      ...visibleDefinitions.value.map((definition) => definition.key),
      addVisible.value,
      clearVisible.value,
    ].join('\n'),
  async () => {
    const left = focusedItem()
    if (!left) return
    const all = items()
    const before = new Set(all.slice(0, all.indexOf(left)))
    await nextTick()
    if (left.isConnected && !leaving.has(left)) return
    const stay = items().filter((item) => !leaving.has(item) && focusTarget(item))
    const next = stay.find((item) => !before.has(item)) ?? stay.at(-1)
    const target = next && focusTarget(next)
    if (target instanceof HTMLElement) target.focus()
  },
)

function clearAll() {
  internals.filters.clearAllFilters()
}

function getFilterLabel(definition: TableUiFilterDefinition) {
  return getFilterLabelText({ label: definition.label })
}
</script>

<template>
  <TransitionGroup
    v-if="
      visibleDefinitions.length ||
      internals.filterPresentation.dormantDynamicDefinitions.value.length ||
      internals.filterPresentation.favoriteDefinitions.value.length ||
      dynamicSessionDefinition ||
      internals.filters.hasActiveUiFilters.value
    "
    ref="bar"
    tag="div"
    :class="
      mergeDataListUiClass(
        'nut-dl-tags contents',
        undefined,
        dataListUi.ui.value.filterTags?.ui?.root,
      )
    "
    move-class="nut-dl-tag--moving"
    enter-active-class="nut-dl-tag--entering"
    enter-from-class="nut-dl-tag--hidden"
    leave-active-class="nut-dl-tag--leaving"
    leave-to-class="nut-dl-tag--hidden"
    @before-leave="leaving.add($event)"
  >
    <component
      :is="resolveFilterTagComponent(definition)"
      v-for="definition in visibleDefinitions"
      :key="definition.key"
      :definition="definition"
      :dynamic="
        internals.filterPresentation.activeDynamicDefinitions.value.some(
          (item) => item.key === definition.key,
        )
      "
      @dismiss="
        internals.filterPresentation.releaseDynamicSession({
          key: definition.key,
        })
      "
    >
      <template v-if="$slots.filter" #trigger="scope">
        <slot name="filter" v-bind="scope" :filter="definition" />
      </template>
    </component>

    <DynamicFilterPicker
      key="__add"
      v-if="addVisible"
      :definitions="internals.filterPresentation.dormantDynamicDefinitions.value"
      :session-definition="dynamicSessionDefinition"
      :get-label="getFilterLabel"
      :size="
        dataListUi.ui.value.addFilter?.size ??
        dataListUi.ui.value.filterTags?.size ??
        dataListUi.controlSize.value
      "
      :ui="{
        ...dataListUi.ui.value.addFilter?.ui,
        trigger: dataListUi.ui.value.filterTags?.ui?.addTrigger,
      }"
      @select="internals.filterPresentation.activateDynamicFilter({ key: $event })"
      @release="internals.filterPresentation.releaseDynamicSession({ key: $event })"
    >
      <template v-if="$slots['add-filter-trigger']" #trigger="scope">
        <slot name="add-filter-trigger" v-bind="scope" />
      </template>
    </DynamicFilterPicker>

    <UButton
      v-if="clearVisible"
      key="__clear"
      v-bind="
        mergeDataListProps<DataListButtonProps>(
          {
            color: 'neutral',
            variant: 'ghost',
            size: dataListUi.ui.value.filterTags?.size ?? dataListUi.controlSize.value,
          },
          dataListUi.ui.value.filterTags?.props?.clearTrigger,
        )
      "
      icon="i-lucide-rotate-ccw"
      :ui="{
        base: mergeDataListUiClass(
          'nut-dl-tag nut-dl-tag--clear shrink-0 text-muted hover:text-default',
          undefined,
          dataListUi.ui.value.filterTags?.ui?.clearTrigger,
        ),
      }"
      @click="clearAll"
    >
      <slot name="clear-filter-label">{{ t('table.controls.resetFilters') }}</slot>
    </UButton>
  </TransitionGroup>
</template>

<style>
.nut-dl-tag--moving {
  transition: transform 0.24s cubic-bezier(0.2, 0.9, 0.3, 1);
}
.nut-dl-tag--entering {
  transition:
    opacity 0.16s ease,
    transform 0.22s cubic-bezier(0.2, 0.9, 0.3, 1);
}
.nut-dl-tag--leaving {
  position: absolute;
  transition:
    opacity 0.12s ease,
    transform 0.12s ease;
}
.nut-dl-tag--hidden {
  opacity: 0;
  transform: translateY(3px) scale(0.98);
}
@media (prefers-reduced-motion: reduce) {
  .nut-dl-tag--moving,
  .nut-dl-tag--entering,
  .nut-dl-tag--leaving {
    transition: none;
  }
}
</style>
