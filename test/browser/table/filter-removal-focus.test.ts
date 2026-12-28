import { afterEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'

import DataListFilterTags from '#ui-tools/table/components/data-list/data-list-filter-tags.vue'

import { createAccountsSchema } from '../../dom/fixtures/accounts'
import { mountLoaded } from '../../dom/harness'
import type { Harness } from '../../dom/harness'
import { must } from '../../helpers/must'

vi.mock('@nuxt/ui/components/Popover.vue', () => import('../../dom/stubs/nuxt-ui/reka-popover'))

let harness: Harness | undefined
afterEach(() => harness?.unmount())

const tags = () => [...document.querySelectorAll<HTMLElement>('.nut-dl-tag-wrap')]
const tag = (label: string) =>
  must(
    tags().find((item) => item.textContent?.includes(label)),
    label,
  )
const remove = (label: string) =>
  must(tag(label).querySelector<HTMLElement>('.nut-dl-tag__dismiss'))
const focused = () => document.activeElement?.textContent?.trim()

/** « Statut » always shows; « Pays » and « Synchronisation EDOF » are there because they are set. */
async function mountBar(props: { showAdd?: boolean; showClear?: boolean } = {}) {
  const mounted = await mountLoaded({
    render: () =>
      h('div', [
        h('input', { 'data-elsewhere': '' }),
        h(DataListFilterTags, { showAdd: true, showClear: true, ...props }),
      ]),
    schema: createAccountsSchema(),
  })
  harness = mounted
  const { filters } = mounted.internals
  filters.setOptionFilterValues({ key: 'country', values: ['FR'] })
  filters.setScalarFilterValue({ key: 'edofSync', operator: 'is', value: true })
  await expect.poll(() => tags().length).toBe(3)
  // Someone reads the bar before pressing: by then the filters are in the URL.
  await expect.poll(() => Object.keys(mounted.query()).length).toBe(2)
  return mounted
}

/** As Enter does, without a key press: Firefox drops it while another test page holds the window. */
function press(button: HTMLElement) {
  button.focus()
  button.click()
}

describe('focus when a filter leaves the bar', () => {
  it('goes to the next filter', async () => {
    await mountBar()
    press(remove('Pays'))
    await expect.poll(() => tags().length).toBe(2)
    expect(focused()).toBe('Synchronisation EDOF')
  })

  it('goes to « Ajouter un filtre » after the last one', async () => {
    await mountBar()
    press(remove('Synchronisation EDOF'))
    await expect.poll(() => tags().length).toBe(2)
    expect(document.activeElement).toBe(document.querySelector('.nut-dl-tag--add'))
  })

  it('goes to the filter before when nothing follows', async () => {
    await mountBar({ showAdd: false, showClear: false })
    press(remove('Synchronisation EDOF'))
    await expect.poll(() => tags().length).toBe(2)
    expect(focused()).toBe('Pays')
  })

  it('skips the filters that leave with it', async () => {
    await mountBar()
    press(must(document.querySelector<HTMLElement>('.nut-dl-tag--clear')))
    await expect.poll(() => tags().length).toBe(1)
    expect(document.activeElement).toBe(document.querySelector('.nut-dl-tag--add'))
  })

  it('moves on when the filter is cleared from its editor', async () => {
    const mounted = await mountBar()
    press(must(tag('Pays').querySelector<HTMLElement>('.nut-dl-tag__value')))
    await expect.poll(() => document.querySelector('[role="dialog"]')).not.toBeNull()
    const dialog = must(document.querySelector<HTMLElement>('[role="dialog"]'))
    await expect.poll(() => dialog.contains(document.activeElement)).toBeTruthy()
    mounted.internals.filters.clearFilter({ key: 'country' })
    await expect.poll(() => tags().length).toBe(2)
    await mounted.flush()
    expect(focused()).toBe('Synchronisation EDOF')
  })

  it('leaves the focus alone when it is not on what leaves', async () => {
    const mounted = await mountBar()
    const elsewhere = must(document.querySelector<HTMLElement>('[data-elsewhere]'))
    elsewhere.focus()
    mounted.internals.filters.clearFilter({ key: 'country' })
    await expect.poll(() => tags().length).toBe(2)
    expect(document.activeElement).toBe(elsewhere)

    const status = must(tag('Statut').querySelector('button'))
    status.focus()
    mounted.internals.filters.clearFilter({ key: 'edofSync' })
    await expect.poll(() => tags().length).toBe(1)
    expect(document.activeElement).toBe(status)
  })
})
