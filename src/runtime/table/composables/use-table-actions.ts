import { computed, ref } from 'vue'
import type { ComputedRef } from 'vue'

import { isRecord } from '../../shared/utils/path'
import { isFunction } from '../../shared/utils/predicate'
import type {
  TableActionSlotProps,
  TableActionState,
  TableActionContext,
  TableSchemaView,
  GenericObject,
  TableApi,
  TableRuntimeRecord,
  TableTextValue,
} from '../types'
import { resolveTableActionDefinitions, resolveTableActionLabel } from '../utils/actions'
import { resolveTableRowCountFlags } from '../utils/row-count'
import type { UseTableDataReturn } from './use-table-data'
import type { useTableSelection } from './use-table-selection'

type TableActionDefinition =
  | NonNullable<TableSchemaView['actions']>[number]
  | NonNullable<TableSchemaView['toolbarActions']>[number]

export interface TableActionController extends TableActionSlotProps<
  GenericObject,
  TableRuntimeRecord,
  TableRuntimeRecord
> {
  definition: TableActionDefinition
}

export interface UseTableActionsParams {
  schema: ComputedRef<TableSchemaView>
  queryContent: UseTableDataReturn
  selection: ReturnType<typeof useTableSelection>
  tableApi: { value: { selection: TableApi['selection'] } | null }
}

/** Owns normalized bulk/toolbar action state and execution for a table. */
export function useTableActions(options: UseTableActionsParams) {
  const runningKeys = ref<string[]>([])
  const tableApi = options.tableApi.value
  if (!tableApi) {
    throw new Error('Table API is not ready')
  }
  const selectionApi = tableApi.selection

  const resolvedDefinitions = computed(() => resolveTableActionDefinitions(options.schema.value))
  const bulkDefinitions = computed<TableActionDefinition[]>(
    () => resolvedDefinitions.value.bulkActions,
  )
  const toolbarDefinitions = computed<TableActionDefinition[]>(
    () => resolvedDefinitions.value.toolbarActions,
  )
  const definitions = computed<TableActionDefinition[]>(() => [
    ...bulkDefinitions.value,
    ...toolbarDefinitions.value,
  ])

  const context = computed<
    TableActionContext<GenericObject, TableRuntimeRecord, TableRuntimeRecord>
  >(() => ({
    context: toPlainRecord(options.queryContent.contextData.value),
    matchingCount: options.queryContent.data.value.rowCount ?? null,
    matchingCountFlags: resolveTableRowCountFlags(options.queryContent.data.value),
    pageContext: toPlainRecord(options.queryContent.pageContextData.value),
    request: options.queryContent.sourceRequest.value,
    scope: options.selection.bulkScope.value,
    selectedRows: options.selection.selectedRows.value,
  }))

  function isRunning(key: string) {
    return runningKeys.value.includes(key)
  }

  function resolveState(definition: TableActionDefinition): TableActionState {
    const actionContext = context.value
    const condition =
      resolveCondition(definition.condition, actionContext.context) &&
      !resolveFlag(definition.hidden, actionContext)
    const disabled = resolveFlag(definition.disabled, actionContext)
    const loading = resolveFlag(definition.loading, actionContext)
    const requiresSelection = 'requiresSelection' in definition && definition.requiresSelection
    const state: TableActionState = {
      disabled: disabled || Boolean(requiresSelection && !actionContext.selectedRows.length),
      loading,
      running: isRunning(definition.key),
      visible: condition,
    }
    const reason = disabled ? resolveReason(definition.disabledReason, actionContext) : undefined
    if (reason) state.disabledReason = reason

    return state
  }

  async function execute(definition: TableActionDefinition) {
    const state = resolveState(definition)
    if (!state.visible || state.disabled || state.loading || state.running) {
      return false
    }
    if (!definition.action) {
      return false
    }

    const actionContext = context.value
    runningKeys.value = [...runningKeys.value, definition.key]
    const selectionClear =
      'selectionClear' in definition ? (definition.selectionClear ?? 'never') : 'never'
    if (selectionClear === 'trigger') {
      selectionApi.clear()
    }
    try {
      const result = await definition.action(actionContext)
      if (isFailedActionResult(result)) {
        return false
      }
      if (selectionClear === 'success') {
        selectionApi.clear()
      }
      return true
    } finally {
      runningKeys.value = runningKeys.value.filter((key) => key !== definition.key)
    }
  }

  function resolveControllers(actionDefinitions: TableActionDefinition[]) {
    return actionDefinitions.flatMap((definition) => {
      const state = resolveState(definition)
      if (!state.visible) {
        return []
      }

      return [
        {
          definition,
          execute: () => execute(definition),
          running: state.running,
          selection: selectionApi,
          state,
        },
      ]
    })
  }

  const bulkActions = computed<TableActionController[]>(() =>
    resolveControllers(bulkDefinitions.value),
  )
  const toolbarActions = computed<TableActionController[]>(() =>
    resolveControllers(toolbarDefinitions.value),
  )
  const actions = computed<TableActionController[]>(() => [
    ...bulkActions.value,
    ...toolbarActions.value,
  ])

  return {
    actions,
    bulkActions,
    definitions,
    execute,
    runningKeys,
    toolbarActions,
  }
}

function resolveCondition(value: TableActionDefinition['condition'], context: TableRuntimeRecord) {
  return isBooleanResolver<TableRuntimeRecord>(value) ? value(context) : (value ?? true)
}

type ActionContext = TableActionContext<GenericObject, TableRuntimeRecord, TableRuntimeRecord>
type ReasonResolver = (context: ActionContext) => TableTextValue | undefined

function resolveReason(value: TableActionDefinition['disabledReason'], context: ActionContext) {
  return resolveTableActionLabel(isReasonResolver(value) ? value(context) : value)
}

function isReasonResolver(value: TableActionDefinition['disabledReason']): value is ReasonResolver {
  return isFunction(value)
}

function resolveFlag(
  value:
    | boolean
    | ((
        context: TableActionContext<GenericObject, TableRuntimeRecord, TableRuntimeRecord>,
      ) => boolean)
    | undefined,
  context: TableActionContext<GenericObject, TableRuntimeRecord, TableRuntimeRecord>,
) {
  return isBooleanResolver<typeof context>(value) ? value(context) : (value ?? false)
}

type BooleanResolver<TContext> = boolean | ((context: TContext) => boolean) | undefined

function isBooleanResolver<TContext>(
  value: BooleanResolver<TContext>,
): value is (context: TContext) => boolean {
  return isFunction(value)
}

function isFailedActionResult(result: unknown) {
  return result === false || (isRecord(result) && result.success === false)
}

function toPlainRecord(value: GenericObject): TableRuntimeRecord {
  return Object.fromEntries(Object.entries(value))
}
