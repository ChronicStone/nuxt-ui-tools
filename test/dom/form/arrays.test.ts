import { describe, expect, it, vi } from 'vitest'

import { defineFormSchema } from '#ui-tools/form'
import { isNumber } from '#ui-tools/shared/utils/predicate'

import { must } from '../../helpers/must'
import { mountForm } from './harness'

describe('array table mutation', () => {
  it('adds, validates, submits, and removes rows while keeping virtual fields in sync', async () => {
    const onSubmit = vi.fn<() => boolean>(() => true)
    const schema = defineFormSchema({
      fields: [
        {
          addItemLabel: 'Add line',
          confirmDelete: false,
          fields: [
            { key: 'description', label: 'Description', required: true, type: 'text' },
            {
              key: 'amountInCents',
              label: 'Amount',
              transform: {
                input: (value) => (isNumber(value) ? value / 100 : null),
                output: (value) => Math.round((value ?? 0) * 100),
              },
              type: 'number',
            },
          ],
          key: 'lines',
          type: 'array-table',
          virtualFields: { position: (index) => index + 1 },
        },
      ],
    })
    const harness = await mountForm({
      input: { lines: [{ amountInCents: 1200, description: 'First line' }] },
      onSubmit,
      schema,
    })

    await harness.until(() => harness.wrapper.findAll('tbody tr').length === 1)
    expect(harness.output()).toStrictEqual({
      lines: [{ amountInCents: 1200, description: 'First line', position: 1 }],
    })

    await harness.button('Add line').trigger('click')
    await harness.until(() => harness.wrapper.findAll('tbody tr').length === 2)
    await harness.submit()
    expect(onSubmit).not.toHaveBeenCalled()
    await harness.until(() =>
      harness.form.errors.value.some((error) => error.path === 'lines.1.description'),
    )

    await harness.setInput('lines.1.description', 'Second line')
    await harness.setInput('lines.1.amountInCents', '25.5')
    await harness.submit()
    await harness.until(() => onSubmit.mock.calls.length === 1)
    expect(harness.output()).toStrictEqual({
      lines: [
        { amountInCents: 1200, description: 'First line', position: 1 },
        { amountInCents: 2550, description: 'Second line', position: 2 },
      ],
    })

    await harness.wrapper.find('tbody tr [data-icon="i-lucide-trash-2"]').trigger('click')
    await harness.until(() => harness.wrapper.findAll('tbody tr').length === 1)
    expect(harness.output()).toStrictEqual({
      lines: [{ amountInCents: 2550, description: 'Second line', position: 1 }],
    })
    harness.unmount()
  })

  it('highlights an invalid cell and moves its message to a tooltip', async () => {
    const schema = defineFormSchema({
      fields: [
        {
          fields: [{ key: 'label', label: 'Label', required: true, type: 'text' }],
          key: 'rows',
          type: 'array-table',
        },
      ],
    })
    const harness = await mountForm({ input: { rows: [{ label: '' }] }, schema })
    await harness.submit()
    await harness.until(() => harness.form.errors.value.length === 1)
    expect(harness.form.errors.value[0]?.path).toBe('rows.0.label')

    const cell = harness.wrapper.find('[data-form-cell-invalid="rows.0.label"]')
    expect(cell.exists()).toBeTruthy()
    expect(cell.classes()).toContain('relative')
    expect(cell.find('[data-ui-error]').classes()).toContain('sr-only')
    expect(harness.wrapper.find('[data-ui-tooltip-content]').text()).toBe('Ce champ est requis')
    expect(harness.wrapper.find('[data-ui="UTooltip"]').attributes('data-open')).toBeUndefined()

    await cell.find('input').trigger('focusin')
    await harness.flush()
    expect(harness.wrapper.find('[data-ui="UTooltip"]').attributes('data-open')).toBe('')
    harness.unmount()
  })

  it('sizes the actions column to the buttons a row shows', async () => {
    const rows = (draggable: boolean) =>
      defineFormSchema({
        fields: [
          {
            fields: [{ key: 'label', label: 'Label', type: 'text' }],
            key: 'rows',
            props: { draggable },
            type: 'array-table',
          },
        ],
      })
    const actionsWidth = async (draggable: boolean) => {
      const harness = await mountForm({
        input: { rows: [{ label: 'A' }] },
        schema: rows(draggable),
      })
      const header = harness.wrapper.findAll('thead th').at(-1)
      const width = header?.attributes('style')
      harness.unmount()
      return width
    }

    expect(await actionsWidth(false)).toContain('width: 38px')
    expect(await actionsWidth(true)).toContain('width: 62px')
  })

  it('puts the next step inside the empty state, then moves it under the rows', async () => {
    const schema = defineFormSchema({
      fields: [
        {
          addItemLabel: 'Add a commitment',
          emptyDescription: 'Recommended before signing.',
          emptyIcon: 'i-lucide-target',
          emptyLabel: 'No commitment',
          fields: [{ key: 'label', label: 'Label', type: 'text' }],
          key: 'targets',
          type: 'array-table',
        },
      ],
    })
    const harness = await mountForm({ input: { targets: [] }, schema })
    const empty = harness.wrapper.find('[data-form-array-empty]')
    expect(empty.text()).toContain('No commitment')
    expect(empty.text()).toContain('Recommended before signing.')
    expect(empty.html()).toContain('i-lucide-target')
    expect(empty.find('[data-form-array-add]').exists()).toBeTruthy()
    expect(harness.wrapper.find('tfoot').exists()).toBeFalsy()

    await empty.find('[data-form-array-add]').trigger('click')
    await harness.until(() => !harness.wrapper.find('[data-form-array-empty]').exists())
    expect(harness.wrapper.find('tfoot [data-form-array-add]').text()).toContain('Add a commitment')
    harness.unmount()
  })

  it('mounts a cell tooltip only while the cell is invalid', async () => {
    const schema = defineFormSchema({
      fields: [
        {
          fields: [{ key: 'label', label: 'Label', required: true, type: 'text' }],
          key: 'rows',
          type: 'array-table',
        },
      ],
    })
    const harness = await mountForm({ input: { rows: [{ label: 'A' }, { label: 'B' }] }, schema })
    await harness.submit()
    await harness.flush()
    expect(harness.wrapper.findAll('[data-ui="UTooltip"]')).toHaveLength(0)
    harness.unmount()
  })
})

describe('array list items', () => {
  it('names each remove button after its item and removes the right card', async () => {
    const schema = defineFormSchema({
      fields: [
        {
          confirmDelete: false,
          fields: [{ key: 'name', label: 'Name', type: 'text' }],
          headerTemplate: (item, index) => `Center ${index + 1} · ${String(item.name)}`,
          key: 'centers',
          props: { draggable: false },
          type: 'array-list',
        },
      ],
    })
    const harness = await mountForm({
      input: { centers: [{ name: 'Lyon' }, { name: 'Paris' }] },
      schema,
    })

    const removeLabels = () =>
      harness.wrapper
        .findAll('[data-form-array-item] [data-icon="i-lucide-trash-2"]')
        .map((button) => button.attributes('aria-label'))
    await harness.until(() => removeLabels().length === 2)
    expect(removeLabels()).toStrictEqual([
      'Supprimer Center 1 · Lyon',
      'Supprimer Center 2 · Paris',
    ])

    await must(
      harness.wrapper.findAll('[data-form-array-item] [data-icon="i-lucide-trash-2"]')[0],
    ).trigger('click')
    await harness.until(() => removeLabels().length === 1)
    expect(removeLabels()).toStrictEqual(['Supprimer Center 1 · Paris'])
    expect(harness.output()).toStrictEqual({ centers: [{ name: 'Paris' }] })
    harness.unmount()
  })

  it('starts from the field default when the input has no value for it', async () => {
    const schema = defineFormSchema({
      fields: [
        {
          default: [{ name: 'Lyon' }, { name: 'Paris' }],
          fields: [
            { key: 'name', label: 'Name', type: 'text' },
            { default: 'FR', key: 'country', label: 'Country', type: 'text' },
          ],
          key: 'centers',
          props: { draggable: false },
          type: 'array-list',
        },
      ],
    })
    const harness = await mountForm({ schema })

    await harness.until(() => harness.wrapper.findAll('[data-form-array-item]').length === 2)
    expect(harness.output()).toStrictEqual({
      centers: [
        { country: 'FR', name: 'Lyon' },
        { country: 'FR', name: 'Paris' },
      ],
    })
    harness.unmount()
  })
})

describe('array table handle and delete actions', () => {
  const handleSchema = (handle: 'start' | 'end') =>
    defineFormSchema({
      fields: [
        {
          confirmDelete: false,
          fields: [{ key: 'label', label: 'Label', type: 'text' }],
          key: 'rows',
          props: { handle },
          type: 'array-table',
        },
      ],
    })

  it('gives the drag handle its own first column with `handle: start`, and still reorders', async () => {
    const harness = await mountForm({
      input: { rows: [{ label: 'A' }, { label: 'B' }] },
      schema: handleSchema('start'),
    })
    await harness.until(() => harness.wrapper.findAll('tbody tr').length === 2)

    const headers = harness.wrapper.findAll('thead th')
    expect(headers).toHaveLength(3)
    expect(must(headers[0]).find('.sr-only').text()).toBe(
      must(harness.wrapper.find('.array-table-drag-handle').attributes('aria-label')),
    )
    const firstRow = harness.wrapper.findAll('tbody tr')[0]
    const cells = must(firstRow).findAll('td')
    expect(cells[0]?.find('.array-table-drag-handle').exists()).toBeTruthy()
    expect(cells.at(-1)?.find('.array-table-drag-handle').exists()).toBeFalsy()
    expect(cells.at(-1)?.find('[data-icon="i-lucide-trash-2"]').exists()).toBeTruthy()
    expect(harness.wrapper.findAll('.array-table-drag-handle')).toHaveLength(2)

    const draggable = harness.wrapper.findComponent({ name: 'VueDraggable' })
    expect(draggable.attributes('handle')).toBe('.array-table-drag-handle')
    draggable.vm.$emit('update:modelValue', [{ label: 'B' }, { label: 'A' }])
    await harness.until(
      () => JSON.stringify(harness.output().rows) === '[{"label":"B"},{"label":"A"}]',
    )
    expect(harness.output()).toStrictEqual({ rows: [{ label: 'B' }, { label: 'A' }] })
    harness.unmount()
  })

  it('keeps the handle with the row actions by default', async () => {
    const harness = await mountForm({
      input: { rows: [{ label: 'A' }] },
      schema: handleSchema('end'),
    })
    await harness.until(() => harness.wrapper.findAll('tbody tr').length === 1)
    expect(harness.wrapper.findAll('thead th')).toHaveLength(2)
    const cells = must(harness.wrapper.findAll('tbody tr')[0]).findAll('td')
    expect(cells[0]?.find('.array-table-drag-handle').exists()).toBeFalsy()
    expect(cells.at(-1)?.find('.array-table-drag-handle').exists()).toBeTruthy()
    harness.unmount()
  })

  it('counts the handle column in the empty and add rows', async () => {
    const harness = await mountForm({ input: { rows: [] }, schema: handleSchema('start') })
    await harness.until(() => harness.wrapper.find('[data-form-array-empty]').exists())
    // Empty, no row shows actions: the handle column alone joins the field column.
    expect(harness.wrapper.find('tbody td').attributes('colspan')).toBe('2')
    await harness.wrapper.find('[data-form-array-empty] [data-form-array-add]').trigger('click')
    await harness.until(() => harness.wrapper.find('tfoot').exists())
    expect(harness.wrapper.find('tfoot td').attributes('colspan')).toBe('3')
    harness.unmount()
  })

  it('pins `stickyStart` leading cells and keeps the actions shadow off while nothing overflows', async () => {
    const schema = defineFormSchema({
      fields: [
        {
          fields: [
            { key: 'label', label: 'Label', type: 'text' },
            { key: 'note', label: 'Note', type: 'text' },
          ],
          key: 'rows',
          props: { handle: 'start', stickyStart: 2 },
          type: 'array-table',
        },
      ],
    })
    const harness = await mountForm({
      input: { rows: [{ label: 'A', note: '' }] },
      schema,
      ui: { arrayTable: { ui: { stickyCell: 'pinned-cell' } } },
    })
    await harness.until(() => harness.wrapper.findAll('tbody tr').length === 1)
    const headers = harness.wrapper.findAll('thead th')
    expect(headers.map((header) => header.classes().includes('pinned-cell'))).toStrictEqual([
      true,
      true,
      false,
      false,
    ])
    expect(harness.wrapper.find('thead th:last-child').classes().join(' ')).not.toContain('shadow-')
    harness.unmount()
  })

  it('takes the delete icon from `actions.deleteItem.icon` in table, list and collapse', async () => {
    for (const type of ['array-table', 'array-list', 'array-collapse'] as const) {
      const schema = defineFormSchema({
        fields: [
          {
            actions: { deleteItem: { icon: 'i-lucide-x' } },
            fields: [{ key: 'label', label: 'Label', type: 'text' }],
            key: 'rows',
            type,
          },
        ],
      })
      // oxlint-disable-next-line no-await-in-loop -- one mounted form at a time
      const harness = await mountForm({ input: { rows: [{ label: 'A' }] }, schema })
      // oxlint-disable-next-line no-await-in-loop -- one mounted form at a time
      await harness.until(() => harness.wrapper.find('[data-icon="i-lucide-x"]').exists())
      expect(harness.wrapper.find('[data-icon="i-lucide-trash-2"]').exists()).toBeFalsy()
      harness.unmount()
    }
  })

  it('lets `actions.deleteItem.confirm` decide whether removing asks, over `confirmDelete`', async () => {
    const remove = async (
      confirmDelete: boolean | string | undefined,
      rule: boolean | ((params: { item: { label?: unknown } }) => boolean) | undefined,
      label = 'A',
    ) => {
      const confirm = vi.fn<(request: { message: string }) => boolean>(() => true)
      const schema = defineFormSchema({
        fields: [
          {
            actions: { deleteItem: rule === undefined ? true : { confirm: rule } },
            confirmDelete,
            fields: [{ key: 'label', label: 'Label', type: 'text' }],
            key: 'rows',
            type: 'array-table',
          },
        ],
      })
      const harness = await mountForm({ confirm, input: { rows: [{ label }] }, schema })
      await harness.until(() => harness.wrapper.findAll('tbody tr').length === 1)
      await harness.wrapper.find('[data-icon="i-lucide-trash-2"]').trigger('click')
      await harness.until(() => JSON.stringify(harness.output().rows) === '[]')
      harness.unmount()
      return confirm.mock.calls.map(([request]) => request.message)
    }

    // No rule: confirmDelete decides, as before.
    expect(await remove(false, undefined)).toHaveLength(0)
    expect(await remove(true, undefined)).toHaveLength(1)
    // The rule wins over confirmDelete both ways.
    expect(await remove(true, false)).toHaveLength(0)
    expect(await remove(false, true)).toHaveLength(1)
    // Text in confirmDelete stays the question.
    expect(await remove('Drop this line?', true)).toStrictEqual(['Drop this line?'])
    // A function decides per row.
    const filledOnly = ({ item }: { item: { label?: unknown } }) => Boolean(item.label)
    expect(await remove(true, filledOnly, '')).toHaveLength(0)
    expect(await remove(false, filledOnly, 'Filled')).toHaveLength(1)
  })
})
