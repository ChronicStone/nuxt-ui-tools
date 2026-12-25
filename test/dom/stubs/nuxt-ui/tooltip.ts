import { defineComponent, h } from 'vue'

import { optional } from './props'

export default defineComponent({
  inheritAttrs: false,
  name: 'UTooltip',
  props: {
    arrow: optional,
    content: optional,
    disabled: optional,
    open: optional,
    text: optional,
    ui: optional,
  },
  emits: ['update:open'],
  setup(props, { attrs, emit, slots }) {
    // Like Reka's trigger: keyboard focus opens the tooltip and leaving the trigger closes it.
    return () =>
      h(
        'div',
        {
          ...attrs,
          'data-ui': 'UTooltip',
          'data-open': props.open === true ? '' : undefined,
          onFocusin: () => emit('update:open', true),
          onFocusout: () => emit('update:open', false),
        },
        [
          ...(slots.default?.() ?? []),
          props.disabled === true || !slots.content
            ? null
            : h('div', { 'data-ui-tooltip-content': '' }, slots.content()),
        ],
      )
  },
})
