import { afterEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'

import DataListBoard from '#ui-tools/table/components/data-list/data-list-board.vue'

import { must } from '../../helpers/must'
import { createDealBackend, createDeals, createDealsSchema } from '../fixtures/deals'
import type { DealsSchemaOptions } from '../fixtures/deals'
import { mountLoaded } from '../harness'
import type { Harness, MountOptions } from '../harness'

let harness: Harness | undefined
afterEach(() => {
  harness?.unmount()
  localStorage.clear()
})

async function mountBoard(
  deals: Record<string, number>,
  options: Partial<DealsSchemaOptions> &
    Pick<MountOptions, 'breakpoint'> & { failingStage?: string } = {},
) {
  const { breakpoint, failingStage, ...schema } = options
  const backend = createDealBackend({ rows: createDeals(deals) })
  backend.failingStage = failingStage
  harness = await mountLoaded({
    breakpoint,
    render: () => h(DataListBoard),
    schema: createDealsSchema({ backend, ...schema }),
  })
  await settled(harness)
  return { backend, harness }
}

async function settled(mounted: Harness) {
  await mounted.until(() =>
    mounted.internals.queryContent.board.columns.value.every(
      (entry) => entry.collapsed || (!entry.isLoading && !entry.isFetching),
    ),
  )
  await mounted.flush(4)
}

function column(key: string) {
  return must(document.querySelector<HTMLElement>(`[data-column="${key}"]`))
}
function words(key: string) {
  return [...column(key).querySelectorAll('.nut-dl-board__empty span')].map((line) =>
    line.textContent?.trim(),
  )
}

describe('a column without cards', () => {
  it('says so in its own words, or in the library’s', async () => {
    await mountBoard({ lead: 1 })
    expect(words('won')).toStrictEqual(['Aucune affaire gagnée'])
    expect(words('quote')).toStrictEqual(['Rien ici pour le moment'])
    expect(words('lead')).toStrictEqual([])
  })

  it('blames the search or another filter, never the choice of columns', async () => {
    const { harness: mounted } = await mountBoard({ lead: 1, quote: 1 })
    mounted.internals.filters.setOptionFilterValues({ key: 'stage', values: ['lead', 'won'] })
    await settled(mounted)
    expect(words('won')[0]).toBe('Aucune affaire gagnée')

    mounted.internals.filters.searchQuery.value = 'lead'
    await mounted.until(() => mounted.internals.filters.hasActiveSearch.value)
    await settled(mounted)
    expect(words('won')).toStrictEqual(['Aucun résultat'])
  })

  it('never calls a folded column empty on a phone before it was read', async () => {
    await mountBoard({ lead: 1, won: 2 }, { breakpoint: 'sm', collapsed: ['won'] })
    expect(words('won')).toStrictEqual([])
    expect(column('won').querySelector('[aria-hidden="true"]')).not.toBeNull()
    expect(words('quote')).toStrictEqual(['Rien ici pour le moment'])
  })

  it('blames a filter on the column field that reads another one', async () => {
    const { harness: mounted } = await mountBoard(
      { lead: 1, won: 1 },
      { resolveStage: () => ({ key: 'id', operator: 'is', type: 'condition', value: 'lead-1' }) },
    )
    mounted.internals.filters.setOptionFilterValues({ key: 'stage', values: ['lead'] })
    await mounted.until(() => mounted.internals.queryContent.board.columns.value[2]?.count === 0)
    await settled(mounted)
    expect(words('won')).toStrictEqual(['Aucun résultat'])
  })

  it('offers to load again when its cards could not be', async () => {
    const { backend } = await mountBoard({ lead: 1, won: 1 }, { failingStage: 'won' })
    await vi.waitFor(() => expect(words('won')).toStrictEqual(['Chargement impossible']))
    expect(column('won').querySelector('[role="alert"]')).not.toBeNull()

    backend.failingStage = undefined
    must(column('won').querySelector<HTMLElement>('.nut-dl-board__empty button')).click()
    await vi.waitFor(() => expect(words('won')).toStrictEqual([]))
  })
})

describe('a board without any card', () => {
  it('keeps its columns in view and says it once', async () => {
    const { harness: mounted } = await mountBoard({ lead: 2 }, { collapsed: ['won'], facets: true })
    mounted.internals.filters.searchQuery.value = 'nothing like it'
    await mounted.until(() => document.querySelector('.nut-dl-board-art') !== null)

    expect(
      [...document.querySelectorAll('.nut-dl-board__label')].map((label) => label.textContent),
    ).toStrictEqual(['Prospect', 'Devis', 'Gagné', 'Sans étape'])
    expect(document.querySelectorAll('.nut-dl-board__empty')).toHaveLength(0)
    expect(document.querySelectorAll('[role="status"].nut-dl-empty')).toHaveLength(1)
    expect(document.querySelector('.nut-dl-empty__title')?.textContent).toBe(
      'Aucun résultat pour ces filtres',
    )
  })

  it('gives the whole screen to the message on a phone', async () => {
    await mountBoard({}, { breakpoint: 'sm' })
    expect(document.querySelector('.nut-dl-board__tabs')).toBeNull()
    expect(document.querySelector('.nut-dl-board-art')).not.toBeNull()
  })
})

describe('the name of a column', () => {
  it('is a heading right under the title of the page', async () => {
    await mountBoard({ lead: 2 })
    expect(column('lead').querySelector('h2')?.textContent).toBe('Prospect')
    expect(column('lead').querySelector('h3')).toBeNull()
  })

  it('is read with its count when the column is folded, as it shows', async () => {
    await mountBoard({ lead: 1, won: 2 }, { collapsed: ['won'], facets: true })
    const rail = must(column('won').querySelector<HTMLElement>('.nut-dl-board__rail'))
    await vi.waitFor(() =>
      expect(
        [...rail.children].map((part) => part.textContent?.trim()).filter(Boolean),
      ).toStrictEqual(['2', 'Gagné']),
    )
    expect(rail.getAttribute('aria-expanded')).toBe('false')
    // A name of its own would hide the count from a screen reader.
    expect(rail.hasAttribute('aria-label')).toBe(false)
  })
})
