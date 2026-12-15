import { afterEach, describe, expect, it } from 'vitest'
import { h } from 'vue'

import DataListFilterTags from '#ui-tools/table/components/data-list/data-list-filter-tags.vue'
import DataListPagination from '#ui-tools/table/components/data-list/data-list-pagination.vue'
import DataListResultCount from '#ui-tools/table/components/data-list/data-list-result-count.vue'
import DataListSelectionActions from '#ui-tools/table/components/data-list/data-list-selection-actions.vue'
import TableRenderer from '#ui-tools/table/components/table/table-renderer.vue'
import type { TableActionContext, TableRemoteSourceRequest } from '#ui-tools/table/types'

import { must } from '../../helpers/must'
import { createCappedSchema } from '../fixtures/capped'
import type { CappedSchemaOptions } from '../fixtures/capped'
import { mountLoaded, texts } from '../harness'
import type { Harness } from '../harness'

let harness: Harness | undefined
afterEach(() => harness?.unmount())

/** French separates thousands with a narrow no-break space. */
const plain = (value: string) => value.replaceAll(/\s+/gu, ' ').trim()

function mountFooter(
  schema: CappedSchemaOptions = {},
  options: { page?: number; compact?: boolean } = {},
) {
  return mountLoaded({
    breakpoint: options.compact ? 'sm' : undefined,
    query: options.page ? { 'p.page': String(options.page) } : {},
    render: () => h(DataListPagination),
    schema: createCappedSchema(schema),
  })
}

function footer(current: Harness) {
  const pager = current.wrapper.find('[data-ui="UPagination"]')
  return {
    last: pager.find('[data-ui-page-last]').classes().includes('hidden'),
    nextDisabled: pager.find('[data-ui-page-next]').attributes('data-disabled') === 'true',
    pages: pager.attributes('data-pages'),
    range: plain(current.wrapper.find('.nut-dl-footer__range').text()),
  }
}

async function settle(current: Harness) {
  await current.until(() => !current.internals.queryContent.status.value.isDataFetching)
  await current.flush()
}

describe('capped counts in the footer', () => {
  it('shows the cap as a floor and hides the unknown last page', async () => {
    const requests: TableRemoteSourceRequest[] = []
    harness = await mountFooter({ onQuery: (request) => requests.push(request) })

    // The table asked for `exact`; the server lowered it to `capped`.
    expect(requests[0]?.pagination).toMatchObject({ count: 'exact', mode: 'offset' })
    expect(harness.wrapper.find('[data-ui-page="400"]').text()).toBe('400+')
    expect(footer(harness)).toStrictEqual({
      last: true,
      nextDisabled: false,
      pages: '400',
      range: '1 – 25 sur 10 000+',
    })
  })

  it('pages past the cap while the server reports a next page', async () => {
    harness = await mountFooter({}, { page: 400 })
    expect(footer(harness)).toStrictEqual({
      last: true,
      nextDisabled: false,
      pages: '401',
      range: '9 976 – 10 000 sur 10 000+',
    })

    await harness.wrapper.find('[data-ui-page-next]').trigger('click')
    await settle(harness)

    // Page 401 ends the range on its own rows, never `10 001 – 10 000`.
    expect(harness.internals.pagination.currentPage.value).toBe(401)
    expect(harness.wrapper.find('[data-ui-page="401"]').text()).toBe('401')
    expect(footer(harness)).toStrictEqual({
      last: true,
      nextDisabled: true,
      pages: '401',
      range: '10 001 – 10 010 sur 10 000+',
    })
  })

  it('closes the pages on the last one the server reports', async () => {
    harness = await mountFooter({}, { page: 401 })
    expect(harness.internals.pagination.canNextPage.value).toBe(false)
    expect(footer(harness)).toMatchObject({
      nextDisabled: true,
      range: '10 001 – 10 010 sur 10 000+',
    })

    harness.internals.pagination.previous()
    await settle(harness)
    expect(harness.internals.pagination.currentPage.value).toBe(400)
    expect(harness.internals.pagination.canNextPage.value).toBe(true)
  })

  it('reads a capped count under the cap as exact', async () => {
    harness = await mountFooter({ requested: 'capped', total: 812 })
    expect(footer(harness)).toStrictEqual({
      last: false,
      nextDisabled: false,
      pages: '33',
      range: '1 – 25 sur 812',
    })
  })

  it('sends the requested count mode', async () => {
    const requests: TableRemoteSourceRequest[] = []
    harness = await mountFooter({
      onQuery: (request) => requests.push(request),
      requested: 'capped',
    })
    expect(requests[0]?.pagination).toMatchObject({ count: 'capped' })
  })

  it('marks an estimated total and keeps the last page hidden', async () => {
    // The pager stub draws every page: keep the estimate small.
    harness = await mountFooter({ answer: 'estimated', estimate: 2500, requested: 'estimated' })
    expect(footer(harness)).toStrictEqual({
      last: true,
      nextDisabled: false,
      pages: '100',
      range: '1 – 25 sur env. 2 500',
    })
  })

  it('pages with hasNextPage alone when nothing is counted', async () => {
    harness = await mountFooter({ answer: 'none', requested: 'none', total: 60 })
    expect(footer(harness)).toStrictEqual({
      last: true,
      nextDisabled: false,
      pages: '2',
      range: '1 – 25',
    })

    // Without a count, pages open one at a time.
    harness.internals.pagination.setPage(3)
    await settle(harness)
    expect(harness.internals.pagination.currentPage.value).toBe(2)
    harness.internals.pagination.next()
    await settle(harness)
    expect(footer(harness)).toStrictEqual({
      last: true,
      nextDisabled: true,
      pages: '3',
      range: '51 – 60',
    })
  })

  it('keeps paging by the count when an exact backend never reports a next page', async () => {
    harness = await mountFooter({ answer: 'exact', noNextPage: true, total: 60 })
    expect(footer(harness)).toStrictEqual({
      last: false,
      nextDisabled: false,
      pages: '3',
      range: '1 – 25 sur 60',
    })
  })

  it('shows the page count as a floor in the compact pager', async () => {
    harness = await mountFooter({}, { compact: true })
    const label = () => plain(harness!.wrapper.find('.nut-dl-pager__of').text())
    expect(label()).toBe('1 / 400+')

    harness.unmount()
    harness = await mountFooter({}, { compact: true, page: 400 })
    expect(label()).toBe('400 / 401+')
    const next = must(harness.wrapper.findAll('.nut-dl-pager--compact button').at(-1))
    expect(next.attributes('disabled')).toBeUndefined()

    harness.unmount()
    harness = await mountFooter({}, { compact: true, page: 401 })
    expect(label()).toBe('401 / 401')
    expect(
      must(harness.wrapper.findAll('.nut-dl-pager--compact button').at(-1)).attributes('disabled'),
    ).toBeDefined()
  })
})

describe('capped counts in the API', () => {
  it('reads the page info before a root row count', async () => {
    harness = await mountFooter({ rootRowCount: true })
    expect(harness.internals.pagination.countFlags.value).toMatchObject({ isCapped: true })
    expect(footer(harness).range).toBe('1 – 25 sur 10 000+')
  })

  it('never reads an estimated zero as empty while rows are loaded', async () => {
    harness = await mountFooter({ answer: 'estimated', estimate: 0 })
    expect(harness.internals.queryContent.data.value.rows.length).toBe(25)
    expect(harness.table.state.isEmpty.value).toBe(false)
  })

  it('keeps the next page tied to the page that answered, after a failed request', async () => {
    harness = await mountFooter({ failPages: [401] }, { page: 400 })
    const api = harness.table.pagination
    if (api.mode !== 'offset') throw new Error('expected offset pagination')
    api.next()
    const current = harness
    await current.until(() => current.internals.queryContent.query.isError.value)
    await settle(harness)
    // Page 400's `hasNextPage` said 401 exists, nothing about 402.
    expect(api.state.value).toMatchObject({ pageCount: 401, pageIndex: 401 })
    expect(harness.internals.pagination.canNextPage.value).toBe(false)
  })

  it('marks a capped total on the summary row', async () => {
    harness = await mountLoaded({
      render: () => h(TableRenderer, { height: '400px' }),
      schema: createCappedSchema({ summaries: true }),
    })
    const current = harness
    await current.until(() => current.wrapper.find('tfoot .nut-dl-tf__count').exists())
    expect(plain(harness.wrapper.find('tfoot .nut-dl-tf__count').text())).toBe('10 000+')
  })

  it('reads an uncounted empty result as empty', async () => {
    harness = await mountFooter({ answer: 'none', total: 0 })
    expect(harness.table.state.isEmpty.value).toBe(true)
  })

  it('shows no range on an empty page past a capped end', async () => {
    harness = await mountFooter({}, { page: 402 })
    expect(harness.internals.pagination.currentPage.value).toBe(402)
    expect(plain(harness.wrapper.find('.nut-dl-footer__range').text())).toBe('0 résultat')
  })

  it('exposes the count flags and the server next page on the public pagination', async () => {
    harness = await mountFooter({}, { page: 400 })
    const api = harness.table.pagination
    if (api.mode !== 'offset') throw new Error('expected offset pagination')
    expect(api.state.value).toMatchObject({
      countMode: 'capped',
      hasNextPage: true,
      isCapped: true,
      isEstimated: false,
      isExact: false,
      pageCount: 401,
      pageIndex: 400,
      totalCount: 10000,
    })

    api.next()
    await settle(harness)
    expect(api.state.value).toMatchObject({ hasNextPage: false, pageCount: 401, pageIndex: 401 })
  })

  it('hands bulk actions the count flags with the matching count', async () => {
    const contexts: TableActionContext[] = []
    harness = await mountLoaded({
      render: () => h(DataListSelectionActions),
      schema: createCappedSchema({ onAction: (context) => contexts.push(context) }),
    })
    harness.internals.selection.selectRows({ rowIds: ['row-1'] })
    await harness.flush()
    await must(harness.wrapper.find('.nut-dl-selbar__action')).trigger('click')
    await harness.flush()
    expect(contexts[0]).toMatchObject({
      matchingCount: 10000,
      matchingCountFlags: { countMode: 'capped', isCapped: true, isExact: false },
    })
  })
})

describe('capped counts in the result count and the selection', () => {
  it('renders the floor and hands the flags to the slot', async () => {
    harness = await mountLoaded({
      render: () => h(DataListResultCount),
      schema: createCappedSchema(),
    })
    expect(plain(harness.wrapper.text())).toBe('10 000+')
    harness.unmount()

    let slotProps: Record<string, unknown> = {}
    harness = await mountLoaded({
      render: () =>
        h(DataListResultCount, null, {
          default: (props: Record<string, unknown>) => {
            slotProps = props
            return h('b', { class: 'probe' }, String(props.formattedCount))
          },
        }),
      schema: createCappedSchema({ answer: 'estimated', requested: 'estimated' }),
    })
    expect(plain(harness.wrapper.find('.probe').text())).toBe('env. 8 500 000')
    expect(slotProps).toMatchObject({
      countMode: 'estimated',
      isCapped: false,
      isEstimated: true,
      isExact: false,
      known: true,
      loadedCount: 25,
      totalCount: 8_500_000,
    })
  })

  it('keeps an exact count unmarked', async () => {
    harness = await mountLoaded({
      render: () => h(DataListResultCount),
      schema: createCappedSchema({ answer: 'exact', total: 1234 }),
    })
    expect(plain(harness.wrapper.text())).toBe('1 234')
  })

  it('never claims fewer matching rows than there are in the selection bar', async () => {
    harness = await mountLoaded({
      render: () => h(DataListSelectionActions),
      schema: createCappedSchema(),
    })
    harness.internals.selection.selectRows({ rowIds: ['row-1', 'row-2'] })
    await harness.flush()
    expect(texts(harness.wrapper, '.nut-dl-selbar__scope-btn').map(plain)).toStrictEqual([
      'Sélection2',
      'Tous les résultats10 000+',
    ])
  })

  it('marks the floor in the mobile selection sheet', async () => {
    harness = await mountLoaded({
      breakpoint: 'sm',
      render: () => h(DataListSelectionActions),
      schema: createCappedSchema(),
    })
    harness.internals.selection.selectRows({ rowIds: ['row-1'] })
    await harness.flush()
    await harness.wrapper.find('[data-ui="UDrawer"] [data-ui-trigger]').trigger('click')
    await harness.flush()
    expect(texts(harness.wrapper, '.nut-dl-selsheet__scope-btn').map(plain)).toStrictEqual([
      'Sélection1',
      'Tous les résultats10 000+',
    ])
    await must(harness.wrapper.findAll('.nut-dl-selsheet__scope-btn')[1]).trigger('click')
    await harness.flush()
    expect(plain(harness.wrapper.find('.nut-dl-selbar__count').text())).toBe(
      'Tous les 10 000+ résultats',
    )
  })
})

describe('facets skipped above the cap', () => {
  async function openCountry(current: Harness) {
    const tag = must(
      current.wrapper.findAll('.nut-dl-tag').find((node) => node.text().startsWith('Pays')),
    )
    const trigger =
      tag.element.tagName === 'BUTTON' ? tag.element : tag.element.querySelector('button')
    must(trigger).dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await current.flush()
    const anyOf = current.wrapper
      .findAll('[data-filter-stage-content] button')
      .find((button) => button.text().startsWith('parmi'))
    if (anyOf) await anyOf.trigger('click')
    await current.until(() => current.wrapper.find('.nut-dl-editor__head, input').exists())
    await current.flush()
  }

  /** The editor's search field. */
  const SEARCH = '[data-filter-stage-content] [data-ui="UInput"]'

  /** The option list's text: each label, then its count when shown. */
  const optionList = (current: Harness) =>
    plain(
      current.wrapper.find('.nut-dl-option').element.parentElement?.textContent ?? '',
    ).replaceAll(' ', '')

  function mountTags(schema: CappedSchemaOptions) {
    return mountLoaded({
      render: () => h(DataListFilterTags),
      schema: createCappedSchema(schema),
    })
  }

  it('says why a facet-only filter lists nothing', async () => {
    harness = await mountTags({ facet: 'skipped' })
    await openCountry(harness)
    expect(plain(harness.wrapper.find('.nut-dl-editor__skipped').text())).toBe(
      'Trop de résultats pour lister les valeurs.Filtrez d’abord sur un autre critère.',
    )
    expect(harness.wrapper.text()).not.toContain('Aucune option correspondante.')
    // Nothing to search: the field would only lead to the same dead end.
    expect(harness.wrapper.find(SEARCH).exists()).toBe(false)
    expect(harness.wrapper.find('.nut-dl-editor__empty').exists()).toBe(false)
  })

  it('lists its own options without counts, and says why', async () => {
    harness = await mountTags({ countryOptions: true, facet: 'skipped' })
    await openCountry(harness)
    expect(texts(harness.wrapper, '.nut-dl-option')).toStrictEqual(['France', 'Allemagne'])
    // No count at all, rather than every option reading 0.
    expect(optionList(harness)).toBe('FranceAllemagne')
    expect(harness.wrapper.find(SEARCH).exists()).toBe(true)
    expect(plain(harness.wrapper.find('.nut-dl-editor__note').text())).toBe(
      'Trop de résultats pour afficher les nombres.',
    )
  })

  it('keeps the search field once the user has typed', async () => {
    harness = await mountTags({ countryOptions: true, facet: 'skipped' })
    await openCountry(harness)
    await harness.wrapper.find(SEARCH).setValue('zzz')
    await harness.flush()
    expect(harness.wrapper.find(SEARCH).exists()).toBe(true)
    expect(harness.wrapper.find('.nut-dl-editor__skipped').exists()).toBe(false)
    expect(harness.wrapper.find('.nut-dl-editor__empty').exists()).toBe(true)
  })

  it('shows counts when the facet ran', async () => {
    harness = await mountTags({ countryOptions: true, facet: 'ok' })
    await openCountry(harness)
    expect(optionList(harness)).toBe('France5005Allemagne5005')
    expect(harness.wrapper.find('.nut-dl-editor__note').exists()).toBe(false)
    expect(harness.wrapper.find('.nut-dl-editor__skipped').exists()).toBe(false)
  })
})
