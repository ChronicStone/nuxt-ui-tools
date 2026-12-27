import type { DropdownMenuItem } from '@nuxt/ui/components/DropdownMenu.vue'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'

import DataListBoard from '#ui-tools/table/components/data-list/data-list-board.vue'
import DataListSelectionActions from '#ui-tools/table/components/data-list/data-list-selection-actions.vue'

import { must } from '../../helpers/must'
import { createDealBackend, createDeals, createDealsSchema } from '../fixtures/deals'
import type { DealsSchemaOptions } from '../fixtures/deals'
import { mountLoaded } from '../harness'
import type { Harness, MountOptions } from '../harness'

let harness: Harness | undefined
afterEach(() => harness?.unmount())

/* happy-dom measures nothing, and a column only draws the cards that fit in it. */
beforeAll(() => {
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(600)
  vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(276)
})
afterAll(() => vi.restoreAllMocks())

async function mountBoard(
  options: Partial<DealsSchemaOptions> & Pick<MountOptions, 'breakpoint' | 'query'> = {},
) {
  const { breakpoint, query, ...schema } = options
  const backend = createDealBackend({ rows: createDeals({ lead: 3, quote: 1, won: 1 }) })
  harness = await mountLoaded({
    breakpoint,
    query,
    render: () => [h(DataListBoard), h(DataListSelectionActions)],
    schema: createDealsSchema({ backend, onMove: backend.save, ...schema }),
  })
  const mounted = harness
  await mounted.until(() =>
    mounted.internals.queryContent.board.columns.value.every((column) => !column.isLoading),
  )
  return mounted
}

function stage(mounted: Harness, id: string) {
  return mounted.internals.queryContent.board.columnOf(id)?.key
}

function columnsOf(items: DropdownMenuItem[]) {
  return items.map((item) => [item.label, Boolean(item.disabled), item.current, item.reason])
}

describe('« Move to » on a selection', () => {
  function barItems(mounted: Harness): DropdownMenuItem[] {
    return mounted.wrapper
      .findComponent(DataListSelectionActions)
      .findComponent({ name: 'UDropdownMenu' })
      .props('items')
  }

  it('shows the bar without any bulk action, and moves the selected cards', async () => {
    const mounted = await mountBoard()
    expect(mounted.wrapper.find('.nut-dl-selbar').exists()).toBe(false)
    mounted.internals.selection.selectRows({ rowIds: ['lead-1', 'lead-2'] })
    await mounted.flush()

    expect(mounted.wrapper.find('.nut-dl-selbar__move').text()).toBe('Déplacer vers')
    // One destination for the selected cards only: there is nothing to say about all results.
    expect(mounted.wrapper.find('.nut-dl-selbar__scope').exists()).toBe(false)
    expect(columnsOf(barItems(mounted))).toStrictEqual([
      ['Prospect', true, true, undefined],
      ['Devis', false, false, undefined],
      ['Gagné', false, false, undefined],
      ['Sans étape', false, false, undefined],
    ])

    must(barItems(mounted)[2]).onSelect?.(new Event('select'))
    await mounted.flush()
    expect([
      stage(mounted, 'lead-1'),
      stage(mounted, 'lead-2'),
      stage(mounted, 'lead-3'),
      mounted.internals.selection.selectedKeys.value,
      mounted.wrapper.find('.nut-dl-selbar').exists(),
    ]).toStrictEqual(['won', 'won', 'lead', [], false])
  })

  it('says why a column refuses one of the cards', async () => {
    const mounted = await mountBoard({
      canMove: ({ row, to }) =>
        to === 'won' && row.id === 'lead-2' ? 'Montant requis' : to !== null,
    })
    mounted.internals.selection.selectRows({ rowIds: ['lead-1', 'lead-2'] })
    await mounted.flush()
    expect(columnsOf(barItems(mounted)).slice(2)).toStrictEqual([
      ['Gagné', true, false, 'Montant requis'],
      ['Sans étape', true, false, 'Impossible ici'],
    ])
  })

  it('stays away from a board nobody can move', async () => {
    const mounted = await mountBoard({ onMove: undefined })
    mounted.internals.selection.selectRows({ rowIds: ['lead-1'] })
    await mounted.flush()
    expect(mounted.wrapper.find('.nut-dl-selbar').exists()).toBe(false)
  })
})

describe('« Move to » on a card', () => {
  function cardMenu(mounted: Harness, id: string): DropdownMenuItem[][] {
    return mounted.wrapper
      .find(`[data-row-id="${id}"]`)
      .findComponent({ name: 'UDropdownMenu' })
      .props('items')
  }

  it('is offered even when the schema has no row action', async () => {
    const mounted = await mountBoard()
    const [group] = cardMenu(mounted, 'lead-2')
    const [move] = must(group)
    expect([must(group).length, move?.label]).toStrictEqual([1, 'Déplacer vers'])

    const target = must(must(move).children?.[1])
    if (Array.isArray(target)) throw new Error('expected a flat list of columns')
    target.onSelect?.(new Event('select'))
    await mounted.flush()
    expect([stage(mounted, 'lead-2'), stage(mounted, 'lead-1')]).toStrictEqual(['quote', 'lead'])
  })

  it('opens the columns inside the sheet on a phone', async () => {
    const mounted = await mountBoard({ breakpoint: 'sm' })
    await mounted.wrapper
      .find('[data-row-id="lead-1"] [data-ui="UDrawer"] [data-ui-trigger]')
      .trigger('click')
    const sheet = () => mounted.wrapper.find('[data-row-id="lead-1"]').findAll('.nut-dl-sheet__row')
    expect(sheet().map((row) => row.text())).toStrictEqual(['Déplacer vers'])
    await must(sheet()[0]).trigger('click')
    expect(sheet().map((row) => row.text())).toStrictEqual([
      'Déplacer vers',
      'Prospect',
      'Devis',
      'Gagné',
      'Sans étape',
    ])
    await must(sheet()[2]).trigger('click')
    await mounted.flush()
    expect(stage(mounted, 'lead-1')).toBe('quote')
  })
})
