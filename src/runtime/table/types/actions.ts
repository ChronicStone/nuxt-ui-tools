import type { DropdownMenuItem } from '@nuxt/ui/components/DropdownMenu.vue'

import type { TableRemoteSourceRequest } from './source'
import type { TableRowCountFlags } from './state'
import type { TableApi } from './table-api'
import type {
  GenericObject,
  MaybePromise,
  TableLayout,
  TableRowRenderParams,
  TableTextValue,
} from './utils'

export interface TableActionContext<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TPageContext extends GenericObject = GenericObject,
> {
  selectedRows: TRow[]
  /** `selection` targets the checked rows; `all` targets every row matching the current query. */
  scope: 'selection' | 'all'
  /**
   * Rows matching the current query when counted: the total, or with a `capped` or `estimated`
   * count a floor or an estimate (see `matchingCountFlags`).
   */
  matchingCount: number | null
  /** How `matchingCount` was counted; pass it to `formatRowCount` to show `10,000+` or `~10,000`. */
  matchingCountFlags: TableRowCountFlags
  context: TContext
  pageContext: TPageContext
  request: TableRemoteSourceRequest<TRow>
}

export interface TableToolbarAction<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TPageContext extends GenericObject = GenericObject,
> extends Omit<DropdownMenuItem, 'children' | 'disabled' | 'loading' | 'label' | 'onSelect'> {
  key: string
  label?: TableTextValue
  condition?: boolean | ((context: TContext) => boolean)
  /**
   * Hides the action for the current selection, for an action that does not apply to it (unlike
   * `disabled`, which shows it greyed out). Re-resolved whenever the selection changes.
   */
  hidden?: boolean | ((context: TableActionContext<TRow, TContext, TPageContext>) => boolean)
  disabled?: boolean | ((context: TableActionContext<TRow, TContext, TPageContext>) => boolean)
  /**
   * Why the action is disabled. The mobile actions sheet shows it under the label while the action
   * is disabled, in place of `description`.
   */
  disabledReason?:
    | TableTextValue
    | ((context: TableActionContext<TRow, TContext, TPageContext>) => TableTextValue | undefined)
  loading?: boolean | ((context: TableActionContext<TRow, TContext, TPageContext>) => boolean)
  /**
   * Runs the action. Returning `false` or `{ success: false }` marks the run as failed without
   * throwing, like a form submit handler: the selection is kept and `execute()` resolves `false`.
   * A rejection also keeps the selection and propagates to the caller.
   */
  action?: (context: TableActionContext<TRow, TContext, TPageContext>) => MaybePromise<unknown>
}

export interface TableBulkAction<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TPageContext extends GenericObject = GenericObject,
> extends TableToolbarAction<TRow, TContext, TPageContext> {
  requiresSelection?: boolean
  /** When the selection clears: before the action runs, after it succeeds, or never. */
  selectionClear?: 'trigger' | 'success' | 'never'
}

/** Runtime state exposed for a configured toolbar or bulk action. */
export interface TableActionState {
  visible: boolean
  disabled: boolean
  /** The resolved `disabledReason` while the action is disabled. */
  disabledReason?: string
  loading: boolean
  running: boolean
}

/**
 * Headless action data for custom table toolbars.
 *
 * The action definition remains available alongside resolved state so a custom
 * renderer can keep package behavior while owning the actual button markup.
 */
export interface TableActionSlotProps<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TPageContext extends GenericObject = GenericObject,
> {
  definition:
    | TableBulkAction<TRow, TContext, TPageContext>
    | TableToolbarAction<TRow, TContext, TPageContext>
  state: TableActionState
  running: boolean
  selection: TableApi['selection']
  /** Runs the action and resolves `true` when it ran and succeeded. */
  execute: () => Promise<boolean>
}

export interface TableRowActionContext<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TPageContext extends GenericObject = GenericObject,
> extends TableRowRenderParams<TRow, TContext, TPageContext> {
  layout: TableLayout
}

export interface TableRowAction<
  TRow extends GenericObject = GenericObject,
  TContext extends GenericObject = GenericObject,
  TPageContext extends GenericObject = GenericObject,
> extends Omit<DropdownMenuItem, 'children' | 'disabled' | 'loading' | 'label' | 'onSelect'> {
  key: string
  label?: TableTextValue
  /**
   * Actions sharing a group render together, separated from the other groups by a divider.
   * Groups follow the order of their first visible action; actions without a group share one.
   */
  group?: string
  condition?: boolean | ((context: TableRowActionContext<TRow, TContext, TPageContext>) => boolean)
  disabled?: boolean | ((context: TableRowActionContext<TRow, TContext, TPageContext>) => boolean)
  loading?: boolean | ((context: TableRowActionContext<TRow, TContext, TPageContext>) => boolean)
  children?: TableRowAction<TRow, TContext, TPageContext>[]
  action?: (context: TableRowActionContext<TRow, TContext, TPageContext>) => MaybePromise<unknown>
}
