<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UPagination from '@nuxt/ui/components/Pagination.vue'
import USelect from '@nuxt/ui/components/Select.vue'
import { computed } from 'vue'

import { useUiToolsLocale } from '#ui-tools/i18n'

import { useDataListBreakpoint } from '../../composables/use-data-list-breakpoint'
import { useDataListUi } from '../../composables/use-data-list-ui'
import { useRowCountFormat } from '../../composables/use-row-count-format'
import { useTableInternals } from '../../composables/use-table-internals'
import type {
  DataListControlSize,
  DataListPaginationControlProps,
  DataListPaginationProps,
  DataListPaginationUi,
  DataListSelectControlProps,
} from '../../types'
import {
  mergeDataListProps,
  mergeDataListUiClass,
  resolveDataListControlGeometry,
} from '../../utils'
import DataListViewToggle from '../data-list/data-list-view-toggle.vue'

/**
 * The edge and step buttons of the page list. Nuxt UI draws them with English-only accessible
 * names, so they are drawn here instead, through the pagination's own slots.
 */
const PAGER_CONTROLS = [
  {
    icon: 'i-lucide-chevrons-left',
    iconProp: 'firstIcon',
    label: 'table.footer.firstPage',
    mirrored: 'i-lucide-chevrons-right',
    slot: 'first',
    target: () => 1,
  },
  {
    icon: 'i-lucide-chevron-left',
    iconProp: 'prevIcon',
    label: 'table.footer.previousPage',
    mirrored: 'i-lucide-chevron-right',
    slot: 'prev',
    target: (page: number) => (page > 1 ? page - 1 : undefined),
  },
  {
    icon: 'i-lucide-chevron-right',
    iconProp: 'nextIcon',
    label: 'table.footer.nextPage',
    mirrored: 'i-lucide-chevron-left',
    slot: 'next',
    target: (page: number, pages: number) => (page < pages ? page + 1 : undefined),
  },
  {
    icon: 'i-lucide-chevrons-right',
    iconProp: 'lastIcon',
    label: 'table.footer.lastPage',
    mirrored: 'i-lucide-chevrons-left',
    slot: 'last',
    target: (_page: number, pages: number) => pages,
  },
] as const

const props = withDefaults(
  defineProps<{
    size?: DataListControlSize
    compact?: boolean
    ui?: DataListPaginationUi
    props?: DataListPaginationProps
  }>(),
  { compact: undefined },
)
const internals = useTableInternals()
const { isMobile } = useDataListBreakpoint()
const compact = computed(() => props.compact ?? isMobile.value)
const dataListUi = useDataListUi()
const { dir, t } = useUiToolsLocale()
const formatRowCount = useRowCountFormat()
const controlSize = computed(
  () => props.size ?? dataListUi.ui.value.pagination?.size ?? dataListUi.controlSize.value,
)
const geometry = computed(() => resolveDataListControlGeometry(controlSize.value))
const ui = computed<DataListPaginationUi>(() => ({
  ...dataListUi.ui.value.pagination?.ui,
  ...props.ui,
}))
const controlProps = computed<DataListPaginationProps>(() =>
  mergeDataListProps(dataListUi.ui.value.pagination?.props, props.props),
)
const paginationProps = computed(() =>
  mergeDataListProps<DataListPaginationControlProps>(
    {
      activeColor: 'neutral',
      activeVariant: 'solid',
      color: 'neutral',
      showControls: true,
      showEdges: true,
      siblingCount: 1,
      size: controlSize.value,
      variant: 'ghost',
    },
    controlProps.value.pagination,
  ),
)
const pagerControls = computed(() => {
  const resolved = paginationProps.value
  if (resolved.showControls === false) return []
  return PAGER_CONTROLS.map((control) => {
    const target = control.target(page.value, internals.pagination.totalPages.value)
    return {
      label: t(control.label),
      props: {
        color: resolved.color,
        icon: resolved[control.iconProp] || (dir.value === 'rtl' ? control.mirrored : control.icon),
        size: resolved.size,
        to: target === undefined ? undefined : resolved.to?.(target),
        variant: resolved.variant,
      },
      slot: control.slot,
    }
  })
})
const pageSizeProps = computed(() =>
  mergeDataListProps<
    Pick<DataListSelectControlProps, 'color' | 'variant' | 'size' | 'icon' | 'trailingIcon'>
  >({ color: 'neutral', size: controlSize.value, variant: 'none' }, controlProps.value.pageSize),
)

const total = computed(() => internals.pagination.rowCount.value ?? 0)
const flags = computed(() => internals.pagination.countFlags.value)
const loadedCount = computed(() => internals.pagination.loadedCount.value)
/** Without an exact total the loaded page decides: an empty page past a capped end has no range. */
const hasRows = computed(() => (flags.value.isExact ? total.value > 0 : loadedCount.value > 0))
/** The total as shown: `10,000+` when capped, `~10,000` when estimated, `null` when not counted. */
const formattedTotal = computed(() =>
  internals.pagination.rowCount.value == null ? null : formatRowCount(total.value, flags.value),
)
/**
 * Pages handed to the pager. Without an exact total, the pages known so far: one past the
 * current page while the server reports another, so "next" stays open past the cap.
 */
const pagerTotal = computed(() =>
  flags.value.isExact
    ? total.value
    : internals.pagination.totalPages.value * internals.pagination.pageSize.value,
)
/** `400` when every page is known, `400+` (or `~400`) while more may follow. */
const pageCountLabel = computed(() => {
  const pages = internals.pagination.totalPages.value
  if (flags.value.isExact || !internals.pagination.canNextPage.value) return formatCount(pages)
  return formatRowCount(pages, {
    isCapped: !flags.value.isEstimated,
    isEstimated: flags.value.isEstimated,
  })
})
/** A page button's label: the last known page reads `400+` while more may follow. */
function pageLabel(value: number) {
  return value === internals.pagination.totalPages.value ? pageCountLabel.value : String(value)
}
const booting = computed(
  () =>
    internals.queryContent.status.value.isBooting ||
    (internals.queryContent.status.value.isPending &&
      internals.queryContent.data.value.rows.length === 0),
)
/** A page that failed to load has no rows to count: the last range read would describe another page. */
const failed = computed(() => Boolean(internals.queryContent.error.value))
const from = computed(() =>
  hasRows.value
    ? (internals.pagination.currentPage.value - 1) * internals.pagination.pageSize.value + 1
    : 0,
)
// Past a cap the count is a floor: the page's own rows end the range (never `10,001 – 10,000`).
const to = computed(() =>
  flags.value.isExact
    ? Math.min(
        total.value,
        internals.pagination.currentPage.value * internals.pagination.pageSize.value,
      )
    : from.value + Math.max(loadedCount.value - 1, 0),
)
const summary = computed(() => {
  if (!hasRows.value) return t('table.footer.rangeEmpty')
  const range = { from: formatCount(from.value), to: formatCount(to.value) }
  return formattedTotal.value == null
    ? t('table.footer.rangeOpen', range)
    : t('table.footer.range', { ...range, total: formattedTotal.value })
})
const pageSizeItems = computed(() =>
  internals.pagination.pageSizeOptions.value.map((size: number) => ({
    label: formatCount(size),
    value: size,
  })),
)
const page = computed({
  get: () => internals.pagination.currentPage.value,
  set: (value: number) => internals.pagination.setPage(value),
})
const paginationControls = computed(() => {
  const pagination = internals.schema.value.pagination
  if (!pagination || pagination.mode === 'cursor') {
    return { showPageSizePicker: true, showPagesCount: true, showPagesList: true }
  }
  return {
    showPageSizePicker: pagination.showPageSizePicker ?? true,
    showPagesCount: pagination.showPagesCount ?? true,
    showPagesList: pagination.showPagesList ?? true,
  }
})
const showViewToggle = computed(() => internals.controls.headerControls.value.summary)
const showFooter = computed(
  () =>
    internals.pagination.mode.value === 'offset' &&
    (paginationControls.value.showPageSizePicker ||
      paginationControls.value.showPagesCount ||
      paginationControls.value.showPagesList ||
      showViewToggle.value),
)

function formatCount(value: number) {
  return formatRowCount(value)
}
</script>

<template>
  <footer
    v-if="showFooter"
    :class="
      mergeDataListUiClass(
        `nut-dl-footer flex flex-wrap items-center gap-x-3 gap-y-2 text-muted ${geometry.footer}`,
        undefined,
        ui.root,
      )
    "
  >
    <div
      :class="
        mergeDataListUiClass(
          `nut-dl-footer__lead flex min-w-0 flex-wrap items-center ${geometry.toolbarGap}`,
          undefined,
          ui.inner,
        )
      "
    >
      <slot
        v-if="paginationControls.showPagesCount"
        name="selected-count"
        v-bind="flags"
        :selected="internals.selection.selectedCount.value"
        :total="total"
        :formatted-total="formattedTotal"
        :from="from"
        :to="to"
      >
        <span
          v-if="booting"
          class="nut-dl-skeleton nut-dl-footer__range-skeleton inline-block h-3 w-24 rounded"
          aria-hidden="true"
        />
        <span
          v-else-if="!failed"
          :class="mergeDataListUiClass('nut-dl-footer__range tabular-nums', undefined, ui.summary)"
          role="status"
        >
          {{ summary }}
        </span>
      </slot>

      <slot
        v-if="paginationControls.showPageSizePicker && !compact && !booting"
        name="page-size"
        :page-size="internals.pagination.pageSize.value"
        :options="internals.pagination.pageSizeOptions.value"
        :set-page-size="internals.pagination.setPageSize"
      >
        <label
          :class="
            mergeDataListUiClass(
              'nut-dl-footer__size inline-flex h-7 items-center gap-1 rounded-md pl-2.5 ring ring-inset ring-default',
              undefined,
              ui.pageSize,
            )
          "
        >
          <span class="nut-dl-footer__size-label whitespace-nowrap">{{
            t('table.footer.perPage')
          }}</span>
          <USelect
            v-bind="pageSizeProps"
            :model-value="internals.pagination.pageSize.value"
            :items="pageSizeItems"
            :aria-label="t('table.footer.perPage')"
            :ui="{
              base: mergeDataListUiClass(
                'nut-dl-footer__select h-7 bg-transparent pl-1 pr-6 text-highlighted font-medium ring-0 shadow-none focus-visible:ring-0',
                undefined,
                ui.button,
              ),
              content: 'w-auto min-w-[6rem]',
              item: 'pr-8',
              trailing: 'pe-1.5',
              trailingIcon: 'size-3.5 text-dimmed',
            }"
            @update:model-value="internals.pagination.setPageSize(Number($event))"
          />
        </label>
      </slot>
    </div>

    <div v-if="showViewToggle" class="nut-dl-footer__view mx-auto">
      <slot name="view-toggle"><DataListViewToggle /></slot>
    </div>

    <div
      v-if="paginationControls.showPagesList"
      :class="
        mergeDataListUiClass(
          `nut-dl-footer__pages ml-auto flex items-center ${geometry.toolbarGap}`,
          undefined,
          ui.pages,
        )
      "
    >
      <slot
        name="page-count"
        v-bind="flags"
        :current="internals.pagination.currentPage.value"
        :total="internals.pagination.totalPages.value"
        :total-label="pageCountLabel"
      />

      <slot
        name="navigation"
        :state="internals.pagination.state.value"
        :set-page="internals.pagination.setPage"
        :next="internals.pagination.next"
        :previous="internals.pagination.previous"
      >
        <div
          v-if="compact && hasRows && !booting"
          :class="
            mergeDataListUiClass(
              'nut-dl-pager nut-dl-pager--compact flex items-center gap-1.5',
              undefined,
              ui.controls,
            )
          "
        >
          <UButton
            color="neutral"
            variant="outline"
            :size="controlSize"
            icon="i-lucide-chevron-left"
            square
            :aria-label="t('table.footer.previousPage')"
            :disabled="!internals.pagination.canPreviousPage.value"
            :ui="{ base: mergeDataListUiClass('nut-dl-pager__btn', undefined, ui.button) }"
            @click="internals.pagination.previous()"
          />
          <span
            class="nut-dl-pager__of min-w-11 text-center text-[12.5px] font-semibold tabular-nums text-highlighted"
          >
            {{
              t('table.footer.pageOf', {
                current: formatCount(internals.pagination.currentPage.value),
                total: pageCountLabel,
              })
            }}
          </span>
          <UButton
            color="neutral"
            variant="outline"
            :size="controlSize"
            icon="i-lucide-chevron-right"
            square
            :aria-label="t('table.footer.nextPage')"
            :disabled="!internals.pagination.canNextPage.value"
            :ui="{ base: mergeDataListUiClass('nut-dl-pager__btn', undefined, ui.button) }"
            @click="internals.pagination.next()"
          />
        </div>
        <UPagination
          v-else-if="internals.pagination.totalPages.value > 0 && hasRows && !booting"
          v-bind="paginationProps"
          v-model:page="page"
          :total="pagerTotal"
          :items-per-page="internals.pagination.pageSize.value"
          :ui="{
            root: mergeDataListUiClass('nut-dl-pager', undefined, ui.controls),
            list: 'gap-0.5',
            item: mergeDataListUiClass('nut-dl-pager__btn tabular-nums', undefined, ui.button),
            first: mergeDataListUiClass(
              `nut-dl-pager__btn ${controlProps.firstLast === false ? 'hidden' : ''}`,
              undefined,
              ui.button,
            ),
            prev: mergeDataListUiClass('nut-dl-pager__btn', undefined, ui.button),
            next: mergeDataListUiClass('nut-dl-pager__btn', undefined, ui.button),
            last: mergeDataListUiClass(
              // The last page is unknown without an exact total.
              `nut-dl-pager__btn ${controlProps.firstLast === false || !flags.isExact ? 'hidden' : ''}`,
              undefined,
              ui.button,
            ),
          }"
        >
          <template v-for="control in pagerControls" #[control.slot]>
            <UButton v-bind="control.props" :aria-label="control.label" />
          </template>
          <template #item="{ item, page: current }">
            <UButton
              v-if="item.type === 'page'"
              :color="current === item.value ? paginationProps.activeColor : paginationProps.color"
              :variant="
                current === item.value ? paginationProps.activeVariant : paginationProps.variant
              "
              :size="paginationProps.size"
              :label="pageLabel(item.value)"
              :aria-label="t('table.footer.page', { current: item.value, total: pageCountLabel })"
              :to="paginationProps.to?.(item.value)"
              :class="pageLabel(item.value).length > 2 ? 'w-auto px-1.5' : undefined"
              :ui="{ label: 'min-w-5 text-center' }"
              square
            />
          </template>
        </UPagination>
      </slot>
    </div>
  </footer>
</template>
