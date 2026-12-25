<script setup lang="ts">
import UButton from '@nuxt/ui/components/Button.vue'
import UIcon from '@nuxt/ui/components/Icon.vue'
import { useScrollShadow } from '@nuxt/ui/composables/useScrollShadow'
import { useElementSize, useResizeObserver } from '@vueuse/core'
import { computed, defineAsyncComponent, ref } from 'vue'

import { useResolvedFieldProps } from '../../composables/use-field-control'
import type { FormField, FormObject } from '../../types'
import { isRecord } from '../../utils/path'
import { isNumber, isString } from '../../utils/predicate'
import { resolveFormText } from '../../utils/text'
import { mergeFormUiClass } from '../../utils/ui'
import { useFormArrayItems } from '../array-list/use-array-items'
import ArrayTableCell from './array-table-cell.vue'
import type { FormArrayTableField } from './types'

const DEFAULT_COLUMN_MIN_WIDTH = '140px'
const ACTION_BUTTON_WIDTH = 24
const ACTIONS_CELL_INSET = 14

const props = defineProps<{
  field: FormArrayTableField
  path: readonly string[]
}>()

const fieldProps = useResolvedFieldProps(
  () => props.field,
  () => props.path,
)

const VueDraggable = defineAsyncComponent(async () => {
  const { VueDraggable: draggableComponent } = await import('vue-draggable-plus')
  return draggableComponent
})

const {
  addItem,
  addItemLabel,
  canAdd,
  canDelete,
  customActionVisible,
  deleteItemIcon,
  description,
  emptyLabel,
  formUi,
  hasCustomActions,
  isDraggable,
  itemPath,
  itemRenderKey,
  items,
  removeItem,
  removeItemLabel,
  runCustomAction,
  t,
  title,
  updateItems,
} = useFormArrayItems(
  () => props.field,
  () => props.path,
)
const viewportRef = ref<HTMLElement | null>(null)
const viewportShadow = useScrollShadow(viewportRef, { orientation: 'horizontal', size: 20 })
const { width: viewportWidth } = useElementSize(viewportRef)
const tableRef = ref<HTMLElement | null>(null)
const headRowRef = ref<HTMLElement | null>(null)
const { width: tableWidth } = useElementSize(tableRef)
/** The actions column only casts its side shadow when there is something under it to scroll. */
const overflowing = computed(() => tableWidth.value > viewportWidth.value + 1)
const handleStart = computed(() => isDraggable.value && fieldProps.value.handle === 'start')
const stickyStart = computed(() => Math.max(0, Math.trunc(fieldProps.value.stickyStart ?? 0)))
/** Left offset of each pinned leading column, measured from the header row. */
const stickyLefts = ref<number[]>([])
useResizeObserver(headRowRef, measureSticky)
const ui = computed(() => formUi.ui.value.arrayTable?.ui)
const emptyDescription = computed(() => resolveFormText(props.field.emptyDescription))
const columns = computed(() =>
  props.field.fields.filter((field) => field.type !== 'hidden' && field.ignore !== true),
)
const minWidth = computed(() =>
  isNumber(fieldProps.value.minWidth)
    ? `${fieldProps.value.minWidth}px`
    : fieldProps.value.minWidth,
)
const dragItems = computed<FormObject[]>({
  get: () => [...items.value],
  set: updateItems,
})
const showActionsColumn = computed<boolean>(() =>
  items.value.some(
    (_item, index) =>
      (isDraggable.value && !handleStart.value) || canDelete(index) || hasCustomActions(index),
  ),
)
const columnSpan = computed(
  () => columns.value.length + Number(handleStart.value) + Number(showActionsColumn.value),
)
/** Keeps the empty state and the add button in view when the table is wider than its frame. */
const pinnedStyle = computed(() =>
  viewportWidth.value > 0 ? { width: `${viewportWidth.value}px` } : undefined,
)
/** Room for the most buttons a row shows, so a fixed table layout never clips them. */
const actionsStyle = computed(() => {
  const buttons = Math.max(0, ...items.value.map((_item, index) => rowActionCount(index)))
  return buttons ? { width: `${buttons * ACTION_BUTTON_WIDTH + ACTIONS_CELL_INSET}px` } : undefined
})

function rowActionCount(index: number) {
  const custom = (props.field.actions?.custom ?? []).filter((_action, actionIndex) =>
    customActionVisible(index, actionIndex),
  )
  return Number(isDraggable.value && !handleStart.value) + Number(canDelete(index)) + custom.length
}

function measureSticky() {
  const cells = headRowRef.value ? [...headRowRef.value.children] : []
  const lefts: number[] = []
  let left = 0
  for (const cell of cells.slice(0, stickyStart.value)) {
    lefts.push(left)
    left += cell.getBoundingClientRect().width
  }
  stickyLefts.value = lefts
}

function stickyStyle(position: number) {
  const left = stickyLefts.value[position]
  return position < stickyStart.value && left !== undefined
    ? { position: 'sticky' as const, left: `${left}px`, zIndex: 1 }
    : undefined
}

function stickyClass(position: number) {
  return position < stickyStart.value ? mergeFormUiClass('bg-default', ui.value?.stickyCell) : ''
}

/** Position of a field column among all columns, the handle column counted. */
function columnPosition(index: number) {
  return index + Number(handleStart.value)
}

function columnStyle(field: FormField) {
  const layout = Object.getOwnPropertyDescriptor(field, 'layout')?.value
  const width = isRecord(layout) ? layout.width : undefined
  let resolved: string | undefined
  if (isNumber(width)) {
    resolved = `${width}px`
  } else if (isString(width)) {
    resolved = width
  }
  return { minWidth: resolved ?? DEFAULT_COLUMN_MIN_WIDTH, width: resolved }
}

function fieldLabel(field: FormField) {
  return 'label' in field ? (resolveFormText(field.label) ?? field.key) : field.key
}
</script>

<template>
  <section :class="mergeFormUiClass('grid gap-3', ui?.root)">
    <div v-if="title || description" :class="mergeFormUiClass('grid gap-1', ui?.header)">
      <h3 v-if="title" :class="mergeFormUiClass('text-sm font-medium text-highlighted', ui?.title)">
        {{ title }}
      </h3>
      <p v-if="description" :class="mergeFormUiClass('text-sm text-muted', ui?.description)">
        {{ description }}
      </p>
    </div>
    <div
      :class="
        mergeFormUiClass(
          'w-full overflow-hidden rounded-lg border border-default bg-default',
          ui?.frame,
        )
      "
    >
      <div
        ref="viewportRef"
        :class="mergeFormUiClass('w-full overflow-x-auto', ui?.viewport)"
        :style="viewportShadow.style.value"
      >
        <table
          ref="tableRef"
          :class="mergeFormUiClass('w-full table-auto border-collapse text-sm', ui?.table)"
          :style="{ minWidth }"
        >
          <thead :class="mergeFormUiClass('bg-elevated/70 text-left text-muted', ui?.head)">
            <tr ref="headRowRef" :class="ui?.headerRow">
              <th
                v-if="handleStart"
                scope="col"
                :style="stickyStyle(0)"
                :class="
                  mergeFormUiClass(
                    'w-px border-b border-r border-default px-1.5 py-2',
                    stickyClass(0),
                    ui?.handleHeader,
                  )
                "
              >
                <span class="sr-only">{{ t('form.fields.array.dragItem') }}</span>
              </th>
              <th
                v-for="(column, index) in columns"
                :key="column.key"
                scope="col"
                :style="{ ...columnStyle(column), ...stickyStyle(columnPosition(index)) }"
                :class="
                  mergeFormUiClass(
                    'border-b border-r border-default px-4 py-2 font-medium last:border-r-0',
                    stickyClass(columnPosition(index)),
                    ui?.headerCell,
                  )
                "
              >
                {{ fieldLabel(column) }}
              </th>
              <th
                v-if="showActionsColumn"
                scope="col"
                :style="actionsStyle"
                :class="
                  mergeFormUiClass(
                    'sticky right-0 w-px border-b border-l border-default bg-elevated px-1.5 py-2',
                    overflowing ? 'shadow-[-8px_0_12px_-10px_rgba(0,0,0,0.45)]' : undefined,
                    ui?.actionsHeader,
                  )
                "
              />
            </tr>
          </thead>
          <component
            :is="isDraggable ? VueDraggable : 'tbody'"
            v-model="dragItems"
            :tag="isDraggable ? 'tbody' : undefined"
            :class="ui?.body"
            handle=".array-table-drag-handle"
            :animation="150"
          >
            <tr
              v-for="(item, index) in items"
              :key="itemRenderKey(item, index)"
              :class="
                mergeFormUiClass(
                  'align-middle transition-colors hover:bg-elevated/35 [&>*]:border-b [&>*]:border-default [&:last-child>*]:border-b-0',
                  ui?.row,
                )
              "
            >
              <td
                v-if="handleStart"
                :style="stickyStyle(0)"
                :class="
                  mergeFormUiClass(
                    'w-px border-r border-default p-1.5',
                    stickyClass(0),
                    ui?.handleCell,
                  )
                "
              >
                <UButton
                  icon="i-lucide-grip-vertical"
                  color="neutral"
                  variant="ghost"
                  size="xs"
                  :class="
                    mergeFormUiClass(
                      'array-table-drag-handle cursor-grab active:cursor-grabbing',
                      ui?.action,
                    )
                  "
                  :aria-label="t('form.fields.array.dragItem')"
                />
              </td>
              <td
                v-for="(column, columnIndex) in columns"
                :key="column.key"
                :style="stickyStyle(columnPosition(columnIndex))"
                :class="
                  mergeFormUiClass(
                    'border-r border-default p-1.5 last:border-r-0',
                    stickyClass(columnPosition(columnIndex)),
                    ui?.cell,
                  )
                "
              >
                <ArrayTableCell :field="column" :item-path="itemPath(index)" />
              </td>
              <td
                v-if="showActionsColumn"
                :class="
                  mergeFormUiClass(
                    'sticky right-0 whitespace-nowrap border-l border-default bg-default px-1.5 py-1.5 text-right',
                    overflowing ? 'shadow-[-8px_0_12px_-10px_rgba(0,0,0,0.45)]' : undefined,
                    ui?.actionsCell,
                  )
                "
              >
                <UButton
                  v-if="isDraggable && !handleStart"
                  icon="i-lucide-grip-vertical"
                  color="neutral"
                  variant="ghost"
                  size="xs"
                  :class="
                    mergeFormUiClass(
                      'array-table-drag-handle cursor-grab active:cursor-grabbing',
                      ui?.action,
                    )
                  "
                  :aria-label="t('form.fields.array.dragItem')"
                />
                <UButton
                  v-if="canDelete(index)"
                  :icon="deleteItemIcon"
                  color="neutral"
                  variant="ghost"
                  size="xs"
                  :class="ui?.action"
                  :aria-label="removeItemLabel(item, index)"
                  @click="removeItem(index)"
                />
                <UButton
                  v-for="(action, actionIndex) in field.actions?.custom ?? []"
                  v-show="customActionVisible(index, actionIndex)"
                  :key="actionIndex"
                  :icon="action.icon"
                  color="neutral"
                  variant="ghost"
                  size="xs"
                  :class="ui?.action"
                  @click="runCustomAction(index, actionIndex)"
                >
                  {{ resolveFormText(action.label) }}
                </UButton>
              </td>
            </tr>
            <tr v-if="items.length === 0">
              <td :colspan="columnSpan" class="p-0">
                <div
                  :class="
                    mergeFormUiClass(
                      'sticky left-0 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 px-3 py-10 text-center text-muted',
                      ui?.empty,
                    )
                  "
                  :style="pinnedStyle"
                  data-form-array-empty=""
                >
                  <UIcon
                    v-if="field.emptyIcon"
                    :name="field.emptyIcon"
                    :class="mergeFormUiClass('size-5 shrink-0', ui?.emptyIcon)"
                    aria-hidden="true"
                  />
                  <div :class="mergeFormUiClass('min-w-0', ui?.emptyText)">
                    <p :class="mergeFormUiClass('m-0', ui?.emptyTitle)">{{ emptyLabel }}</p>
                    <p
                      v-if="emptyDescription"
                      :class="mergeFormUiClass('m-0 text-sm text-dimmed', ui?.emptyDescription)"
                    >
                      {{ emptyDescription }}
                    </p>
                  </div>
                  <!-- Empty, the next step sits in the empty state itself, not under it. -->
                  <UButton
                    v-if="canAdd"
                    icon="i-lucide-plus"
                    color="neutral"
                    variant="outline"
                    size="sm"
                    :label="addItemLabel"
                    :class="ui?.emptyAdd"
                    :data-form-array-add="path.join('.')"
                    @click="addItem()"
                  />
                </div>
              </td>
            </tr>
          </component>
          <tfoot v-if="canAdd && items.length > 0">
            <tr>
              <td
                :colspan="columnSpan"
                :class="mergeFormUiClass('border-t border-default p-0', ui?.addCell)"
              >
                <div class="sticky left-0 p-1.5" :style="pinnedStyle">
                  <button
                    type="button"
                    :class="
                      mergeFormUiClass(
                        'flex w-full items-center justify-center gap-2 rounded-md border border-dashed border-default px-3 py-2 text-sm text-muted transition-colors hover:border-inverted/40 hover:bg-elevated/50 hover:text-default focus-visible:outline-2 focus-visible:outline-primary',
                        ui?.add,
                      )
                    "
                    :data-form-array-add="path.join('.')"
                    @click="addItem()"
                  >
                    <UIcon name="i-lucide-plus" class="size-4" aria-hidden="true" />
                    <span>{{ addItemLabel }}</span>
                  </button>
                </div>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  </section>
</template>
