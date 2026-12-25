<script setup lang="ts">
import UAlert from '@nuxt/ui/components/Alert.vue'
import UButton from '@nuxt/ui/components/Button.vue'
import USkeleton from '@nuxt/ui/components/Skeleton.vue'
import { computed } from 'vue'

import { useUiToolsLocale } from '../../../i18n/use-locale'
import { useFormPageContext } from '../../composables/use-form-page'
import { useFormUi } from '../../composables/use-form-ui'
import type { FormPageSectionState } from '../../types'
import { mergeFormUiClass } from '../../utils/ui'
import FormPageSection from './form-page-section.vue'

/**
 * Sections of a form page, one per visible section, each with its title, description, fields, and,
 * with `controls.dirtyCheck`, a mark and a reset button while it is modified. They are cards,
 * panels, or plain blocks with the `page.surface` UI option. Once a section sets a `span`, they lay
 * out in a twelve-column grid, which is also the container their spans query. Once a section is
 * `aside`, they stack in two independent columns instead, the main sections beside a side column
 * of the `aside` ones, which is one column, main sections first, below 48rem. Skeletons stand in
 * while the schema context loads.
 */
defineSlots<{
  /** Extra buttons in a section header, before its reset button. */
  actions?: (props: { section: FormPageSectionState }) => unknown
}>()

const page = useFormPageContext()
const formUi = useFormUi()
const { t } = useUiToolsLocale()
const pageUi = computed(() => formUi.ui.value.page?.ui)
const { contextError, contextLoading, contextPending, refreshContext } = page.root
const flow = computed(() => {
  if (page.asided.value) {
    return '@container/form-sections flex flex-col'
  }
  return page.spanned.value
    ? '@container/form-sections grid grid-cols-12 items-stretch'
    : 'flex flex-col'
})
/** Full row for what is not a section, such as the context error and the skeletons. */
const fullRow = computed(() => (page.spanned.value ? 'col-span-12' : ''))
/**
 * The sections of each column, in order. A column without a visible section is left out, so a
 * page whose `aside` sections are all hidden has no empty column. The wrapper around them stays,
 * so a section that appears or hides keeps the others mounted.
 */
const columns = computed(() =>
  [
    { items: page.items.value.filter((item) => !item.section.aside), key: 'main' as const },
    { items: page.items.value.filter((item) => item.section.aside), key: 'aside' as const },
  ].filter((column) => column.items.length > 0),
)
/**
 * The two columns sit side by side from 48rem of sections area, the aside one at its set width,
 * or, with `asideColumn`, as long as the main one keeps its minimum. A page showing only one of
 * them gives it the whole row, as a page without an aside would.
 */
const columnsGrid = computed(() => {
  if (columns.value.length < 2) return 'grid min-w-0 grid-cols-1 [gap:inherit]'
  // `asideColumn`: the side column wraps under the main one once that would get narrower than
  // its minimum, whatever the page width, so the switch follows the widths (CSS only).
  if (page.asideColumn.value) return 'flex min-w-0 flex-wrap items-start [gap:inherit]'
  return 'grid min-w-0 grid-cols-1 [gap:inherit] @3xl/form-sections:grid-cols-[minmax(0,1fr)_var(--nut-form-page-aside-width,372px)] @3xl/form-sections:items-start'
})
const columnsStyle = computed(() => {
  const config = page.asideColumn.value
  if (!config || columns.value.length < 2) return undefined
  return {
    '--nut-form-page-main-min': config.mainMin ?? '48rem',
    ...(config.width ? { '--nut-form-page-aside-width': config.width } : {}),
  }
})
const wrapping = computed(() => columnsStyle.value !== undefined)
const columnClasses = computed(() => ({
  aside: mergeFormUiClass(
    `flex min-w-0 flex-col [gap:inherit] ${wrapping.value ? 'grow basis-(--nut-form-page-aside-width,372px)' : ''} ${columns.value.length > 1 ? page.surfaceClasses.value.sectionsAside : ''}`,
    pageUi.value?.sectionsAside,
  ),
  main: mergeFormUiClass(
    `flex min-w-0 flex-col [gap:inherit] ${wrapping.value ? 'min-w-[min(100%,var(--nut-form-page-main-min))] grow-[999] basis-0' : ''}`,
    pageUi.value?.sectionsMain,
  ),
}))
</script>

<template>
  <div
    :class="
      mergeFormUiClass(`${flow} min-w-0 ${page.surfaceClasses.value.sections}`, pageUi?.sections)
    "
    data-form-page-sections
  >
    <UAlert
      v-if="contextError"
      :class="fullRow"
      color="error"
      variant="soft"
      icon="i-lucide-circle-alert"
      :title="t('form.states.contextError.title')"
      :description="contextError"
    >
      <template #actions>
        <UButton
          type="button"
          color="error"
          variant="outline"
          size="xs"
          :loading="contextLoading"
          @click="refreshContext"
        >
          {{ t('form.states.contextError.action') }}
        </UButton>
      </template>
    </UAlert>
    <div
      v-if="page.asided.value"
      :class="mergeFormUiClass(columnsGrid, page.surfaceClasses.value.sectionsColumns)"
      :style="columnsStyle"
      :data-form-page-columns-flow="wrapping ? 'wrap' : undefined"
      data-form-page-columns
    >
      <div
        v-for="column in columns"
        :key="column.key"
        :class="columnClasses[column.key]"
        :data-form-page-column="column.key"
      >
        <template v-if="contextPending">
          <div
            v-for="item in column.items"
            :key="item.section.key"
            :class="
              mergeFormUiClass(
                `grid gap-4 ${page.surfaceClasses.value.sectionSkeleton}`,
                pageUi?.sectionSkeleton,
              )
            "
            data-form-skeleton
          >
            <USkeleton class="h-5 w-40" />
            <USkeleton class="h-9 w-full" />
            <USkeleton class="h-9 w-2/3" />
          </div>
        </template>
        <template v-else>
          <FormPageSection
            v-for="item in column.items"
            :key="item.section.key"
            :entry="item.entry"
            :section="item.section"
          >
            <template v-if="$slots.actions" #actions="slotProps">
              <slot name="actions" v-bind="slotProps" />
            </template>
          </FormPageSection>
        </template>
      </div>
    </div>
    <template v-else-if="contextPending">
      <div
        v-for="section in page.sections.value"
        :key="section.key"
        :class="
          mergeFormUiClass(
            `grid gap-4 ${fullRow} ${page.surfaceClasses.value.sectionSkeleton}`,
            pageUi?.sectionSkeleton,
          )
        "
        data-form-skeleton
      >
        <USkeleton class="h-5 w-40" />
        <USkeleton class="h-9 w-full" />
        <USkeleton class="h-9 w-2/3" />
      </div>
    </template>
    <template v-else>
      <FormPageSection
        v-for="item in page.items.value"
        :key="item.section.key"
        :entry="item.entry"
        :section="item.section"
      >
        <template v-if="$slots.actions" #actions="slotProps">
          <slot name="actions" v-bind="slotProps" />
        </template>
      </FormPageSection>
    </template>
  </div>
</template>
