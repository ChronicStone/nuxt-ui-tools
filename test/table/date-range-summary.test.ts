import { describe, expect, it } from 'vitest'

import { formatDateRangeSummary } from '../../src/runtime/table/utils/filters/common'

const summary = (from?: Date, to?: Date) =>
  formatDateRangeSummary({
    from,
    locale: 'fr',
    fromLabel: (date) => `à partir du ${date}`,
    to,
    untilLabel: (date) => `jusqu’au ${date}`,
  })

describe('date range summary', () => {
  it('names a whole month or a whole year', () => {
    expect(summary(new Date(2026, 10, 1), new Date(2026, 10, 30, 23, 59))).toBe('nov. 2026')
    expect(summary(new Date(2025, 0, 1), new Date(2025, 11, 31))).toBe('2025')
  })

  it('folds what both ends share', () => {
    expect(summary(new Date(2026, 11, 16), new Date(2026, 11, 16))).toBe('16 déc. 2026')
    expect(summary(new Date(2026, 11, 1), new Date(2026, 11, 16))).toBe('1 – 16 déc. 2026')
    expect(summary(new Date(2026, 10, 17), new Date(2026, 11, 16))).toBe('17 nov. – 16 déc. 2026')
    expect(summary(new Date(2025, 11, 12), new Date(2026, 0, 3))).toBe(
      '12 déc. 2025 – 3 janv. 2026',
    )
  })

  it('reads a range open on one side', () => {
    expect(summary(new Date(2026, 11, 1))).toBe('à partir du 1 déc. 2026')
    expect(summary(undefined, new Date(2026, 10, 30))).toBe('jusqu’au 30 nov. 2026')
  })
})
