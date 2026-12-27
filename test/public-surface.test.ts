import { readFileSync } from 'node:fs'

import { describe, expect, it } from 'vitest'

function readRepositoryFile(path: string) {
  return readFileSync(new URL(`../${path}`, import.meta.url), 'utf-8')
}

describe('public package surface', () => {
  it('exports every release-ready runtime domain', () => {
    const packageManifest = readRepositoryFile('package.json')

    for (const domain of [
      'file-preview',
      'form',
      'i18n',
      'query-prefetch',
      'query-state',
      'shared',
      'spreadsheet',
      'table',
    ]) {
      expect(packageManifest).toContain(`"./${domain}"`)
    }
  })

  it('registers the spreadsheet import entry points with Nuxt', () => {
    const moduleSource = readRepositoryFile('src/module.ts')
    const importsSource = readRepositoryFile('src/imports.ts')
    const componentsSource = readRepositoryFile('src/components.ts')

    expect(moduleSource).not.toContain("alias['#ui-tools']")
    expect(moduleSource).toContain("'spreadsheet'")
    expect(importsSource).toContain("{ from: 'spreadsheet', name: 'defineSpreadsheetSchema' }")
    expect(importsSource).toContain("{ from: 'spreadsheet', name: 'useSpreadsheetImport' }")
    expect(componentsSource).toContain('SpreadsheetImport')
  })

  it('keeps useForm as the only public form controller', () => {
    const importsSource = readRepositoryFile('src/imports.ts')
    const formEntry = readRepositoryFile('src/runtime/form/index.ts')

    expect(importsSource).toContain("{ from: 'form', name: 'useForm' }")
    expect(importsSource).not.toContain('useFormSubmit')
    expect(formEntry).not.toContain('useFormSubmit')
  })

  it('auto-imports the table source inference helper', () => {
    const importsSource = readRepositoryFile('src/imports.ts')
    const tableUtilsEntry = readRepositoryFile('src/runtime/table/utils/index.ts')

    expect(importsSource).toContain("{ from: 'table', name: 'tableSource' }")
    expect(tableUtilsEntry).toContain('tableSource')
  })

  it('registers the view toggle as a granular table part', () => {
    const componentsSource = readRepositoryFile('src/components.ts')
    const part = readRepositoryFile(
      'src/runtime/table/components/data-list/data-list-view-toggle.vue',
    )

    expect(componentsSource).toContain("'ViewToggle'")
    expect(part).toContain('rowSummary')
  })

  it('registers the board as a part, and loads its drag library on demand', () => {
    const renderer = readRepositoryFile('src/runtime/table/components/board/board-renderer.vue')

    expect(readRepositoryFile('src/components.ts')).toContain("'Board'")
    expect(renderer).toContain("import('./board-drag')")
    expect(renderer).not.toContain('@atlaskit')
  })
})
