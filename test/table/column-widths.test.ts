import { describe, expect, it } from 'vitest'

import { distributeSpareWidth } from '#ui-tools/table/utils/columns/widths'

describe('distributeSpareWidth', () => {
  it('shares spare width in proportion to size when nothing is capped', () => {
    const widths = distributeSpareWidth({
      columns: [
        { id: 'a', size: 100 },
        { id: 'b', size: 300 },
      ],
      spare: 100,
    })

    expect(widths.get('a')).toBe(125)
    expect(widths.get('b')).toBe(375)
  })

  it('never grows a column past its maxSize and gives the rest to the others', () => {
    const widths = distributeSpareWidth({
      columns: [
        { id: 'number', maxSize: 72, size: 72 },
        { id: 'client', size: 160 },
        { id: 'status', maxSize: 164, size: 164 },
        { id: 'articles', size: 160 },
      ],
      spare: 160,
    })

    expect(widths.get('number')).toBe(72)
    expect(widths.get('status')).toBe(164)
    expect(widths.get('client')).toBe(240)
    expect(widths.get('articles')).toBe(240)
  })

  it('caps a column part-way and hands its overflow to the open columns', () => {
    const widths = distributeSpareWidth({
      columns: [
        { id: 'a', maxSize: 110, size: 100 },
        { id: 'b', size: 100 },
      ],
      spare: 100,
    })

    expect(widths.get('a')).toBe(110)
    expect(widths.get('b')).toBe(190)
  })

  it('still fills the body when every column is capped', () => {
    const widths = distributeSpareWidth({
      columns: [
        { id: 'a', maxSize: 100, size: 100 },
        { id: 'b', maxSize: 300, size: 300 },
      ],
      spare: 40,
    })

    expect((widths.get('a') ?? 0) + (widths.get('b') ?? 0)).toBe(440)
  })

  it('uses up exactly the spare width', () => {
    const columns = [
      { id: 'a', size: 72, maxSize: 72 },
      { id: 'b', size: 148, maxSize: 160 },
      { id: 'c', size: 161 },
      { id: 'd', size: 97 },
    ]
    const widths = distributeSpareWidth({ columns, spare: 333 })
    const total = [...widths.values()].reduce((sum, width) => sum + width, 0)

    expect(total).toBe(72 + 148 + 161 + 97 + 333)
  })
})
