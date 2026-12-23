import { defineComponent } from 'vue'
import type { VNodeChild } from 'vue'

import type { TableFilterOptionEntry } from '../../../types'
import { toRowOptionEntry } from '../../../utils/filters/options'

/**
 * Renders what `editor.row.renderTrailing` returns for one option. A stable component, so whatever
 * it renders (an open popover, a tooltip) survives the list re-rendering.
 */
export default defineComponent(
  (props: {
    entry: Parameters<typeof toRowOptionEntry>[0]
    render: (entry: TableFilterOptionEntry) => VNodeChild
  }) =>
    () => {
      const option = toRowOptionEntry(props.entry)
      return option ? props.render(option) : null
    },
  { name: 'FilterOptionTrailing', props: ['entry', 'render'] },
)
