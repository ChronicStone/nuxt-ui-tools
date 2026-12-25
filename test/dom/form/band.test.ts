import { describe, expect, it } from 'vitest'

import { defineFormSchema } from '#ui-tools/form'
import type { FormBandClearOn, FormSubmitResult } from '#ui-tools/form/types'

import { mountForm } from './harness'

const schema = defineFormSchema({
  fields: [{ key: 'name', label: 'Name', type: 'text' }],
})

function deferred() {
  let release: (result: FormSubmitResult) => void = () => {}
  // oxlint-disable-next-line avoid-new -- the test controls when the handler settles
  const promise = new Promise<FormSubmitResult>((resolve) => {
    release = resolve
  })
  return { promise, release }
}

describe('form band', () => {
  it('shows the error a submit handler returns, keeps the values, announces it, and has no close button', async () => {
    const form = await mountForm({
      input: { name: 'Ada' },
      onSubmit: () => ({
        error: { description: 'Try fewer.', title: 'Not enough' },
        success: false,
      }),
      schema,
    })
    await form.submit()

    const band = form.wrapper.find('[data-form-band]')
    expect(band.exists()).toBe(true)
    expect(band.attributes('role')).toBe('alert')
    expect(band.attributes('data-tone')).toBe('error')
    expect(band.text()).toContain('Not enough')
    expect(band.text()).toContain('Try fewer.')
    expect(band.find('button').exists()).toBe(false)
    expect(form.output()).toEqual({ name: 'Ada' })
    expect(form.submitted).toHaveLength(0)
  })

  it('accepts a plain string as an error', async () => {
    const form = await mountForm({
      onSubmit: () => ({ error: 'Nope', success: false }),
      schema,
    })
    await form.submit()
    expect(form.wrapper.find('[data-form-band]').text()).toContain('Nope')
  })

  it('clears when a field is edited', async () => {
    const form = await mountForm({
      input: { name: 'Ada' },
      onSubmit: () => ({ error: 'Nope', success: false }),
      schema,
    })
    await form.submit()
    expect(form.wrapper.find('[data-form-band]').exists()).toBe(true)

    await form.setInput('name', 'Grace')
    expect(form.wrapper.find('[data-form-band]').exists()).toBe(false)
  })

  it('clears when the form is submitted again, and shows the new outcome', async () => {
    let attempt = 0
    const form = await mountForm({
      onSubmit: () => {
        attempt += 1
        return attempt === 1 ? { error: 'Nope', success: false } : { success: true }
      },
      schema,
    })
    await form.submit()
    expect(form.wrapper.find('[data-form-band]').exists()).toBe(true)

    await form.submit()
    expect(form.wrapper.find('[data-form-band]').exists()).toBe(false)
    expect(form.submitted).toHaveLength(1)
  })

  it('shows a band of any tone, set from the result or from the form api', async () => {
    const form = await mountForm({
      onSubmit: ({ api }) => {
        api.setFormBand({ title: 'Heads up', tone: 'warning' })
      },
      schema,
    })
    await form.submit()
    const band = form.wrapper.find('[data-form-band]')
    expect(band.attributes('data-tone')).toBe('warning')
    expect(band.attributes('role')).toBe('alert')

    const fromResult = await mountForm({
      onSubmit: () => ({ band: { title: 'Done soon', tone: 'info' }, success: false }),
      schema,
    })
    await fromResult.submit()
    expect(fromResult.wrapper.find('[data-form-band]').attributes('role')).toBe('status')
  })

  it('setFormError shows an error band and clearFormBand hides it', async () => {
    const form = await mountForm({
      onSubmit: ({ api }) => {
        api.setFormError({ description: 'Why', title: 'Broken' })
        return false
      },
      schema,
    })
    await form.submit()
    expect(form.wrapper.find('[data-form-band]').attributes('data-tone')).toBe('error')

    const clearing = await mountForm({
      onSubmit: ({ api }) => {
        api.setFormError('Broken')
        api.clearFormBand()
      },
      schema,
    })
    await clearing.submit()
    expect(clearing.wrapper.find('[data-form-band]').exists()).toBe(false)
  })

  it('locks the fields while a loading band shows', async () => {
    const gate = deferred()
    const form = await mountForm({
      onSubmit: ({ api }) => {
        api.setFormBand({ title: 'Checking…', tone: 'loading' })
        return gate.promise
      },
      schema,
    })
    const submitting = form.submit()
    await form.flush()

    const band = form.wrapper.find('[data-form-band]')
    expect(band.attributes('data-tone')).toBe('loading')
    expect(form.control('name').attributes('disabled')).toBeDefined()

    gate.release({ success: true })
    await submitting
    await form.flush()
    expect(form.submitted).toHaveLength(1)
  })

  it('labels the running action with its loadingLabel', async () => {
    const gate = deferred()
    const form = await mountForm({
      onSubmit: () => gate.promise,
      schema: defineFormSchema({
        actions: [{ key: 'submit', label: 'Add', loadingLabel: 'Adding…' }],
        fields: [{ key: 'name', label: 'Name', type: 'text' }],
      }),
    })
    expect(form.button('Add')).toBeDefined()
    const submitting = form.submit()
    await form.flush()
    expect(form.button('Adding…')).toBeDefined()
    gate.release({ success: true })
    await submitting
  })
})

describe('form scroll edges', () => {
  it('draws a top and a bottom edge cue in an overlay form, hidden while the body fits', async () => {
    const form = await mountForm({ schema, shell: 'modal' })
    const top = form.wrapper.find('[data-form-scroll-edge="top"]')
    const bottom = form.wrapper.find('[data-form-scroll-edge="bottom"]')
    expect(top.exists()).toBe(true)
    expect(bottom.exists()).toBe(true)
    expect(top.classes()).toContain('opacity-0')
    expect(bottom.classes()).toContain('opacity-0')
  })

  it('draws no edge cue in an inline form', async () => {
    const form = await mountForm({ schema })
    expect(form.wrapper.find('[data-form-scroll-edge]').exists()).toBe(false)
  })
})

describe('form band theming', () => {
  it('lets the app theme each tone through root.ui.bands, over the defaults', async () => {
    const form = await mountForm({
      onSubmit: () => ({ error: 'Nope', success: false }),
      schema,
      ui: {
        root: {
          ui: {
            band: 'shared-band',
            bands: {
              error: { icon: 'error-icon', root: 'bg-pink-200 error-root', title: 'error-title' },
            },
            scrollEdge: 'from-red-500',
          },
        },
      },
      shell: 'modal',
    })
    await form.submit()
    const band = form.wrapper.find('[data-form-band]')
    expect(band.classes()).toEqual(
      expect.arrayContaining(['shared-band', 'error-root', 'bg-pink-200']),
    )
    expect(band.classes()).not.toContain('bg-error/10')
    expect(band.find('p').classes()).toContain('error-title')
    expect(band.find('svg').classes()).toContain('error-icon')
    expect(form.wrapper.find('[data-form-scroll-edge="top"]').classes()).toContain('from-red-500')
  })
})

const twoFields = defineFormSchema({
  fields: [
    { key: 'name', label: 'Name', type: 'text' },
    { key: 'city', label: 'City', type: 'text' },
  ],
})

describe('form band clearOn', () => {
  const bandOf = (form: Awaited<ReturnType<typeof mountForm>>) =>
    form.wrapper.find('[data-form-band]').exists()

  async function failing(clearOn?: FormBandClearOn) {
    return mountForm({
      input: { city: 'Paris', name: 'Ada' },
      onSubmit: ({ api }) => {
        api.setFormError({ title: 'Nope' }, { clearOn })
        return false
      },
      schema: twoFields,
    })
  }

  it("'change' (default) clears on a native input event, before any value commits", async () => {
    const form = await failing()
    await form.submit()
    expect(bandOf(form)).toBe(true)

    await form.control('city').trigger('input')
    expect(bandOf(form)).toBe(false)
  })

  it("'submit' keeps the band through edits and drops it at the next submit", async () => {
    const form = await failing('submit')
    await form.submit()
    await form.control('name').trigger('input')
    await form.setInput('name', 'Grace')
    expect(bandOf(form)).toBe(true)

    await form.submit()
    // the handler sets it again, so check it was replaced and not stacked
    expect(form.wrapper.findAll('[data-form-band]')).toHaveLength(1)
  })

  it("'never' survives edits and a resubmit until code clears it", async () => {
    let attempt = 0
    let formApi: { clearFormBand: () => void } | undefined
    const form = await mountForm({
      onSubmit: ({ api }) => {
        formApi = api
        attempt += 1
        if (attempt === 1) {
          api.setFormError({ title: 'Nope' }, { clearOn: 'never' })
          return false
        }
        return { success: true }
      },
      schema: twoFields,
    })
    await form.submit()
    await form.setInput('name', 'Grace')
    expect(bandOf(form)).toBe(true)

    await form.submit()
    expect(bandOf(form)).toBe(true)

    formApi?.clearFormBand()
    await form.flush()
    expect(bandOf(form)).toBe(false)
  })

  it('a field list clears only when one of those fields is edited, typing included', async () => {
    const form = await failing(['city'])
    await form.submit()

    await form.control('name').trigger('input')
    await form.setInput('name', 'Grace')
    expect(bandOf(form)).toBe(true)

    await form.control('city').trigger('input')
    expect(bandOf(form)).toBe(false)
  })

  it('a field list also clears on a committed value change of a listed field', async () => {
    const form = await failing(['city'])
    await form.submit()
    await form.setInput('city', 'Lyon')
    expect(bandOf(form)).toBe(false)
  })

  it('clearOn can ride on the error object and on a band', async () => {
    const form = await mountForm({
      input: { city: 'Paris', name: 'Ada' },
      onSubmit: () => ({
        error: { clearOn: 'submit', title: 'Nope' },
        success: false,
      }),
      schema: twoFields,
    })
    await form.submit()
    await form.setInput('name', 'Grace')
    expect(bandOf(form)).toBe(true)

    const banded = await mountForm({
      input: { city: 'Paris', name: 'Ada' },
      onSubmit: () => ({
        band: { clearOn: ['name'], title: 'Heads up', tone: 'warning' },
        success: false,
      }),
      schema: twoFields,
    })
    await banded.submit()
    await banded.setInput('city', 'Lyon')
    expect(bandOf(banded)).toBe(true)
    await banded.setInput('name', 'Grace')
    expect(bandOf(banded)).toBe(false)
  })
})
