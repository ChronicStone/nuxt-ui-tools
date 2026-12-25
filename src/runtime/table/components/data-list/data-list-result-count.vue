<script setup lang="ts">
import { computed } from 'vue'

import { useUiToolsLocale } from '#ui-tools/i18n'

import { useDataListUi } from '../../composables/use-data-list-ui'
import { useRowCountFormat } from '../../composables/use-row-count-format'
import { useTableInternals } from '../../composables/use-table-internals'
import type { DataListControlSize, DataListResultCountUi, TableRowCountFlags } from '../../types'
import { mergeDataListUiClass, resolveDataListControlGeometry } from '../../utils'

const props = defineProps<{ size?: DataListControlSize; ui?: DataListResultCountUi }>()

defineSlots<{
  default?: (
    props: TableRowCountFlags & {
      loadedCount: number
      /** Rows that match: the total, a floor (`isCapped`), an estimate (`isEstimated`), or `null` when not counted. */
      totalCount: number | null
      /** Whether a count came back; `false` with a `none` count. */
      known: boolean
      /** The count as shown: `1,234`, `10,000+` (capped), `~10,000` (estimated), or the loaded rows. */
      formattedCount: string
    },
  ) => import('vue').VNodeChild
}>()

const internals = useTableInternals()
const dataListUi = useDataListUi()
const { t } = useUiToolsLocale()
const formatCount = useRowCountFormat()
const loadedCount = computed(() => internals.queryContent.data.value.rows.length)
const totalCount = computed(() => internals.pagination.rowCount.value)
const flags = computed(() => internals.pagination.countFlags.value)
const formattedCount = computed(() =>
  totalCount.value == null
    ? formatCount(loadedCount.value)
    : formatCount(totalCount.value, flags.value),
)
const rootUi = computed(() => dataListUi.ui.value.resultCount?.ui)
const resolvedSize = computed(
  () => props.size ?? dataListUi.ui.value.resultCount?.size ?? dataListUi.controlSize.value,
)
const geometry = computed(() => resolveDataListControlGeometry(resolvedSize.value))
</script>

<template>
  <slot
    v-bind="flags"
    :loaded-count="loadedCount"
    :total-count="totalCount"
    :known="totalCount != null"
    :formatted-count="formattedCount"
  >
    <span
      :class="mergeDataListUiClass(`${geometry.text} text-muted`, rootUi?.root, props.ui?.root)"
    >
      {{
        totalCount == null ? t('table.states.loaded', { count: formattedCount }) : formattedCount
      }}
    </span>
  </slot>
</template>
