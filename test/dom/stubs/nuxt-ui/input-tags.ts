import { defineComponent, h } from 'vue'

import { isString } from '#ui-tools/shared/utils/predicate'

import { asStrings, dataValue, inputElement, optional } from './props'
import type { StubValue } from './props'

/** Joins the classes a slot passes to `ui.item`, as the real theme function would. */
function itemClass(options: { class?: StubValue }) {
  return [options.class].flat(2).filter(isString).join(' ')
}

export default defineComponent({
  emits: ['update:modelValue', 'blur'],
  inheritAttrs: false,
  name: 'UInputTags',
  props: {
    disabled: optional,
    max: optional,
    modelValue: optional,
    placeholder: optional,
    size: optional,
    ui: optional,
  },
  setup(props, { attrs, emit, slots }) {
    return () => {
      const tags = asStrings(props.modelValue)
      return h('div', { ...attrs, 'data-ui': 'UInputTags' }, [
        ...tags.map((tag, index) =>
          h('span', { 'data-slot': 'item', 'data-ui-tag': tag }, [
            slots['item-text']?.({ index, item: tag }) ?? tag,
            h('button', {
              'data-ui-tag-remove': '',
              onClick: () =>
                emit(
                  'update:modelValue',
                  tags.filter((candidate) => candidate !== tag),
                ),
              type: 'button',
            }),
          ]),
        ),
        slots.default?.({ ui: { item: itemClass } }),
        slots.trailing?.(),
        h('input', {
          disabled: Boolean(props.disabled),
          onBlur: (event: Event) => emit('blur', event),
          onKeydown: (event: KeyboardEvent) => {
            const target = inputElement(event)
            if (event.key !== 'Enter' || !target?.value) {
              return
            }
            emit('update:modelValue', [...tags, target.value])
            target.value = ''
          },
          placeholder: dataValue(props.placeholder),
          type: 'text',
        }),
      ])
    }
  },
})
