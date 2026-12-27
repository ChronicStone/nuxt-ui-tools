import type { FunctionalComponent } from 'vue'

import type { RenderableType } from '../../../shared'
import { renderVNode } from '../../../shared/utils/render'

/**
 * Renders one of the board's schema callbacks while this component renders, so the callback's
 * reactive reads belong to it alone and each render gets fresh vnodes.
 */
const BoardContent: FunctionalComponent<{ render: () => RenderableType }> = (props) =>
  renderVNode(props.render())

BoardContent.props = ['render']
BoardContent.displayName = 'DataListBoardContent'

export default BoardContent
