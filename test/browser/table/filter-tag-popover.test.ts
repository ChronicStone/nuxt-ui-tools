import { afterEach, describe, expect, it, vi } from 'vitest'
import { userEvent } from 'vitest/browser'
import { h } from 'vue'

import DataListFilterTags from '#ui-tools/table/components/data-list/data-list-filter-tags.vue'

import { createAccountsSchema } from '../../dom/fixtures/accounts'
import { mountLoaded } from '../../dom/harness'
import type { Harness } from '../../dom/harness'
import { must } from '../../helpers/must'

vi.mock('@nuxt/ui/components/Popover.vue', () => import('../../dom/stubs/nuxt-ui/reka-popover'))

let harness: Harness | undefined
afterEach(() => harness?.unmount())

function element(selector: string) {
  return must(document.querySelector<HTMLElement>(selector), selector)
}

function popupAttributes(target: Element) {
  return ['aria-haspopup', 'aria-expanded'].map((name) => target.getAttribute(name))
}

const dialog = () => document.querySelector<HTMLElement>('[role="dialog"]')
const value = () => element('.nut-dl-tag__value')

async function mountTag(slots?: Record<string, () => ReturnType<typeof h>>) {
  harness = await mountLoaded({
    render: () =>
      h('div', [
        h('input', { 'data-elsewhere': '' }),
        h('p', { 'data-blank': '', style: { height: '400px' } }),
        h(DataListFilterTags, { showAdd: false, showClear: false }, slots),
      ]),
    schema: createAccountsSchema({ statusDefault: ['active'] }),
  })
}

async function openEditor(button: () => HTMLElement = value) {
  await userEvent.click(button())
  await expect.poll(dialog).not.toBeNull()
}

describe('filter tag popover', () => {
  it('says on the buttons, not on the tag around them, that they open the editor', async () => {
    await mountTag()
    const wrap = element('.nut-dl-tag-wrap')

    expect(popupAttributes(wrap)).toStrictEqual([null, null])
    expect(wrap.hasAttribute('type')).toBeFalsy()
    expect(popupAttributes(value())).toStrictEqual(['dialog', 'false'])

    await openEditor()
    expect(popupAttributes(wrap)).toStrictEqual([null, null])
    expect(popupAttributes(value())).toStrictEqual(['dialog', 'true'])
    expect(value().getAttribute('aria-controls')).toBe(must(dialog()).id)
  })

  it('names the editor after its tag', async () => {
    await mountTag()
    await openEditor()
    const name = must(dialog()).getAttribute('aria-labelledby')
    expect(name).toBeTruthy()
    expect(document.querySelector(`[id="${name}"]`)).toBe(element('.nut-dl-tag-wrap'))
  })

  it('stays open when its own tag is pressed', async () => {
    await mountTag()
    await openEditor()
    const opened = must(dialog())
    const states: (string | undefined)[] = []
    const observer = new MutationObserver(() => states.push(opened.dataset.state))
    observer.observe(opened, { attributeFilter: ['data-state'], attributes: true })

    await userEvent.click(value())
    await harness?.flush()
    observer.disconnect()
    expect(states).toStrictEqual([])
    expect(dialog()).toBe(opened)
  })

  it('gives the focus back to the button that opened it', async () => {
    await mountTag()
    await openEditor()
    await userEvent.keyboard('{Escape}')
    await expect.poll(dialog).toBeNull()
    await expect.poll(() => document.activeElement).toBe(value())
  })

  it('leaves the focus where the person pressed outside', async () => {
    await mountTag()
    await openEditor()
    const elsewhere = element('[data-elsewhere]')
    await userEvent.click(elsewhere)
    await expect.poll(dialog).toBeNull()
    await expect.poll(() => document.activeElement).toBe(elsewhere)

    await openEditor()
    await userEvent.click(element('[data-blank]'))
    await expect.poll(dialog).toBeNull()
    await harness?.flush()
    expect(element('.nut-dl-tag-wrap').contains(document.activeElement)).toBeFalsy()
  })

  it('keeps a trigger of the consumer as the trigger', async () => {
    await mountTag({ filter: () => h('button', { 'data-own': '', type: 'button' }, 'Statut') })
    const own = element('[data-own]')
    expect(own.getAttribute('aria-haspopup')).toBe('dialog')
    await openEditor(() => own)
    expect(own.getAttribute('aria-expanded')).toBe('true')
    await userEvent.keyboard('{Escape}')
    await expect.poll(dialog).toBeNull()
    await expect.poll(() => document.activeElement).toBe(own)
  })
})
