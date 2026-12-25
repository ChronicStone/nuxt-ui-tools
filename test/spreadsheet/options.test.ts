import { describe, expect, it } from 'vitest'

import { createSpreadsheetFieldOptions } from '../../src/runtime/spreadsheet/utils/options'

describe('spreadsheet option index', () => {
  it('matches no option on a label several options share, and still matches their values', () => {
    const { index } = createSpreadsheetFieldOptions([
      { value: 'g1', label: 'Promo' },
      { value: 'g2', label: 'promo' },
      { value: 'g3', label: 'Site' },
    ])

    expect(index.get('promo')).toBeUndefined()
    expect(index.get('g1')?.value).toBe('g1')
    expect(index.get('g2')?.value).toBe('g2')
    expect(index.get('site')?.value).toBe('g3')
  })

  it('lets a value win over another option label', () => {
    const { index } = createSpreadsheetFieldOptions([
      { value: 'a', label: 'b' },
      { value: 'b', label: 'Other' },
    ])

    expect(index.get('b')?.value).toBe('b')
  })
})
