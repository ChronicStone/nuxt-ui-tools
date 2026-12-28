import { afterEach, describe, expect, it, vi } from 'vitest'
import { page, userEvent } from 'vitest/browser'
import { h } from 'vue'

import DataListBoard from '#ui-tools/table/components/data-list/data-list-board.vue'
import DataListContent from '#ui-tools/table/components/data-list/data-list-content.vue'
import type { TableBoardMoveParams } from '#ui-tools/table/types'

import { createDealBackend, createDeals, createDealsSchema } from '../../dom/fixtures/deals'
import type { DealRow, DealsSchemaOptions } from '../../dom/fixtures/deals'
import { mountLoaded } from '../../dom/harness'
import type { Harness, MountOptions } from '../../dom/harness'
import { must } from '../../helpers/must'

// oxlint-disable-next-line import/no-unassigned-import -- idle bars are hidden by this stylesheet
import '#ui-tools/shared/styles/scrollbars.css'

type Move = TableBoardMoveParams<DealRow, string>

let harness: Harness | undefined
afterEach(async () => {
  harness?.unmount()
  localStorage.clear()
  /* After a drop the library shields the page until the mouse moves again. */
  await userEvent.unhover(document.body)
})

async function mountBoard(
  options: Partial<DealsSchemaOptions> &
    Pick<MountOptions, 'breakpoint' | 'query'> & {
      deals?: Record<string, number>
      width?: number
    } = {},
) {
  const { breakpoint, deals, query, width = 1280, ...schema } = options
  await page.viewport(width, 800)
  const backend = createDealBackend({
    delay: 5,
    rows: createDeals(deals ?? { lead: 4, none: 1, quote: 3, won: 2 }),
  })
  harness = await mountLoaded({
    breakpoint: breakpoint ?? 'xl',
    query,
    render: () => h('div', { style: { height: '640px' } }, [h(DataListBoard, { fill: true })]),
    schema: createDealsSchema({ backend, manualOrder: true, onMove: backend.save, ...schema }),
  })
  const mounted = harness
  await mounted.until(() =>
    mounted.internals.queryContent.board.openColumns.value.every(
      (entry) => deals !== undefined || entry.rows.length > 0,
    ),
  )
  if (!mounted.internals.queryContent.board.isMovable.value) return { backend, harness: mounted }
  /* The drag library is loaded once the board is on screen. */
  await vi.waitFor(() => expect(document.querySelector('article')?.draggable).toBe(true), 5000)
  return { backend, harness: mounted }
}

function column(key: string) {
  return must(document.querySelector<HTMLElement>(`[data-column="${key}"]`))
}
function ids(key: string) {
  return [...column(key).querySelectorAll<HTMLElement>('.nut-dl-board__item')]
    .sort((a, b) => Number(a.dataset.index) - Number(b.dataset.index))
    .map((item) => item.dataset.rowId)
}
function card(id: string) {
  return must(document.querySelector<HTMLElement>(`[data-row-id="${id}"] .nut-dl-board__card`))
}
function count(key: string) {
  return column(key).querySelector('.nut-dl-board__count')?.textContent?.trim()
}

/** Drags with the real mouse, onto the upper or lower part of another card. */
function dragOnto(id: string, over: string, edge: 'top' | 'bottom') {
  const box = card(over).getBoundingClientRect()
  return userEvent.dragAndDrop(card(id), card(over), {
    sourcePosition: { x: 100, y: 12 },
    targetPosition: { x: 100, y: edge === 'top' ? 4 : box.height - 4 },
  })
}

describe('board with a mouse', () => {
  it('reaches the columns past the edge with the bar, always in view while some are', async () => {
    await mountBoard({ width: 800 })
    const strip = must(document.querySelector<HTMLElement>('.nut-dl-board__columns'))
    const bar = must(document.querySelector<HTMLElement>('.nut-dl-board > .nut-dl-sb--x'))
    const thumb = must(bar.querySelector<HTMLElement>('span'))
    const hidden = strip.scrollWidth - strip.clientWidth
    expect(hidden).toBeGreaterThan(100)
    await userEvent.unhover(document.body)
    await vi.waitFor(() => expect(getComputedStyle(bar).opacity).toBe('1'))

    await userEvent.dragAndDrop(thumb, bar, {
      targetPosition: { x: bar.clientWidth - 4, y: 4 },
    })
    await vi.waitFor(() => expect(strip.scrollLeft).toBeGreaterThan(hidden - 4))

    await userEvent.click(bar, { position: { x: 6, y: 4 } })
    await vi.waitFor(() => expect(strip.scrollLeft).toBeLessThan(4))
  })

  it('shows no bar while every column fits', async () => {
    await mountBoard({ width: 1600 })
    expect(document.querySelector('.nut-dl-board > .nut-dl-sb--x')).toBeNull()
  })

  it('lays the cards one under the other in the last column to load too', async () => {
    await page.viewport(1280, 800)
    const backend = createDealBackend({ rows: createDeals({ lead: 3, quote: 3, won: 2 }) })
    /* No other column comes after it: nothing renders its cards a second time. */
    const load = backend.page
    backend.page = async (request) => {
      const answer = await load(request)
      const last = answer.rows.some((row) => row.stage === 'quote')
      await new Promise((resolve) => setTimeout(resolve, last ? 300 : 0))
      return answer
    }
    harness = await mountLoaded({
      breakpoint: 'xl',
      render: () => h('div', { style: { height: '640px' } }, [h(DataListBoard, { fill: true })]),
      schema: createDealsSchema({ backend }),
    })
    await vi.waitFor(() => expect(ids('quote')).toHaveLength(3), 5000)

    for (const key of ['lead', 'quote']) {
      await vi.waitFor(() => {
        const boxes = ids(key).map((id) => card(must(id)).getBoundingClientRect())
        const gaps = boxes.slice(1).map((box, index) => box.top - must(boxes[index]).bottom)
        expect(gaps.map(Math.round)).toStrictEqual([8, 8])
      })
    }
  })

  it('moves a card where it is dropped, before the server has answered', async () => {
    let answer: () => void = () => undefined
    const onMove = vi.fn<(move: Move) => Promise<void>>(
      (move) =>
        new Promise((resolve) => {
          answer = () => {
            backend.save(move)
            resolve()
          }
        }),
    )
    const { backend } = await mountBoard({ onMove })
    await dragOnto('lead-2', 'quote-1', 'bottom')

    await vi.waitFor(() =>
      expect(ids('quote')).toStrictEqual(['quote-1', 'lead-2', 'quote-2', 'quote-3']),
    )
    expect([ids('lead'), count('lead'), count('quote')]).toStrictEqual([
      ['lead-1', 'lead-3', 'lead-4'],
      '3',
      '4 / 3',
    ])
    const [move] = must(onMove.mock.calls[0])
    expect([move.to, move.after?.id, move.rows.map((row) => row.id)]).toStrictEqual([
      'quote',
      'quote-1',
      ['lead-2'],
    ])

    const asked = backend.requests.length
    answer()
    await vi.waitFor(() => expect(backend.requests.length).toBeGreaterThan(asked))
    await must(harness).flush(6)
    expect(ids('quote')).toStrictEqual(['quote-1', 'lead-2', 'quote-2', 'quote-3'])
  })

  it('drags a card that opens on click, and opens it on a click only', async () => {
    const onSelect = vi.fn<(params: { row: DealRow }) => void>()
    await mountBoard({ onSelect })
    /* Low on the card, where nothing but the button that opens it is under the pointer. */
    const low = { x: 20, y: card('lead-1').clientHeight - 6 }
    await userEvent.click(card('lead-1'), { position: low })
    expect(onSelect.mock.calls.map(([params]) => params.row.id)).toStrictEqual(['lead-1'])

    await userEvent.dragAndDrop(card('lead-2'), card('quote-1'), {
      sourcePosition: low,
      targetPosition: { x: 100, y: 4 },
    })
    await vi.waitFor(() =>
      expect(ids('quote')).toStrictEqual(['lead-2', 'quote-1', 'quote-2', 'quote-3']),
    )
    expect(onSelect).toHaveBeenCalledOnce()
  })

  it('reorders inside a column', async () => {
    await mountBoard()
    await dragOnto('lead-1', 'lead-3', 'bottom')
    await vi.waitFor(() =>
      expect(ids('lead')).toStrictEqual(['lead-2', 'lead-3', 'lead-1', 'lead-4']),
    )
  })

  it('turns an empty column into a place to drop while a card is over it', async () => {
    const { backend } = await mountBoard({ deals: { lead: 2, quote: 1 } })
    const words = () => column('won').querySelector('.nut-dl-board__empty')?.textContent?.trim()
    await vi.waitFor(() => expect(words()).toContain('Aucune affaire gagnée'))

    const from = card('lead-1')
    const to = column('won')
    const transfer = new DataTransfer()
    const at = (element: HTMLElement) => {
      const box = element.getBoundingClientRect()
      return { clientX: box.x + 60, clientY: box.y + 60 }
    }
    const send = (type: string, element: HTMLElement, place = at(element)) =>
      element.dispatchEvent(
        new DragEvent(type, {
          bubbles: true,
          cancelable: true,
          dataTransfer: transfer,
          ...place,
        }),
      )
    send('dragstart', from, { clientX: at(from).clientX, clientY: at(from).clientY - 40 })
    await new Promise((resolve) => requestAnimationFrame(resolve))
    send('dragenter', to)
    send('dragover', to)
    await vi.waitFor(() => expect(words()).toMatch(/^(Drop here|Déposer ici)/))
    send('drop', to)
    await vi.waitFor(() => expect(ids('won')).toStrictEqual(['lead-1']))
    expect(backend.requests.length).toBeGreaterThan(0)
  })

  it('scrolls sideways from over a card, as Shift and the wheel ask', async () => {
    await mountBoard({ width: 800 })
    const strip = must(document.querySelector<HTMLElement>('.nut-dl-board__columns'))
    await userEvent.wheel(card('lead-1'), { delta: { x: 300 } })
    await vi.waitFor(() => expect(strip.scrollLeft).toBeGreaterThan(100))
  })

  it('leaves a card alone over a column that refuses it', async () => {
    const onMove = vi.fn<(move: Move) => void>()
    await mountBoard({ canMove: ({ to }) => to !== 'won' || 'Montant requis', onMove })
    await dragOnto('lead-1', 'won-1', 'top')
    await must(harness).flush(6)
    expect([ids('lead')[0], onMove.mock.calls.length]).toStrictEqual(['lead-1', 0])
  })

  it('puts the card back when the save fails, and retries from the card', async () => {
    let failing = true
    const { backend } = await mountBoard({
      onMove: async (move) => {
        if (failing) throw new Error('refused')
        backend.save(move)
      },
    })
    await dragOnto('lead-2', 'quote-1', 'top')
    await vi.waitFor(() => expect(card('lead-2').dataset.failed).toBe('true'))
    expect([ids('lead'), count('quote')]).toStrictEqual([
      ['lead-1', 'lead-2', 'lead-3', 'lead-4'],
      '3 / 3',
    ])

    failing = false
    await userEvent.click(must(card('lead-2').querySelector('.nut-dl-board__failure button')))
    await vi.waitFor(() => expect(ids('quote')[0]).toBe('lead-2'))
    expect(card('lead-2').dataset.failed).toBeUndefined()
  })

  it('drops on a folded column', async () => {
    const { harness: board } = await mountBoard({ collapsed: ['won'], facets: 'query' })
    await userEvent.dragAndDrop(card('lead-1'), column('won'), {
      sourcePosition: { x: 100, y: 12 },
    })
    await vi.waitFor(() => expect(ids('lead')).not.toContain('lead-1'))
    await vi.waitFor(() =>
      expect(board.internals.queryContent.board.columns.value[2]?.count).toBe(3),
    )
  })
})

describe('board with a keyboard', () => {
  it('picks a card up, moves it a column over and keeps the focus on it', async () => {
    await mountBoard()
    card('lead-2').focus()
    await userEvent.keyboard(' ')
    expect(card('lead-2').dataset.held).toBe('keyboard')
    await userEvent.keyboard('{ArrowRight}{ArrowDown}{Enter}')
    await vi.waitFor(() =>
      expect(ids('quote')).toStrictEqual(['quote-1', 'lead-2', 'quote-2', 'quote-3']),
    )
    await vi.waitFor(() => expect(document.activeElement).toBe(card('lead-2')))
  })

  it('puts the card back on Escape', async () => {
    const onMove = vi.fn<(move: Move) => void>()
    await mountBoard({ onMove })
    card('lead-2').focus()
    await userEvent.keyboard(' {ArrowRight}{Escape}')
    expect([ids('lead')[1], card('lead-2').dataset.held, onMove.mock.calls.length]).toStrictEqual([
      'lead-2',
      undefined,
      0,
    ])
  })
})

function currentTab() {
  return document.querySelector<HTMLElement>('.nut-dl-board__tab[aria-current]')?.dataset.tab
}

describe('board layout', () => {
  it('keeps its columns under the page’s own empty and loading states', async () => {
    await page.viewport(1280, 800)
    const backend = createDealBackend({ delay: 5, rows: createDeals({ won: 2 }) })
    harness = await mountLoaded({
      render: () =>
        h('div', { style: { height: '640px' } }, [
          h(
            DataListContent,
            { fit: 'fill' },
            { empty: () => h('p', 'La page est vide'), loading: () => h('p', 'Un instant') },
          ),
        ]),
      schema: createDealsSchema({ backend, collapsed: ['won'], facets: 'query' }),
    })
    const board = harness.internals.queryContent.board
    await harness.until(() => board.columns.value[2]?.count === 2)
    await harness.flush(6)
    /* Every open column is empty, and the folded one is not. */
    expect(document.body.textContent).not.toContain('La page est vide')
    expect(count('won')).toBe('2')

    const seen = new Set<boolean>()
    board.setCollapsed('won', false)
    for (let round = 0; round < 10; round += 1) {
      seen.add(document.body.textContent.includes('Un instant'))
      await harness.flush(1)
    }
    expect([...seen]).toStrictEqual([false])
  })

  it('loads a column as it scrolls and keeps only the cards near the screen', async () => {
    await page.viewport(1280, 800)
    const backend = createDealBackend({ delay: 5, rows: createDeals({ lead: 200 }) })
    harness = await mountLoaded({
      render: () => h('div', { style: { height: '640px' } }, [h(DataListBoard, { fill: true })]),
      schema: createDealsSchema({ backend, manualOrder: true }),
    })
    await harness.until(() => ids('lead').length > 0)
    const body = must(column('lead').querySelector<HTMLElement>('.nut-dl-board__body'))
    await vi.waitFor(
      () => {
        body.scrollTop = body.scrollHeight
        expect(ids('lead')).toContain('lead-200')
      },
      { interval: 40, timeout: 8000 },
    )
    expect(ids('lead').length).toBeLessThan(40)
  })

  it('shows one column at a time on a phone, named by tabs', async () => {
    await mountBoard({ breakpoint: 'sm', width: 390 })
    const strip = must(document.querySelector<HTMLElement>('.nut-dl-board__columns'))
    expect(
      [...document.querySelectorAll<HTMLElement>('.nut-dl-board__tab')].map(
        (tab) => tab.dataset.tab,
      ),
    ).toStrictEqual(['lead', 'quote', 'won', '~none'])
    expect(column('lead').getBoundingClientRect().width).toBeGreaterThan(340)
    await userEvent.click(must(document.querySelector('[data-tab="quote"]')))
    await vi.waitFor(() =>
      expect(
        document.querySelector<HTMLElement>('.nut-dl-board__tab[aria-current]')?.dataset.tab,
      ).toBe('quote'),
    )
    expect(strip.scrollWidth).toBeGreaterThan(strip.clientWidth)
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390)
  })

  it('starts a phone on the columns the filter keeps, and looks at the others without changing it', async () => {
    const { harness: mounted } = await mountBoard({
      breakpoint: 'sm',
      deals: { lead: 3, none: 2, quote: 2, won: 4 },
      query: { 'f.ui.stage': 'quote' },
      width: 390,
    })
    const strip = must(document.querySelector<HTMLElement>('.nut-dl-board__columns'))
    await vi.waitFor(() => expect(strip.scrollLeft).toBeGreaterThan(300))
    expect(currentTab()).toBe('quote')

    /* Two columns away: the strip slides over « won » on its way. */
    await userEvent.click(must(document.querySelector('[data-tab="~none"]')))
    await vi.waitFor(() => expect(ids('~none')).toHaveLength(2))
    await vi.waitFor(() => expect(currentTab()).toBe('~none'))
    expect(mounted.query()['f.ui.stage']).toBe('quote')
    /* « Select all » takes what the filter keeps and the column on screen, not « won ». */
    const { data } = mounted.internals.queryContent
    await vi.waitFor(() => expect(data.value).toMatchObject({ rowCount: 4 }))
    expect(data.value.rows).toHaveLength(4)
  })

  it('keeps a way to the columns a hidden filter leaves out, while their count is unknown', async () => {
    const { harness: mounted } = await mountBoard({
      deals: { won: 4 },
      onMove: undefined,
      query: { 'f.ui.stage': 'lead' },
    })
    await vi.waitFor(() =>
      expect(mounted.internals.queryContent.status.value.isFetching).toBe(false),
    )
    await userEvent.click(must(document.querySelector('[data-column="won"] button')))
    await vi.waitFor(() => expect(ids('won')).toHaveLength(4))
  })

  it('leaves alone a filter that keeps none of the columns of a phone', async () => {
    const { harness: mounted } = await mountBoard({
      breakpoint: 'sm',
      query: { 'f.ui.stage': 'lost' },
      width: 390,
    })
    await vi.waitFor(() => expect(ids('lead').length).toBeGreaterThan(0))
    expect(mounted.query()['f.ui.stage']).toBe('lost')
  })
})
