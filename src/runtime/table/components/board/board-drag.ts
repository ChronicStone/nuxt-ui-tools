/**
 * The board's only contact with the drag library. Loaded with `import()` once a board has movable
 * cards, so a page without one never downloads it.
 */
import { autoScrollForElements } from '@atlaskit/pragmatic-drag-and-drop-auto-scroll/element'
import {
  attachClosestEdge,
  extractClosestEdge,
} from '@atlaskit/pragmatic-drag-and-drop-hitbox/closest-edge'
import { combine } from '@atlaskit/pragmatic-drag-and-drop/combine'
import {
  draggable,
  dropTargetForElements,
  monitorForElements,
} from '@atlaskit/pragmatic-drag-and-drop/element/adapter'
import { pointerOutsideOfPreview } from '@atlaskit/pragmatic-drag-and-drop/element/pointer-outside-of-preview'
import { setCustomNativeDragPreview } from '@atlaskit/pragmatic-drag-and-drop/element/set-custom-native-drag-preview'

import type { BoardMoving } from './board-moving'

type Cleanup = () => void

/** Cards dragged from another board on the page are none of this one's business. */
const BOARD = 'nutBoard'
const COLUMN = 'nutBoardColumn'
const ROW = 'nutBoardRow'

export function attachBoard(options: { element: HTMLElement; moving: BoardMoving }): Cleanup {
  const { element, moving } = options
  const isOurs = ({ source }: { source: { data: Record<string | symbol, unknown> } }) =>
    source.data[BOARD] === moving

  return combine(
    autoScrollForElements({ canScroll: isOurs, element }),
    monitorForElements({
      canMonitor: isOurs,
      onDrag: ({ location }) => aim(moving, location.current.dropTargets),
      onDrop: ({ location }) => {
        aim(moving, location.current.dropTargets)
        moving.drop()
      },
      onDropTargetChange: ({ location }) => aim(moving, location.current.dropTargets),
    }),
  )
}

type DropTarget = { data: Record<string | symbol, unknown> }

/** Drop targets come innermost first: the card under the pointer, if any, then its column. */
function aim(moving: BoardMoving, targets: readonly DropTarget[]) {
  const key = targets.find((target) => target.data[COLUMN] !== undefined)?.data[COLUMN]
  if (typeof key !== 'string') return moving.aim(null)
  const card = targets.find((target) => target.data[ROW] !== undefined)
  const rowId = card?.data[ROW]
  const edge = card ? extractClosestEdge(card.data) : null
  moving.aimAt(
    key,
    typeof rowId === 'string' && (edge === 'top' || edge === 'bottom')
      ? { edge, rowId }
      : undefined,
  )
}

export function attachColumn(options: {
  element: HTMLElement
  /** The part that scrolls; a folded column has none. */
  scroll: HTMLElement | null
  key: string
  moving: BoardMoving
}): Cleanup {
  const { element, key, moving, scroll } = options
  const target = dropTargetForElements({
    canDrop: ({ source }) => source.data[BOARD] === moving && moving.refusalOf(key) === null,
    element,
    getData: () => ({ [COLUMN]: key }),
    getDropEffect: () => 'move',
  })
  if (!scroll) return target
  return combine(
    target,
    autoScrollForElements({
      canScroll: ({ source }) => source.data[BOARD] === moving,
      element: scroll,
    }),
  )
}

export function attachCard(options: {
  /** The card with the space under it, so a gap between two cards belongs to one of them. */
  item: HTMLElement
  card: HTMLElement
  rowId: () => string
  canDrag: () => boolean
  moving: BoardMoving
}): Cleanup {
  const { card, item, moving, rowId } = options
  return combine(
    draggable({
      canDrag: ({ input }) => options.canDrag() && !isControl(card, input),
      element: card,
      getInitialData: () => ({ [BOARD]: moving }),
      onDragStart: () => moving.pickUp(rowId(), 'pointer'),
      onGenerateDragPreview: ({ nativeSetDragImage }) => {
        const count = moving.bundleOf(rowId()).length
        setCustomNativeDragPreview({
          getOffset: pointerOutsideOfPreview({ x: '10px', y: '8px' }),
          nativeSetDragImage,
          render: ({ container }) => {
            container.append(createPreview(card, count))
          },
        })
      },
    }),
    dropTargetForElements({
      canDrop: ({ source }) =>
        source.data[BOARD] === moving && !moving.board.heldRowIds.value.has(rowId()),
      element: item,
      getData: ({ input }) =>
        attachClosestEdge(
          { [ROW]: rowId() },
          { allowedEdges: ['top', 'bottom'], element: item, input },
        ),
    }),
  )
}

/**
 * A press on one of the card's own controls, such as its checkbox, does not drag the card. The one
 * that opens it covers the whole card: pressing it is pressing the card.
 */
function isControl(card: HTMLElement, input: { clientX: number; clientY: number }) {
  const pressed = document.elementFromPoint(input.clientX, input.clientY)
  const control = pressed?.closest('button, input, select, textarea, [contenteditable="true"]')
  if (!control || control.matches('.nut-dl-board__open')) return false
  return control !== card && card.contains(control)
}

/** A copy of the card for the browser to draw under the pointer, with a count when several move. */
function createPreview(card: HTMLElement, count: number) {
  const preview = document.createElement('div')
  preview.className = 'nut-dl-board-preview'
  preview.dataset.count = String(count)
  preview.style.width = `${card.offsetWidth}px`
  const copy = card.cloneNode(true)
  if (copy instanceof HTMLElement) {
    copy.removeAttribute('data-held')
    copy.removeAttribute('data-landed')
    copy.removeAttribute('id')
  }
  preview.append(copy)
  if (count > 1) {
    const badge = document.createElement('span')
    badge.className = 'nut-dl-board-preview__count'
    badge.textContent = String(count)
    preview.append(badge)
  }
  return preview
}
