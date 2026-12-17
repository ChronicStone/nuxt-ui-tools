import { afterEach, describe, expect, it } from 'vitest'
import { page } from 'vitest/browser'

import { defineFormSchema } from '#ui-tools/form'

import { mountForm } from '../../dom/form/harness'
import type { FormHarness } from '../../dom/form/harness'
import { must } from '../../helpers/must'
import { settle } from '../dashboard/layout'

let harness: FormHarness | null = null

afterEach(() => {
  harness?.unmount()
  harness = null
})

function schema(columns: number) {
  return defineFormSchema({
    fields: [
      {
        fields: Array.from({ length: columns }, (_, index) => ({
          key: `c${index}`,
          label: `Column ${index}`,
          layout: { width: 180 },
          type: 'text' as const,
        })),
        key: 'rows',
        props: { handle: 'start', stickyStart: 3 },
        type: 'array-table',
      },
    ],
  })
}

async function mountAt(width: number, columns: number) {
  await page.viewport(width, 800)
  harness = await mountForm({
    input: { rows: [{ c0: 'A' }, { c0: 'B' }] },
    schema: schema(columns),
  })
  await settle()
  await new Promise((resolve) => setTimeout(resolve, 50))
  await settle()
  return harness
}

function headerCells() {
  return [...document.querySelectorAll<HTMLElement>('thead th')]
}

describe('array table sideways layout', () => {
  it('pins the handle and the first field columns at growing offsets while scrolling', async () => {
    await mountAt(700, 6)
    const cells = headerCells()
    const pinned = cells.slice(0, 3)
    for (const cell of pinned) expect(getComputedStyle(cell).position).toBe('sticky')
    const lefts = pinned.map((cell) => Number.parseFloat(cell.style.left))
    expect(lefts[0]).toBe(0)
    expect(must(lefts[1])).toBeCloseTo(must(pinned[0]).getBoundingClientRect().width, 0)
    expect(must(lefts[2])).toBeGreaterThan(must(lefts[1]))
    expect(must(cells[3]).style.position).toBe('')

    const viewport = must(document.querySelector<HTMLElement>('table')?.parentElement)
    const before = must(pinned[2]).getBoundingClientRect().left
    viewport.scrollLeft = 300
    await settle()
    expect(viewport.scrollLeft).toBeGreaterThan(0)
    expect(must(pinned[2]).getBoundingClientRect().left).toBeCloseTo(before, 0)
    expect(must(cells[3]).getBoundingClientRect().left).toBeLessThan(before + 180)
  })

  it('casts the actions shadow only when the table overflows', async () => {
    await mountAt(1400, 2)
    expect(must(headerCells().at(-1)).className).not.toContain('shadow-')
    harness?.unmount()
    await mountAt(700, 6)
    expect(must(headerCells().at(-1)).className).toContain('shadow-')
  })
})
