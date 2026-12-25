import { formFieldInjectionKey } from '@nuxt/ui/composables/useFormField'
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { computed, defineComponent, h, inject, provide } from 'vue'

import FormFieldDescriptionScope from '#ui-tools/form/components/renderer/form-field-description-scope.vue'

describe('field description scope', () => {
  it('tells the control about the description drawn under it, with the id Nuxt UI expects', () => {
    const Control = defineComponent({
      setup() {
        const field = inject(formFieldInjectionKey, undefined)
        return () => h('span', { 'data-description': field?.value?.description ?? '' })
      },
    })
    const Field = defineComponent({
      setup(_, { slots }) {
        provide(
          formFieldInjectionKey,
          computed(() => ({ ariaId: 'v-1', name: 'siret' }) as never),
        )
        return () => slots.default?.()
      },
    })
    const wrapper = mount(() =>
      h(Field, null, () =>
        h(
          FormFieldDescriptionScope,
          { description: 'The 14 digits' },
          {
            default: ({ descriptionId }: { descriptionId?: string }) => [
              h(Control),
              h('p', { id: descriptionId }, 'The 14 digits'),
            ],
          },
        ),
      ),
    )

    expect(wrapper.find('[data-description]').attributes('data-description')).toBe('The 14 digits')
    expect(wrapper.find('p').attributes('id')).toBe('v-1-description')
  })
})
