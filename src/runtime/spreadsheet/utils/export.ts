import { utils, write } from 'xlsx'

import type { SpreadsheetField, SpreadsheetFieldOptions, SpreadsheetRowIssue } from '../types'
import { toSpreadsheetOption } from './options'

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'

function toBlob(sheets: readonly { name: string; rows: readonly (readonly unknown[])[] }[]) {
  const workbook = utils.book_new()
  for (const sheet of sheets)
    utils.book_append_sheet(
      workbook,
      utils.aoa_to_sheet(sheet.rows.map((row) => [...row])),
      sheet.name.slice(0, 31),
    )
  const binary: ArrayBuffer = write(workbook, { bookType: 'xlsx', type: 'array' })
  return new Blob([binary], { type: XLSX_TYPE })
}

/**
 * The rows as they are in the file, edits included, with an extra column listing their issues, so
 * they can be fixed and imported again.
 */
export function createSpreadsheetIssuesWorkbook(params: {
  headers: readonly string[]
  rows: readonly { cells: readonly string[]; issues: readonly SpreadsheetRowIssue[] }[]
  issuesHeader: string
  labels: ReadonlyMap<string, string>
}) {
  return toBlob([
    {
      name: 'Rows',
      rows: [
        [...params.headers, params.issuesHeader],
        ...params.rows.map((row) => [
          ...row.cells,
          row.issues
            .map((issue) =>
              issue.field
                ? `${params.labels.get(issue.field) ?? issue.field}: ${issue.message}`
                : issue.message,
            )
            .join('\n'),
        ]),
      ],
    },
  ])
}

/**
 * The file to fill in: one column per field that reads its own column, named by its first declared
 * header, and a sheet describing each column and its allowed values (for options depending on the
 * row, every value an empty row gets).
 */
export function createSpreadsheetTemplateWorkbook(params: {
  fields: readonly SpreadsheetField[]
  options: ReadonlyMap<string, SpreadsheetFieldOptions>
  sheetName: string
  guideName: string
  guideHeaders: readonly [column: string, required: string, allowed: string, description: string]
  yes: string
}) {
  const fields = params.fields.filter((field) => !field.select?.from)
  return toBlob([
    {
      name: params.sheetName,
      rows: [fields.map((field) => field.name), fields.map((field) => field.example)],
    },
    {
      name: params.guideName,
      rows: [
        [...params.guideHeaders],
        ...fields.map((field) => [
          field.name,
          field.required ? params.yes : '',
          guideAllowed(
            field.select?.rowOptions
              ? // Options that depend on the row: an empty row gives every one the column accepts.
                field.select.rowOptions.resolve({}).map(toSpreadsheetOption)
              : (params.options.get(field.path)?.options ?? []),
          ),
          field.description,
        ]),
      ],
    },
  ])
}

const GUIDE_OPTION_LIMIT = 50

/** The allowed values a guide row lists: the first 50, then « … » when the column accepts more. */
function guideAllowed(options: readonly { label: string }[]) {
  const labels = options.slice(0, GUIDE_OPTION_LIMIT).map((option) => option.label)
  return options.length > GUIDE_OPTION_LIMIT ? `${labels.join(', ')}, …` : labels.join(', ')
}
