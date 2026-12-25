import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { h } from 'vue'

import DataListSelectionActions from '#ui-tools/table/components/data-list/data-list-selection-actions.vue'

import { must } from '../../helpers/must'
import { bulkActionCalls, bulkActionSelections, createAccountsSchema } from '../fixtures/accounts'
import { mountLoaded, texts } from '../harness'
import type { Harness } from '../harness'

let harness: Harness | undefined
afterEach(() => harness?.unmount())
beforeEach(() => {
  bulkActionCalls.splice(0)
  bulkActionSelections.splice(0)
})

function mountBar(
  options: Partial<Parameters<typeof mountLoaded>[0]> & { barProps?: Record<string, unknown> } = {},
) {
  return mountLoaded({
    schema: createAccountsSchema(),
    ...options,
    render: () => h(DataListSelectionActions, options.barProps),
  })
}

describe('selection actions part', () => {
  it('appears with the selection and offers the scope switch', async () => {
    harness = await mountBar()
    const w = harness.wrapper
    expect(w.find('.nut-dl-selbar').exists()).toBeFalsy()
    harness.internals.selection.selectRows({ rowIds: ['acc-1', 'acc-2'] })
    await harness.flush()
    const bar = w.find('.nut-dl-selbar')
    expect(bar.exists()).toBeTruthy()
    expect(bar.classes()).toContain('absolute')
    expect(w.find('.nut-dl-selbar__bar').attributes('aria-label')).toBe('Sélection')
    const scope = w.findAll('.nut-dl-selbar__scope-btn')
    expect(scope.map((b) => b.text().replaceAll(/\s+/gu, ''))).toStrictEqual([
      'Sélection2',
      'Touslesrésultats60',
    ])
    expect(must(scope[0]).classes()).toContain('bg-white/16')
    await must(scope[1]).trigger('click')
    await harness.flush()
    expect(harness.internals.selection.bulkScope.value).toBe('all')
    expect(must(w.findAll('.nut-dl-selbar__scope-btn')[1]).classes()).toContain('bg-white/16')
  })

  it('renders three inline actions, an overflow menu and a dismiss control', async () => {
    harness = await mountBar()
    harness.internals.selection.selectRows({ rowIds: ['acc-1'] })
    await harness.flush()
    const w = harness.wrapper
    const actions = w.findAll('.nut-dl-selbar__action')
    expect([
      actions.map((a) => a.attributes('data-label')),
      must(actions[0]).attributes('data-icon'),
      must(actions[0]).attributes('data-variant'),
      texts(w, '.nut-dl-selbar__actions [data-ui-item]'),
      w.find('.nut-dl-selbar__more').attributes('aria-label'),
    ]).toStrictEqual([
      ['Exporter', 'Synchroniser', 'Archiver'],
      'i-lucide-download',
      'ghost',
      ['Passer inactif', 'Supprimer'],
      'Plus d’actions',
    ])

    await must(actions[0]).trigger('click')
    await harness.flush()
    expect(bulkActionCalls).toContain('export')
    await w.find('.nut-dl-selbar__actions [data-ui-item]:nth-child(2)').trigger('click')
    await harness.flush()
    expect(bulkActionCalls).toContain('delete')

    const dismiss = w.find('.nut-dl-selbar__dismiss')
    expect(dismiss.attributes('aria-label')).toBe('Effacer la sélection')
    await dismiss.trigger('click')
    await harness.flush()
    expect(harness.internals.selection.selectedCount.value).toBe(0)
    await harness.until(() => !must(harness).wrapper.find('.nut-dl-selbar').exists())
  })

  it('clears bulk selection at the configured lifecycle boundary', async () => {
    harness = await mountBar({ schema: createAccountsSchema({ selectionClear: 'trigger' }) })
    harness.internals.selection.selectRows({ rowIds: ['acc-1'] })
    await harness.flush()

    await must(harness.wrapper.findAll('.nut-dl-selbar__action')[0]).trigger('click')
    await harness.flush()

    expect(bulkActionCalls).toContain('export')
    expect(bulkActionSelections).toStrictEqual([['acc-1']])
    expect(harness.internals.selection.selectedCount.value).toBe(0)
  })

  it('keeps the selection when a bulk action reports a failure', async () => {
    const results: (() => unknown)[] = [
      () => false,
      () => ({ success: false }),
      () => Promise.reject(new Error('down')),
      () => null,
    ]
    harness = await mountBar({
      schema: createAccountsSchema({
        exportResult: () => results.shift()?.(),
        selectionClear: 'success',
      }),
    })
    const internals = harness.internals
    internals.selection.selectRows({ rowIds: ['acc-1'] })
    await harness.flush()
    const exportAction = () => must(internals.actions.bulkActions.value[0])

    await expect(exportAction().execute()).resolves.toBe(false)
    await expect(exportAction().execute()).resolves.toBe(false)
    expect(internals.selection.selectedCount.value).toBe(1)
    await expect(exportAction().execute()).rejects.toThrow('down')
    expect(internals.selection.selectedCount.value).toBe(1)
    expect(internals.actions.runningKeys.value).toStrictEqual([])
    await expect(exportAction().execute()).resolves.toBe(true)
    expect(bulkActionCalls.filter((call) => call === 'export')).toHaveLength(4)
    expect(internals.selection.selectedCount.value).toBe(0)
  })

  it('hides an action that does not apply to the selection, and shows it again', async () => {
    harness = await mountBar({
      barProps: { maxVisible: 5 },
      schema: createAccountsSchema({ hideInactiveWhenInactive: true }),
    })
    const labels = () =>
      must(harness)
        .wrapper.findAll('.nut-dl-selbar__action')
        .map((a) => a.attributes('data-label'))
    harness.internals.selection.selectRows({ rowIds: ['acc-3', 'acc-6'] })
    await harness.flush()
    expect(labels()).toStrictEqual(['Exporter', 'Synchroniser', 'Archiver', 'Supprimer'])
    await expect(
      harness.internals.actions.execute(
        must(harness.internals.actions.definitions.value.find((d) => d.key === 'inactive')),
      ),
    ).resolves.toBe(false)
    expect(bulkActionCalls).not.toContain('inactive')

    harness.internals.selection.selectRows({ rowIds: ['acc-1'] })
    await harness.flush()
    expect(labels()).toContain('Passer inactif')
  })

  it('honours maxVisible on the desktop bar', async () => {
    harness = await mountBar({ barProps: { maxVisible: 5, position: 'fixed' } })
    harness.internals.selection.selectRows({ rowIds: ['acc-1'] })
    await harness.flush()
    expect(harness.wrapper.findAll('.nut-dl-selbar__action')).toHaveLength(5)
    expect(harness.wrapper.find('.nut-dl-selbar__more').exists()).toBeFalsy()
    expect(harness.wrapper.find('.nut-dl-selbar').classes()).toContain('fixed')
  })

  it('shows a compact bar on mobile that opens every action in a sheet', async () => {
    harness = await mountBar({
      breakpoint: 'sm',
      schema: createAccountsSchema({ actionDetails: true }),
    })
    harness.internals.selection.selectRows({ rowIds: ['acc-1', 'acc-2'] })
    await harness.flush()
    const w = harness.wrapper
    expect(w.find('.nut-dl-selbar__bar--compact').exists()).toBeTruthy()
    expect(w.find('.nut-dl-selbar__action').exists()).toBeFalsy()
    expect(w.find('.nut-dl-selbar__count').text()).toBe('2 sélectionnés')
    expect(w.find('.nut-dl-selbar__count').attributes('role')).toBe('status')
    expect(w.find('.nut-dl-selbar__trigger').attributes('aria-label')).toBe(
      'Actions sur la sélection',
    )
    expect(w.find('.nut-dl-selsheet__action').exists()).toBeFalsy()

    await w.find('[data-ui="UDrawer"] [data-ui-trigger]').trigger('click')
    await harness.flush()
    const rows = () => w.findAll('.nut-dl-selsheet__action')
    expect(texts(w, '.nut-dl-selsheet__label')).toStrictEqual([
      'Exporter',
      'Synchroniser',
      'Archiver',
      'Passer inactif',
      'Supprimer',
    ])
    expect(texts(w, '.nut-dl-selsheet__detail')).toStrictEqual([
      'Met à jour EDOF et VTest',
      'Ces comptes sont déjà archivés',
    ])
    expect(must(rows()[2]).attributes('aria-disabled')).toBe('true')
    expect(must(rows()[4]).classes()).toContain('text-error')
    expect(
      w.findAll('.nut-dl-selsheet__scope-btn').map((b) => b.attributes('aria-checked')),
    ).toStrictEqual(['true', 'false'])

    await must(rows()[2]).trigger('click')
    await harness.flush()
    expect(bulkActionCalls).not.toContain('archive')

    await must(rows()[1]).trigger('click')
    await harness.flush()
    expect(bulkActionCalls).toContain('sync')
    expect(w.find('.nut-dl-selsheet__action').exists()).toBeFalsy()
  })

  it('lists destructive actions last and switches the scope from the sheet', async () => {
    harness = await mountBar({
      breakpoint: 'sm',
      schema: createAccountsSchema({
        actionDetails: true,
        actionLabels: ['Exporter', 'Synchroniser', 'Archiver', 'Passer inactif', 'Supprimer'],
      }),
    })
    harness.internals.selection.selectRows({ rowIds: ['acc-1'] })
    await harness.flush()
    const w = harness.wrapper
    expect(w.find('.nut-dl-selbar__count').text()).toBe('1 sélectionné')
    await w.find('[data-ui="UDrawer"] [data-ui-trigger]').trigger('click')
    await harness.flush()
    await must(w.findAll('.nut-dl-selsheet__scope-btn')[1]).trigger('click')
    await harness.flush()
    expect(harness.internals.selection.bulkScope.value).toBe('all')
    expect(w.find('.nut-dl-selbar__count').text()).toBe('Tous les 60 résultats')
  })

  it('falls back to a plain count when the scope is page-bound or disabled', async () => {
    harness = await mountBar({ schema: createAccountsSchema({ selection: { scope: 'page' } }) })
    harness.internals.selection.selectRows({ rowIds: ['acc-1'] })
    await harness.flush()
    expect(harness.wrapper.find('.nut-dl-selbar__scope').exists()).toBeFalsy()
    expect(harness.wrapper.find('.nut-dl-selbar__count').text().replaceAll(/\s+/gu, '')).toBe(
      'Sélection1',
    )
    harness.unmount()

    harness = await mountBar({ barProps: { scope: false } })
    harness.internals.selection.selectRows({ rowIds: ['acc-1'] })
    await harness.flush()
    expect(harness.wrapper.find('.nut-dl-selbar__scope').exists()).toBeFalsy()
  })

  it('merges control props and ui classes from config and props', async () => {
    harness = await mountBar({
      barProps: { props: { dismiss: { color: 'error' } }, ui: { dismiss: 'dis-x' } },
      ui: {
        selectionActions: {
          props: { action: { variant: 'soft' } },
          size: 'md',
          ui: { action: 'act-x', bar: 'bar-x' },
        },
      },
    })
    harness.internals.selection.selectRows({ rowIds: ['acc-1'] })
    await harness.flush()
    const w = harness.wrapper
    expect(w.find('.nut-dl-selbar__bar').classes()).toContain('bar-x')
    const action = w.find('.nut-dl-selbar__action')
    expect([action.attributes('data-variant'), action.attributes('data-size')]).toStrictEqual([
      'soft',
      'md',
    ])
    expect(action.classes()).toContain('act-x')
    const dismiss = w.find('.nut-dl-selbar__dismiss')
    expect(dismiss.attributes('data-color')).toBe('error')
    expect(dismiss.classes()).toContain('dis-x')
  })

  it('leaves overflow menu icons to the item color', async () => {
    harness = await mountBar()
    harness.internals.selection.selectRows({ rowIds: ['acc-1'] })
    await harness.flush()
    const menu = harness.wrapper.find('.nut-dl-selbar__actions [data-ui="UDropdownMenu"]')
    const iconClasses = (menu.attributes('data-slot-itemleadingicon') ?? '').split(' ')
    expect(iconClasses).toContain('size-3.5')
    expect(iconClasses.filter((name) => name.startsWith('text-'))).toStrictEqual([])
  })

  it('is hidden without bulk actions', async () => {
    harness = await mountBar({
      schema: createAccountsSchema({ actions: false, selection: { mode: true } }),
    })
    harness.internals.selection.selectRows({ rowIds: ['acc-1'] })
    await harness.flush()
    expect(harness.wrapper.find('.nut-dl-selbar').exists()).toBeFalsy()
  })
})
