import { afterEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
import type { VNodeChild } from 'vue'

import FilterOptionMultipleList from '#ui-tools/table/components/filters/shared/filter-option-multiple-list.vue'
import FilterOptionSingleList from '#ui-tools/table/components/filters/shared/filter-option-single-list.vue'
import type { TableFilterOptionEntry } from '#ui-tools/table/types'

import { must } from '../../helpers/must'
import { createAccountsSchema } from '../fixtures/accounts'
import { mountDataList } from '../harness'
import type { Harness } from '../harness'

let harness: Harness | undefined
afterEach(() => harness?.unmount())

const ENTRY = { children: [], count: 3, id: 'rs', label: 'RS6905', selected: false, value: 'rs' }

function query(selector: string) {
  const root: Element = must(harness).wrapper.element
  return root.querySelector<HTMLElement>(selector)
}

function createInfoRenderer(onInfo: () => void) {
  return vi.fn((entry: TableFilterOptionEntry) =>
    h(
      'button',
      {
        'data-info': entry.value,
        onClick: (event: MouseEvent) => {
          event.stopPropagation()
          onInfo()
        },
        type: 'button',
      },
      'i',
    ),
  )
}

async function mountMultiple(renderTrailing?: (entry: TableFilterOptionEntry) => VNodeChild) {
  const onSelect = vi.fn()
  harness = await mountDataList({
    render: () =>
      h(FilterOptionMultipleList, {
        countLoading: false,
        onSelect,
        renderTrailing,
        sections: [{ entries: [ENTRY], key: 'all' }],
        showCounts: true,
      }),
    schema: createAccountsSchema(),
  })
  return {
    onSelect,
    row: must(query('.nut-dl-option')),
  }
}

describe('editor.row.renderTrailing', () => {
  it('renders between the label button and the count, outside the button', async () => {
    const renderTrailing = createInfoRenderer(() => {})
    const { row } = await mountMultiple(renderTrailing)
    const info = must(row.querySelector('[data-info]'))

    expect(renderTrailing).toHaveBeenCalledWith({ count: 3, label: 'RS6905', value: 'rs' })
    expect(info.parentElement).toBe(row)
    expect(info.previousElementSibling?.tagName).toBe('BUTTON')
    expect(info.nextElementSibling?.textContent?.trim()).toBe('3')
  })

  it('does not select the option when its button stops propagation', async () => {
    const onInfo = vi.fn()
    const { onSelect, row } = await mountMultiple(createInfoRenderer(onInfo))

    must(row.querySelector<HTMLElement>('[data-info]')).click()
    expect(onInfo).toHaveBeenCalledTimes(1)
    expect(onSelect).not.toHaveBeenCalled()

    row.click()
    expect(onSelect).toHaveBeenCalledTimes(1)
  })

  it('leaves the row unchanged when omitted', async () => {
    const { row } = await mountMultiple()

    expect(
      [...row.children].map((child) => [child.tagName, child.textContent?.trim()]),
    ).toStrictEqual([
      ['INPUT', ''],
      ['BUTTON', 'RS6905'],
      ['SPAN', '3'],
    ])
  })

  it('sits outside the radio label in the single choice list, before the count', async () => {
    const onInfo = vi.fn()
    const onUpdate = vi.fn()
    harness = await mountDataList({
      render: () =>
        h(FilterOptionSingleList, {
          countLoading: false,
          items: [{ count: 3, entry: ENTRY, label: 'RS6905', value: 'rs' }],
          'onUpdate:modelValue': onUpdate,
          renderTrailing: createInfoRenderer(onInfo),
        }),
      schema: createAccountsSchema(),
    })
    const info = must(query('[data-info]'))
    const label = must(harness.wrapper.find('[data-ui-radio="rs"]').element)

    expect(label.contains(info)).toBe(false)
    expect(label.textContent?.trim()).toBe('RS6905')
    expect(info.parentElement?.nextElementSibling?.textContent?.trim()).toBe('3')

    info.click()
    expect(onInfo).toHaveBeenCalledTimes(1)
    expect(onUpdate).not.toHaveBeenCalled()
  })
})
