import { isArray, isNumber, isObject, isString } from '../../shared/utils/predicate'
import type {
  TableExternalState,
  TableFacetResult,
  TableOffsetPageResult,
  TableSourceExecutionResult,
} from '../types'
import { isTableCursorPageResult } from './pagination'
import { exactTableCountState, readTableCountState } from './row-count'

/** One page of any source, offset or cursor, with the cursor of the page that follows. */
export function readTableSourcePage<TValue>(
  result: TValue,
): TableExternalState & { nextCursor: string | null } {
  if (!isTableCursorPageResult(result)) {
    return { ...normalizeExternalState(result), nextCursor: null }
  }
  const { nextCursor } = result.pageInfo
  return {
    ...readTableCountState(result.pageInfo),
    hasNextPage: nextCursor !== null && nextCursor !== undefined,
    nextCursor: nextCursor ?? null,
    rows: result.rows,
  }
}

/** Reads any result a source may return (rows, `{ rows, rowCount }`, an offset page) into one shape. */
export function normalizeExternalState<TValue>(result: TValue): TableExternalState {
  if (isArray(result)) return { ...exactTableCountState(result.length), rows: result }
  // Page info first: it says how the server counted, even when a root `rowCount` comes along.
  if (isTableOffsetPageResult(result)) {
    return { ...readTableCountState(result.pageInfo), rows: result.rows }
  }
  if (isTableExternalState(result)) {
    return { ...exactTableCountState(result.rowCount), rows: result.rows }
  }

  return { ...exactTableCountState(0), rows: [] }
}

export function extractEmbeddedFacets<TValue>(
  result: TValue,
): TableFacetResult<string>[] | undefined {
  if (!isObject(result) || !('facets' in result)) {
    return undefined
  }

  const { facets } = result
  if (!isArray(facets)) {
    return undefined
  }

  return facets.filter(isTableFacetResult)
}

/** A `{ rows, rowCount }` result of a source that counted every row. */
function isTableExternalState<TValue>(value: TValue): value is TValue & TableSourceExecutionResult {
  if (!isObject(value)) {
    return false
  }
  if (!('rows' in value) || !('rowCount' in value)) {
    return false
  }

  return isArray(value.rows) && isNumber(value.rowCount)
}

function isTableOffsetPageResult<TValue>(value: TValue): value is TValue & TableOffsetPageResult {
  if (!isObject(value) || !('rows' in value) || !('pageInfo' in value)) {
    return false
  }
  if (!isArray(value.rows) || !isObject(value.pageInfo)) {
    return false
  }
  if (!('mode' in value.pageInfo) || value.pageInfo.mode !== 'offset') {
    return false
  }
  if (!('rowCount' in value.pageInfo)) {
    return false
  }

  // `count: 'none'` pages carry a `null` row count.
  return isNumber(value.pageInfo.rowCount) || value.pageInfo.rowCount === null
}

function isTableFacetResult<TValue>(value: TValue): value is TValue & TableFacetResult<string> {
  return (
    isObject(value) &&
    'key' in value &&
    isStringKey(value.key) &&
    'options' in value &&
    isArray(value.options)
  )
}

function isStringKey<TValue>(value: TValue): value is TValue & string {
  return isString(value)
}
