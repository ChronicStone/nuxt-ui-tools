import { describe, expect, it } from 'vitest'

import { distributeSpareWidth } from '#ui-tools/table/utils/columns/widths'

function widthsOf(options: Parameters<typeof distributeSpareWidth>[0]) {
  return [...distributeSpareWidth(options).values()]
}

describe('distributeSpareWidth', () => {
  it('shares spare width in proportion to size when nothing is capped', () => {
    const widths = widthsOf({
      columns: [
        { id: 'a', size: 100 },
        { id: 'b', size: 300 },
      ],
      spare: 100,
    })

    expect(widths).toEqual([125, 375])
  })

  it('grows a column with no maxSize past any default size', () => {
    const widths = widthsOf({
      columns: [
        { id: 'a', size: 800 },
        { id: 'b', size: 160 },
      ],
      spare: 1000,
    })

    expect(widths).toEqual([1633, 327])
  })

  it('never grows a column past its maxSize and gives the rest to the others', () => {
    const widths = widthsOf({
      columns: [
        { id: 'number', maxSize: 72, size: 72 },
        { id: 'client', size: 160 },
        { id: 'status', maxSize: 164, size: 164 },
      ],
      spare: 1004,
    })

    expect(widths).toEqual([72, 1164, 164])
  })

  it('re-shares what a capped column cannot take by size', () => {
    const widths = widthsOf({
      columns: [
        { id: 'a', maxSize: 110, size: 100 },
        { id: 'b', size: 100 },
        { id: 'c', size: 100 },
      ],
      spare: 150,
    })

    expect(widths).toEqual([110, 170, 170])
  })

  it('keeps re-sharing when a later round caps another column', () => {
    const widths = widthsOf({
      columns: [
        { id: 'a', maxSize: 110, size: 100 },
        { id: 'b', maxSize: 160, size: 100 },
        { id: 'c', size: 200 },
      ],
      spare: 400,
    })

    expect(widths).toEqual([110, 160, 530])
  })

  it('leaves the rest unshared when every column is capped', () => {
    const widths = widthsOf({
      columns: [
        { id: 'a', maxSize: 100, size: 100 },
        { id: 'b', maxSize: 320, size: 300 },
      ],
      spare: 400,
    })

    expect(widths).toEqual([100, 320])
  })

  it('uses up exactly the spare width when a column can take it', () => {
    const widths = widthsOf({
      columns: [
        { id: 'a', size: 72, maxSize: 72 },
        { id: 'b', size: 148, maxSize: 160 },
        { id: 'c', size: 161 },
        { id: 'd', size: 97 },
      ],
      spare: 333,
    })

    expect(widths.reduce((sum, width) => sum + width, 0)).toBe(72 + 148 + 161 + 97 + 333)
  })
})
