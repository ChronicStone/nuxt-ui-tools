import { describe, expect, it } from 'vitest'

import { en, fr } from '#ui-tools/i18n/locales'
import { translateUiToolsMessage } from '#ui-tools/i18n/utils'

describe('plural messages', () => {
  it('picks the singular form the locale calls « one »', () => {
    expect(translateUiToolsMessage('display.showMore', { count: 1 }, fr)).toBe('+ 1 autre')
    expect(translateUiToolsMessage('display.showMore', { count: 0 }, fr)).toBe('+ 0 autre')
    expect(translateUiToolsMessage('display.showMore', { count: 4 }, fr)).toBe('+ 4 autres')
    expect(
      translateUiToolsMessage('spreadsheet.file.sheetCount', { count: 1, value: '1' }, fr),
    ).toBe('1 feuille')
    expect(
      translateUiToolsMessage('spreadsheet.file.sheetCount', { count: 3, value: '3' }, en),
    ).toBe('3 sheets')
    expect(translateUiToolsMessage('spreadsheet.file.rowCount', { count: 1, value: '1' }, en)).toBe(
      '1 row',
    )
  })

  it('keeps messages without forms and falls back to the last form without a count', () => {
    expect(translateUiToolsMessage('display.showMore', { count: 2 }, en)).toBe('+ 2 more')
    expect(translateUiToolsMessage('display.showMore', undefined, fr)).toBe('+ {count} autres')
  })

  it('reads a locale code written with an underscore', () => {
    expect(
      translateUiToolsMessage('display.showMore', { count: 1 }, { ...fr, code: 'fr_FR' }),
    ).toBe('+ 1 autre')
  })
})
