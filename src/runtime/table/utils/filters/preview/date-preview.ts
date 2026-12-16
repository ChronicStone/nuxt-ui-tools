import { useUiToolsLocale } from '#ui-tools/i18n'

import type {
  TableDateFilterDefinition,
  TableDateFilterOperator,
  TableQueryStateFilterRule,
} from '../../../types'
import {
  formatDateRangeSummary,
  formatFilterDate,
  getDateRangeValue,
  toDateFilterValue,
  toMaybeDate,
} from '../common'
import { resolveDateFilterUi } from '../ui'
import type { FilterPreviewResult } from './types'

export function buildDateFilterPreview(options: {
  definition: TableDateFilterDefinition
  rule: TableQueryStateFilterRule
}): FilterPreviewResult {
  const operator = resolveDateOperator(options.rule.operator)
  const filterUi = resolveDateFilterUi(options.definition, operator)
  const preview = operator === 'between' ? filterUi.range.preview : filterUi.scalar.preview
  const range = getDateRangeValue({ value: options.rule.value })
  const { locale, t } = useUiToolsLocale()

  if (range && (range.from || range.to)) {
    const start = toMaybeDate({ value: range.from })
    const end = toMaybeDate({ value: range.to })
    const summary = preview.rangeFormatter
      ? preview.rangeFormatter({ from: start, to: end })
      : formatDateRangeSummary({
          from: start,
          locale: locale.value.code,
          fromLabel: (date) => t('table.filters.date.from', { date }),
          to: end,
          untilLabel: (date) => t('table.filters.date.until', { date }),
        })

    return {
      active: true,
      count: [start, end].filter(Boolean).length,
      entries: [],
      summary: prefixPreviewLabel(preview.label, summary),
      tags: [],
    }
  }

  const date = toDateFilterValue({
    definition: options.definition,
    value: options.rule.value,
  })

  return {
    active: Boolean(date),
    count: date ? 1 : 0,
    entries: [],
    summary: date
      ? prefixPreviewLabel(
          preview.label,
          preview.formatter?.(date) ?? formatFilterDate({ value: date }),
        )
      : '',
    tags: [],
  }
}

function resolveDateOperator(
  value: TableQueryStateFilterRule['operator'],
): TableDateFilterOperator {
  if (value === 'isNot' || value === 'before' || value === 'after' || value === 'between') {
    return value
  }

  return 'is'
}

function prefixPreviewLabel(label: string, value: string) {
  return label && value ? `${label}: ${value}` : value
}
