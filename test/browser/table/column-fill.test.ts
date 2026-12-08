import { afterEach, describe, expect, it } from 'vitest'
import { h } from 'vue'

import TableRenderer from '#ui-tools/table/components/table/table-renderer.vue'

import { createAuditSchema } from '../../dom/fixtures/accounts'
import { mountLoaded } from '../../dom/harness'
import type { Harness } from '../../dom/harness'

let harness: Harness | undefined
afterEach(() => harness?.unmount())

async function mountAudit(options: {
  width: number
  sizes: NonNullable<Parameters<typeof createAuditSchema>[0]>['sizes']
}) {
  harness = await mountLoaded({
    render: () =>
      h('div', { style: { width: `${options.width}px` } }, [h(TableRenderer, { height: '420px' })]),
    schema: createAuditSchema({ sizes: options.sizes }),
  })
  const w = harness.wrapper
  await harness.until(() => w.findAll('tbody tr.nut-dl-row').length > 0, 4000)
  return w
}

function widthOf(w: Harness['wrapper'], column: string) {
  return Math.round(w.find(`thead th[data-col="${column}"]`).element.getBoundingClientRect().width)
}

describe('table column widths', () => {
  it('widens the data columns to fill the spare width instead of adding a filler', async () => {
    harness = await mountLoaded({
      render: () =>
        h('div', { style: { width: '1200px' } }, [h(TableRenderer, { height: '420px' })]),
      schema: createAuditSchema(),
    })
    const w = harness.wrapper
    await harness.until(() => w.findAll('tbody tr.nut-dl-row').length > 0, 4000)
    await harness.until(
      () => w.find('thead th[data-col="action"]').element.getBoundingClientRect().width > 160,
      4000,
    )

    const scroll = w.find('.nut-dl-table__scroll').element.getBoundingClientRect()
    const action = w.find('thead th[data-col="action"]').element.getBoundingClientRect()
    const actor = w.find('thead th[data-col="actor"]').element.getBoundingClientRect()
    const date = w.find('thead th[data-col="at"]').element.getBoundingClientRect()

    expect([
      w.find('.nut-dl-table__fill').exists(),
      Math.round(date.right - scroll.right),
      Math.round(action.width + actor.width + date.width - scroll.width),
    ]).toStrictEqual([false, 0, 0])
    expect(action.width).toBeGreaterThan(160)
  })

  it('keeps capped columns at their maxWidth and leaves the rest empty when all are capped', async () => {
    const w = await mountAudit({
      sizes: {
        action: { maxWidth: 160 },
        actor: { maxWidth: 200, width: 200 },
        at: { maxWidth: 180, width: 180 },
      },
      width: 1200,
    })
    await harness?.until(() => w.find('thead .nut-dl-table__fill').exists(), 4000)

    expect([widthOf(w, 'action'), widthOf(w, 'actor'), widthOf(w, 'at')]).toStrictEqual([
      160, 200, 180,
    ])
  })

  it('lets a column without a maxWidth take all the room the capped ones leave', async () => {
    const w = await mountAudit({
      sizes: { action: { maxWidth: 160 }, at: { maxWidth: 180, width: 180 } },
      width: 1600,
    })
    await harness?.until(() => widthOf(w, 'actor') > 900, 4000)
    const scroll = w.find('.nut-dl-table__scroll').element.clientWidth

    expect([
      w.find('.nut-dl-table__fill').exists(),
      widthOf(w, 'action'),
      widthOf(w, 'at'),
      Math.round(widthOf(w, 'action') + widthOf(w, 'actor') + widthOf(w, 'at') - scroll),
    ]).toStrictEqual([false, 160, 180, 0])
  })
})
