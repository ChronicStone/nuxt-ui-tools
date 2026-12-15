import { isArray, isObject } from '../../shared/utils/predicate'
import type {
  GenericObject,
  TableCursorPageResult,
  TableExternalState,
  TableSchemaView,
} from '../types'
import { readTableCountState } from './row-count'
import { resolveTableRowId } from './rows'

export function isTableCursorPageResult<TValue>(
  value: TValue,
): value is TValue & TableCursorPageResult {
  if (!isObject(value)) {
    return false
  }
  if (!('rows' in value) || !('pageInfo' in value)) {
    return false
  }
  if (!isArray(value.rows) || !isObject(value.pageInfo)) {
    return false
  }
  if (!('mode' in value.pageInfo)) {
    return false
  }

  return value.pageInfo.mode === 'cursor'
}

export function flattenTableCursorPages(options: {
  pages: readonly unknown[]
  rowKey: TableSchemaView['rowKey']
}): TableExternalState {
  const rows = new Map<string, GenericObject>()
  // The last page's count: the most recent the server reported.
  let count = readTableCountState(null)

  for (const page of options.pages) {
    if (!isTableCursorPageResult(page)) {
      continue
    }

    for (const [index, row] of page.rows.entries()) {
      rows.set(resolveTableRowId({ index, row, rowKey: options.rowKey }), row)
    }

    count = readTableCountState(page.pageInfo)
  }

  // Cursor pages say what follows through `nextCursor`, which the infinite query reads.
  return { ...count, hasNextPage: null, rows: [...rows.values()] }
}
