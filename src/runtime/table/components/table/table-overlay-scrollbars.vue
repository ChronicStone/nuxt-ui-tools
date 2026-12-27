<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'

import { useDataListOverlayInset } from '../../composables/use-data-list-overlay-inset'

const MIN_THUMB = 28
const TRACK_INSET = 4

const props = defineProps<{
  target: HTMLElement | null
  /**
   * Keeps the horizontal bar in view while there is something to scroll to, larger and with a track
   * that answers a click. A mouse has no other way to reach what is past the edge.
   */
  horizontalPinned?: boolean
}>()

// The selection bar floats over the bottom of the rows: the bars end above it, not under it.
const overlayInset = useDataListOverlayInset()
const lift = computed(() => overlayInset?.bottom.value ?? 0)

const hasVertical = ref(false)
const hasHorizontal = ref(false)
const verticalThumb = ref({ offset: 0, size: 0 })
// The vertical bar runs beside the rows only: over the header it would cover its rounded end.
const headSize = ref(0)

let cachedHead: HTMLTableSectionElement | null = null

function headHeight(el: HTMLElement) {
  if (!cachedHead || !cachedHead.isConnected || !el.contains(cachedHead)) {
    cachedHead = el.querySelector('thead')
  }
  return cachedHead?.offsetHeight ?? 0
}
const horizontalThumb = ref({ offset: 0, size: 0 })
const dragging = shallowRef<'vertical' | 'horizontal' | null>(null)
const hovered = ref(false)
const recentlyScrolled = ref(false)
const visible = computed(() => hovered.value || recentlyScrolled.value || dragging.value !== null)

let idleTimer: ReturnType<typeof setTimeout> | undefined
let frame = 0
let observer: ResizeObserver | undefined

function thumb(params: { offset: number; overflow: number; track: number }) {
  const track = Math.max(0, params.track - TRACK_INSET * 2)
  const ratio = params.track / (params.track + params.overflow)
  const size = Math.max(MIN_THUMB, Math.round(track * ratio))
  const travel = Math.max(0, track - size)
  const progress = params.overflow > 0 ? params.offset / params.overflow : 0
  return { offset: Math.round(TRACK_INSET + travel * progress), size }
}

let lastScrolled = false
let lastCanRight = false
let lastScrolledY = false

function read() {
  frame = 0
  const el = props.target
  if (!el) {
    return
  }
  const scrollHeight = el.scrollHeight
  const clientHeight = el.clientHeight
  const scrollWidth = el.scrollWidth
  const clientWidth = el.clientWidth
  const scrollTop = el.scrollTop
  const scrollLeft = el.scrollLeft
  const overflowY = scrollHeight - clientHeight
  const overflowX = scrollWidth - clientWidth
  const nextHasVertical = overflowY > 1
  const nextHasHorizontal = overflowX > 1
  const nextHeadSize = nextHasVertical ? headHeight(el) : headSize.value

  hasVertical.value = nextHasVertical
  hasHorizontal.value = nextHasHorizontal
  if (nextHasVertical) {
    headSize.value = nextHeadSize
    const nextVertical = thumb({
      offset: scrollTop,
      overflow: overflowY,
      track: clientHeight - nextHeadSize,
    })
    if (
      verticalThumb.value.offset !== nextVertical.offset ||
      verticalThumb.value.size !== nextVertical.size
    ) {
      verticalThumb.value = nextVertical
    }
  }
  if (nextHasHorizontal) {
    const nextHorizontal = thumb({
      offset: scrollLeft,
      overflow: overflowX,
      track: clientWidth,
    })
    if (
      horizontalThumb.value.offset !== nextHorizontal.offset ||
      horizontalThumb.value.size !== nextHorizontal.size
    ) {
      horizontalThumb.value = nextHorizontal
    }
  }
  const host = el.parentElement
  if (!host) {
    return
  }
  const scrolled = scrollLeft > 2
  const canRight = overflowX - scrollLeft > 2
  const scrolledY = scrollTop > 2
  if (scrolled !== lastScrolled) {
    lastScrolled = scrolled
    host.classList.toggle('nut-dl-table--scrolled', scrolled)
  }
  if (canRight !== lastCanRight) {
    lastCanRight = canRight
    host.classList.toggle('nut-dl-table--can-right', canRight)
  }
  if (scrolledY !== lastScrolledY) {
    lastScrolledY = scrolledY
    host.classList.toggle('nut-dl-table--scrolled-y', scrolledY)
  }
}

function schedule() {
  if (frame) {
    return
  }
  frame = requestAnimationFrame(read)
}

function onScroll() {
  schedule()
  recentlyScrolled.value = true
  clearTimeout(idleTimer)
  idleTimer = setTimeout(() => (recentlyScrolled.value = false), 900)
}

function startDrag(axis: 'vertical' | 'horizontal', event: PointerEvent) {
  const el = props.target
  if (!el) {
    return
  }
  event.preventDefault()
  dragging.value = axis
  const vertical = axis === 'vertical'
  const start = vertical ? event.clientY : event.clientX
  const startScroll = vertical ? el.scrollTop : el.scrollLeft
  const track = vertical ? el.clientHeight - headSize.value : el.clientWidth
  const overflow = vertical ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth
  const size = vertical ? verticalThumb.value.size : horizontalThumb.value.size
  const travel = Math.max(1, track - TRACK_INSET * 2 - size)

  function onMove(move: PointerEvent) {
    const delta = (vertical ? move.clientY : move.clientX) - start
    const next = startScroll + (delta / travel) * overflow
    if (vertical) {
      el!.scrollTop = next
    } else {
      el!.scrollLeft = next
    }
  }
  function onUp() {
    dragging.value = null
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onUp)
  }
  window.addEventListener('pointermove', onMove, { passive: true })
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', onUp)
}

/** A press beside the thumb goes one screen towards it, as on a native bar. */
function pageTowards(event: PointerEvent) {
  const el = props.target
  if (!el || !(event.currentTarget instanceof HTMLElement)) {
    return
  }
  event.preventDefault()
  const pressed = event.clientX - event.currentTarget.getBoundingClientRect().left
  const direction = pressed < horizontalThumb.value.offset ? -1 : 1
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  el.scrollBy({
    behavior: reduced ? 'auto' : 'smooth',
    left: direction * el.clientWidth * 0.8,
  })
}

function onEnter() {
  return (hovered.value = true)
}
function onLeave() {
  return (hovered.value = false)
}

function attach(el: HTMLElement | null) {
  observer?.disconnect()
  cachedHead = null
  lastScrolled = false
  lastCanRight = false
  lastScrolledY = false
  if (!el) {
    return
  }
  el.addEventListener('scroll', onScroll, { passive: true })
  el.addEventListener('pointerenter', onEnter)
  el.addEventListener('pointerleave', onLeave)
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(schedule)
    observer.observe(el)
    for (const child of el.children) {
      observer.observe(child)
    }
  } else {
    schedule()
  }
}

function detach(el: HTMLElement | null) {
  el?.removeEventListener('scroll', onScroll)
  el?.removeEventListener('pointerenter', onEnter)
  el?.removeEventListener('pointerleave', onLeave)
  observer?.disconnect()
}

watch(
  () => props.target,
  (next, previous) => {
    detach(previous ?? null)
    attach(next ?? null)
  },
)
onMounted(() => attach(props.target))
onBeforeUnmount(() => {
  detach(props.target)
  clearTimeout(idleTimer)
  if (frame) {
    cancelAnimationFrame(frame)
  }
})

defineExpose({ measure: schedule })
</script>

<template>
  <div
    v-if="hasVertical"
    :style="{ top: `${headSize + TRACK_INSET}px`, bottom: `${8 + lift}px` }"
    class="nut-dl-sb nut-dl-sb--y [pointer-events:var(--nut-table-scrollbar-idle-pointer-events)] absolute right-[3px] z-[6] w-(--nut-table-scrollbar-size) opacity-(--nut-table-scrollbar-idle-opacity) transition-opacity duration-200 ease-out motion-reduce:transition-none"
    :class="{ 'pointer-events-auto! opacity-100': visible }"
  >
    <span
      class="absolute top-0 left-0 w-full rounded-full bg-(--nut-scrollbar-thumb) transition-colors duration-150 will-change-transform hover:bg-(--nut-scrollbar-thumb-hover)"
      :class="{ 'bg-(--nut-scrollbar-thumb-active)': dragging === 'vertical' }"
      :style="{
        height: `${verticalThumb.size}px`,
        transform: `translateY(${verticalThumb.offset}px)`,
      }"
      @pointerdown="startDrag('vertical', $event)"
    />
  </div>
  <div
    v-if="hasHorizontal"
    :style="{ bottom: `${3 + lift}px` }"
    class="nut-dl-sb nut-dl-sb--x absolute z-[6]"
    :class="
      horizontalPinned
        ? 'inset-x-0 h-2'
        : [
            '[pointer-events:var(--nut-table-scrollbar-idle-pointer-events)] right-2 left-1 h-(--nut-table-scrollbar-size) opacity-(--nut-table-scrollbar-idle-opacity) transition-opacity duration-200 ease-out motion-reduce:transition-none',
            { 'pointer-events-auto! opacity-100': visible },
          ]
    "
    @pointerdown.self="pageTowards"
  >
    <span
      class="absolute top-0 left-0 h-full rounded-full bg-(--nut-scrollbar-thumb) transition-colors duration-150 will-change-transform hover:bg-(--nut-scrollbar-thumb-hover)"
      :class="{ 'bg-(--nut-scrollbar-thumb-active)': dragging === 'horizontal' }"
      :style="{
        width: `${horizontalThumb.size}px`,
        transform: `translateX(${horizontalThumb.offset}px)`,
      }"
      @pointerdown="startDrag('horizontal', $event)"
    />
  </div>
</template>
