## v1.55.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.54.1...v1.55.0)

### 🚀 Enhancements

- **table:** `selection.selectAll` on an option filter puts a « Select all » row above a multiple list. It ticks the options in view, so it follows the search, and unticks them once they all are. « None » stays out of it, and a paged remote list shows it once every page is loaded

## v1.54.1

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.54.0...v1.54.1)

### 🩹 Fixes

- **table:** a filter on the board's `groupBy` field whose `layouts` leave the board out no longer folds its columns there. Its default (« open tickets only ») stays in the table; on the board every column opens and loads its first cards

## v1.54.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.53.0...v1.54.0)

### 🚀 Enhancements

- **table:** `layouts` on a filter names the views that show it (`layouts: ['table']`). Elsewhere it is hidden, does not narrow the rows, and keeps its value for when the reader comes back
- **table:** a board hides the filter on its own `groupBy` field, which its columns already say. The filter still decides which columns start open; `layouts: ['table', 'board']` keeps it on screen
- **table:** on a read-only board, columns the filter leaves out stay as folded strips the reader can open, now that no filter is there to bring them back
- **table:** on a phone, every column has its tab, the board starts on the first one the filter keeps, and looking at another leaves the filter as it is

## v1.53.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.52.0...v1.53.0)

### 🚀 Enhancements

- **table:** a board column without cards outlines the place of one, and `empty` gives it its own words: « No signed contract »
- **table:** it tells cases apart: « No results » when the search or a filter hides the cards, « Drop here » while a card is held over it, a retry when loading failed
- **table:** a board without any card keeps its columns in view and says it once, with a drawing of cards; `empty-board` still replaces it
- **table:** new `#art` slot on `TableEmptyState`

### 🩹 Fixes

- **table:** on a phone, a column that starts folded shows it is loading until its cards were read, instead of calling itself empty
- **table:** a filter on the board's field that resolves to another field counts as hiding cards, so the columns it empties say « No results »

## v1.52.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.51.0...v1.52.0)

### 🚀 Enhancements

- **table:** a third layout, `board` (kanban): one column per value of `groupBy`, one card per record, next to `table` and `grid` in the same schema. Every column runs the table's own source with its own paging and loads ahead of the scroll, so a backend that filters the field needs no change. Columns take a colour, an icon, a `limit` and `collapsed`; cards are described like `table.summary` (`card`) or drawn with `renderItem`
- **table:** `board.onMove` makes cards movable by drag (one card or the selection), from « Move to » in the card's menu and the selection bar, and from the keyboard. Moves are optimistic: the card and both counts change before `onMove` runs; a rejection puts the card back with a retry, `false` or `{ success: false }` puts it back quietly. `canMove` refuses a column, with a reason. `manualOrder` lets cards be arranged by hand
- **table:** `table.board` drives it from the page: `columns`, `move`, `setCollapsed`, `loadMore`. New part `<UiDataListBoard>`, `ui.board`, and the `board` and `empty-board` slots
- **table:** a filter on the board's field keeps the columns it leaves out as folded columns that still take drops, when cards can move; opening one adds its value to the filter
- **table:** when columns run past the edge, the board keeps a horizontal scrollbar in view: drag it, or click beside it to go one screen further, so a mouse without a trackpad reaches every column
- **table:** `prefetchTable` loads the first page of each open column of a board

### 🩹 Fixes

- **table:** on a phone, a row action with `children` opens them inside the sheet; it did nothing before
- **table:** with facets that travel with the rows (`facets: true`), a refetch that changes the counts but not the page on screen updates the counts

### ⚠️ Behaviour changes

- **table:** `TableLayout` and the `layout` that render and action callbacks receive can now be `'board'`
- **table:** new dependency on `@atlaskit/pragmatic-drag-and-drop` (with `-hitbox` and `-auto-scroll`), loaded only by a board whose cards can move

## v1.51.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.50.0...v1.51.0)

### 🚀 Enhancements

- **table:** option filter rows take `editor.row.renderTrailing(entry)`, content between the label and the count (such as an info button). It sits outside the row's label control, so it may be interactive. List presentation only, single and multiple selection

## v1.50.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.49.1...v1.50.0)

### 🚀 Enhancements

- **table:** a search opens every row group that holds a match, folded ones included. Folds made during the search last until it is cleared, which brings back the reader's own (stored) folds

## v1.49.1

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.49.0...v1.49.1)

### 🩹 Fixes

- **dashboard:** a card that fails to load shows one quiet line (« Impossible de charger ces données », icon inline, 13px muted) and a text « Réessayer », instead of a bold title, a sentence and a button. The `dashboard.states.errorDescription` text is gone. New `ui.state` keys `error`, `errorTitle` and `errorRetry`

## v1.49.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.48.2...v1.49.0)

### 🚀 Enhancements

- **form:** `array-table` takes `props.handle: 'start' | 'end'` (default `'end'`): with `'start'` the drag handle gets its own first column, whose header carries a visually hidden « drag item » label, and leaves the actions column. Rows still reorder by that handle
- **form:** `array-table` takes `props.stickyStart: n`: the first `n` columns (the handle column counts) stay in view while the table scrolls sideways, each pinned at the measured width of the columns before it. New ui slots `handleHeader`, `handleCell` and `stickyCell`
- **form:** `actions.deleteItem.icon` changes the remove button icon in `array-table`, `array-list` and `array-collapse` (default `i-lucide-trash-2`)
- **form:** `actions.deleteItem.confirm` (a boolean, or a function of the row's action params) decides whether removing that row asks first. It wins over the field's `confirmDelete`; when `confirmDelete` is text, that text stays the question

### 🩹 Fixes

- **form:** The empty row and the add row of an `array-table` span the handle column too

### ⚠️ Behaviour changes

- **form:** The `array-table` actions column only casts its side shadow while the table is wider than its frame; a table that fits shows no shadow

## v1.48.2

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.48.1...v1.48.2)

### 🩹 Fixes

- **display:** A copy button (a fact with `copy`, a code value, a person's contact) says it copied, where the eye is: for 1.5s its icon turns into a check and « Copié » / « Copied » shows beside it in the success color, and a polite live region reads the same word to assistive technology. No toast. While copied, the button carries `data-copied`

### ⚠️ Behaviour changes

- **display:** The `copyCheck` icon defaults to `i-lucide-check` (was `i-lucide-copy-check`). The copy button passes its attributes (`class`, …) to the button and renders a visually hidden status after it

## v1.48.1

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.48.0...v1.48.1)

### 🩹 Fixes

- **form:** Chip choices (`radio` and `checkbox-group` with `variant: 'chip'`) take a control size like `segmented`: `props.size` (`xs` to `xl`), the form's control size by default, makes each chip exactly as tall as an input of that size (24 / 28 / 32 / 36 / 40px), so chips stay level with the fields of their form. The group and each chip carry `data-size`, so an app that re-heights its inputs gives the chips the same height through `nuxtUiTools.form.chips.ui.chip` (`data-[size=md]:h-…`)
- **form:** Tests: Tab focus that opens « +N », then Enter, keeps the list open

### ⚠️ Behaviour changes

- **form:** Chips are no longer a fixed 30px: at the default `md` control size they are 32px, like the inputs beside them

## v1.48.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.47.1...v1.48.0)

### 🚀 Enhancements

- **form:** New `segmented` field: a few short options side by side in one track, the chosen one raised, writing one value like `radio`. A radio group for assistive technology (one tab stop, arrow keys move and choose, Home and End jump, a disabled option is skipped). `props.width` `fit` (default) or `fill` (equal parts over the field), `props.size` a control size (`xs` to `xl`) that defaults to the form's control size: the track is exactly as tall as an input of that size (Nuxt UI's 24 / 28 / 32 / 36 / 40px) and the items stretch to it, so an app that re-heights its inputs gives the track the same height through `ui.root` (`data-[size=md]:h-…`) and a row stays level to the pixel; options take `label`, `icon`, `disabled`. Styled through `nuxtUiTools.form.segmented.ui` (`root`, `item`, `itemIcon`, `itemLabel`)
- **form:** `radio` and `checkbox-group` take `variant: 'chip'`: each option a 30px chip on one wrapping line. An option's `tone` draws a square mark before its label; a chosen radio chip is raised with a ring, a chosen checkbox chip is tinted and starts with a check. Styled through `nuxtUiTools.form.chips.ui` (`root`, `chip`, `mark`, `check`)
- **form:** `FormOption` takes `tone` (a Nuxt UI color or a registered display tone), read by the chips and the choice cards
- **form:** `tabs` take `variant: 'segmented'` (the switch drawn as a segmented control, a tab holding an error in the error color) and `placement: 'header'`, which puts the switch at the end of the header of the form page section around the field, in the compact `sm` size. Form page sections now offer a header outlet (`[data-form-page-section-outlet]`) inside `sectionActions`; while it holds content, `sectionActions` sits at the end of the row even when an app pins it beside the title with `ms-0`
- **form:** Form page schemas take `asideColumn: { width, mainMin }`: the side column is `width` wide and stands beside the main sections as long as they keep `mainMin`, else it moves under them. The switch follows the widths, so an app no longer styles `[data-form-page-columns]` to move it

### 🩹 Fixes

- **form:** A multiple select never cuts a chosen label: tokens keep their whole text, the ones that do not fit fold into « +N », which may now stand alone, and only a lone choice wider than the control is cut. The « +N » names the hidden choices in a tooltip, one per line, instead of a `title` attribute
- **form:** One chosen choice always shows in a multiple select, cut with an ellipsis only when it alone is wider than the control
- **form:** « +N » is a button: a tap or click toggles the list of hidden choices, keyboard focus shows it, Enter or Space opens it, Escape closes it, and its name reads « +N: a, b »
- **form:** The segmented control and the chip groups are named by their field label (`aria-labelledby`), described by its hint, help and error (`aria-describedby`) and carry `aria-invalid`, like the other fields
- **form:** In a right-to-left page the arrow keys of the segmented control and the chip groups follow the reading direction
- **form:** Segmented `tabs` link each tab to its panel (`aria-controls`, `role="tabpanel"`, `aria-labelledby`)

### ⚠️ Behaviour changes

- **form:** The `sectionActions` element of a form page section is always rendered (it holds the header outlet), empty when the section has no status, reset button or actions
- **form:** `[data-form-option-token-more]` no longer carries a `title`; read the hidden choices from the tooltip

## v1.47.1

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.47.0...v1.47.1)

### 🩹 Fixes

- **table:** The date filter behaves like the other filters: « Effacer » sits in the header (dimmed while nothing is set), and Effacer / Appliquer show at the bottom only when `behavior.commitMode` is `'manual'`. In the default auto mode a shortcut or a picked day applies at once, as before 1.47.0
- **table:** The calendar column is 18rem and the calendars drop their year arrows, so the month name is never cut (« décembre 2026 », not « décemb… »), both days of the range field fit, and the three single-date shortcuts stay on one line
- **table:** The range field has no leading icon, so `jj / mm / aaaa → jj / mm / aaaa` fits in its column
- **table:** The shortcut column's divider runs to the bottom of the popover

## v1.47.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.46.0...v1.47.0)

### 🚀 Enhancements

- **table:** The date filter popover is rebuilt as two lean variants. The operator is picked in the step before; the header reads « label · operator » (« Date de facture entre »), and the operator word, or the ← before it, goes back to that step
- **table:** Range (`between`): the shortcuts stand in one column beside a single month, above which one field holds both days (`01/11/2026 → 30/11/2026`, Nuxt UI `UInputDate` in range mode). `presetsPlacement: 'top'` turns the shortcuts into chips above the field
- **table:** Single date (`is`, `isNot`, `before`, `after`): a 17rem popover with the field, the shortcuts as chips, and the calendar
- **table:** Effacer / Appliquer always close the popover, whatever the commit mode; the clear button reads « Effacer » (one filter), not « Tout effacer », unless `actions.clear` says otherwise
- **table:** On a phone the shortcuts become one row of chips that scrolls sideways, the buttons run full width, and the popover never grows past the room under (or over) its tag: the middle scrolls
- **table:** A range tag reads as short as the range allows: a whole month « nov. 2026 », a whole year « 2025 », « 1 – 16 déc. 2026 », « 17 nov. – 16 déc. 2026 »; a range open on one side « à partir du 1 déc. 2026 » / « jusqu’au 30 nov. 2026 » (new messages `table.filters.date.from` / `until`). A `preview.rangeFormatter` still wins

### ⚠️ Behaviour changes

- **table:** `editor.scalar.display` defaults to `'input-calendar'` (was `'calendar'`)
- **table:** The default range summary changed from « a - b » to the forms above
- **table:** The « Filtre » picker sizes its popover to the date editor instead of the fixed editor width

## v1.46.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.45.0...v1.46.0)

### 🚀 Enhancements

- **form:** Tree and tree-select rows read like a file tree: the disclosure chevron comes first (an empty slot of the same size on a leaf, so labels line up), and the nested guide lines fall under the chevrons. A hierarchy option takes `icon`, drawn before its label. Long labels wrap instead of being cut
- **form:** A single-choice tree has no radio any more: the row is the target, the chosen row is tinted and ends with a check. `selection-radio` is removed, so `ui.tree.selectionControl` now styles only the checkboxes of a multiple tree. `ui.tree.linkTrailingIcon` styles the chevron

### 🩹 Fixes

- **form:** A disabled option in a tree can no longer be picked, by click or keyboard
- **form:** Enter and Space on a focused tree row pick it (or tick it in a multiple tree), like a click

## v1.45.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.44.0...v1.45.0)

### 🚀 Enhancements

- **form:** An empty array table puts its next step inside the empty state: the add button sits beside the empty label instead of under the table, and returns under the rows once one exists. The field takes `emptyDescription` (one line under the label) and `emptyIcon`; `ui` takes `emptyIcon`, `emptyText`, `emptyTitle`, `emptyDescription` and `emptyAdd`. The empty state is now a flex row, so an app that styled `ui.empty` as a single line of text should check it

## v1.44.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.43.0...v1.44.0)

### 🚀 Enhancements

- **form:** A multiple select keeps its chosen options on one line. The tokens that do not fit fold into a `+N` token whose tooltip names them, so the control never grows past the height of the inputs beside it; the last visible token shortens its label before folding. Every chosen option is still read by assistive technology
- **table:** A toolbar or bulk action takes `hidden: boolean | (context) => boolean` to leave the selection bar when it does not apply to the selected rows (unlike `disabled`, which greys it out). It is re-resolved whenever the selection changes

### 🔥 Performance

- **table:** Ticking or unticking rows is instant: the selection checkbox no longer animates its indicator, which read every row's computed style one after the other (0.4–0.8 s for a full page)
- **table:** Row, column and body sizes are read on the next frame, so a list navigation no longer loops the resize observers

### 🩹 Fixes

- **table:** The pager drops its range while a page failed to load, and three-digit page numbers fit their button
- **table:** Filters are listed in the order the schema declares them; the phone filter button counts default filters; a folded filter chip keeps each value whole instead of cutting all of them
- **table:** The last row and the overlay scrollbars stay clear of the floating desktop selection bar, and the rows end above the overlay horizontal scrollbar
- **table:** The row checkbox has a 24px click area on desktop, and sortable column headers announce their sort with `aria-sort`
- **form:** A field that is still loading takes the autofocus once it can
- **display:** A breakdown total's detail sits on its own line under the amount instead of running into it
- **dashboard:** Axis labels fit their chart, a rate axis stops at 100 %, a cut card title or list label shows in full on hover, and phone toolbars scroll away with the page

## v1.43.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.42.0...v1.43.0)

### 🚀 Enhancements

- **table:** Capped and estimated row counts for `drizzle-resource@3` endpoints. `pagination.count` takes `'none' | 'exact' | 'capped' | 'estimated'`, and the table reads what the server answered (`pageInfo.count`, `exact`, `hasNextPage`, `rowCount`); `{ rows, rowCount }` backends keep reading as exact. `countMode`, `isCapped`, `isEstimated` and `isExact` are on `table.pagination.state`, `TableActionContext.matchingCountFlags` and the footer and result-count slots, and `formatRowCount()` / the auto-imported `useRowCountFormat()` render `10,000+` or `~9,870`
- **table:** The footer, pager, result count, selection bar and sheet, filter panel and summary row show a capped or estimated total as `10,000+` or `~9,870`. Next follows the server's `hasNextPage` past the cap, and Last is hidden without an exact total
- **table:** A facet the server skipped above the cap (`status: 'skipped'`) keeps a filter's own values listed without counts; a facet-only filter shows a short note instead of an empty search

## v1.42.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.41.1...v1.42.0)

### 🚀 Enhancements

- **spreadsheet:** Rows that `rows.existing` skips can be restored as new records with `restorable: true`: « Réintégrer » imports them with `mode: 'create'` and `existing` still set, after the new importer option `confirmRestore({ rows })` (resolve `false` to keep them out). `rows.existing.message()` explains on the row why it is skipped, and the warning stays once it is restored. `restore()` now returns a promise
- **spreadsheet:** The review table toolbar has a `#selection="{ indexes, clear }"` slot for app actions on the selected rows, forwarded by `UiSpreadsheetImportStep` as `#review-selection`

### 🩹 Fixes

- **spreadsheet:** A label or alias that several options share no longer matches the first of them silently: the cell is left for the user to pick, and a value always matches its own option
- **spreadsheet:** The template guide lists every value of options that depend on the row, instead of leaving them empty, and ends the list with « … » when a column accepts more than the 50 it shows

## v1.41.1

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.41.0...v1.41.1)

### 🩹 Fixes

- **form:** Validation trees are no longer built on form mount or rebuilt twice during initialization: initial state is populated before validation wires up, Regle roots are created lazily on first validation inside a managed scope, primitive-array mirrors and sync-only secondary trees are skipped when a schema does not need them, and sync-only forms validate in a single pass. Field renderers also share one module-level map, focus requests dispatch directly on field registration, phone country options are cached once per module, scalar controls skip deep traversal, and fields without `watch`, `onDependencyChange`, or `onRendered` register no effect watchers
- **dashboard:** Switching views in `UiDashboardPage` keeps visited views alive via `<KeepAlive>` instead of unmounting and remounting every chart and replaying entrance animations on each tab switch
- **table:** Cached rows render on the first frame without an empty-body blink, overlay scrollbars cache `thead` and avoid redundant layout/class mutations, and source-defined `staleTime` and `refetchOnWindowFocus` options are no longer overwritten by table defaults

## v1.41.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.40.2...v1.41.0)

### 🚀 Enhancements

- **form:** A `tag` field is drawn like Naive UI's dynamic tags: one row that wraps, with no box, of closable tags followed by a dashed « + » button, instead of tokens inside one input. The tags, « + » and the field typed in share one height (28px for `md` controls). « + » turns into the item's field, as wide as its text: Enter or leaving it adds the text and brings « + » back, comma and semicolon add it and keep the field open, a typed or pasted list still makes one tag per part, and Escape closes it. `props.max` hides « + » once reached. A disabled field shows its tags with no « + » and no crosses
- **form:** `item.field` sets the field the next value of a `tag` field is typed in: any value field of the schema, with its props, mask, icon, `options` and `validators`. Each tag is also checked against those validators, and reads as that field shows its value, so a mask groups a SIRET. Without it, the field is a text field with the tag field's `options`, `dependencies` and icon. An invalid tag turns red with one message under the row, never the field being typed in
- **form:** A `text` field takes `options`, static or remote, and suggests them while the user types (Nuxt UI `UInputMenu` in `autocomplete` mode), with each option's description. Any typed text stays allowed; picking a suggestion writes its value. In a `tag` field, a picked suggestion is a tag at once, with its label, and the menu opens from the field's start edge, wide enough for whole suggestions

### ⚠️ Breaking Changes

- **form:** The `tag` field no longer draws its own suggestion menu: suggestions come from its item's text field, where Enter picks the highlighted one and comma or semicolon adds the text as typed. `props.overflow` and its `collapse` mode are gone: a long list wraps. The `form.fields.tag.searching`, `form.fields.tag.empty`, `form.fields.tag.more` and `form.fields.tag.count` locale strings are gone, the `2/4` count after the tags is gone, and `form.fields.tag.add` is now the accessible name of « + ». The field's `placeholder` is no longer drawn in the field typed in; it shows only on an empty disabled field

## v1.40.2

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.40.1...v1.40.2)

### 🩹 Fixes

- **form:** A `tag` field with `options` splits a list into tags again. Typing a comma, a semicolon or a new line, pasting a list, or pressing Enter on a list adds one tag per entry, as it does without `options`. In 1.40.1, with `props.overflow: 'collapse'`, keys that reached the field while its open list was showing left the list as text, and Enter then added the whole string as one invalid tag. The field now splits on the input event too, so a phone keyboard that names no key splits the same way

## v1.40.1

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.40.0...v1.40.1)

### 🩹 Fixes

- **form:** The open list of a `tag` field with `props.overflow: 'collapse'` is now the control a `wrap` field draws. Tags sit inline on as many rows as they need, with the field's background, focus ring and error ring. Only invalid tags are red, the leading icon sits on the first row, and the field message shows under the list. It was a red-tinted box capped at 288px. The list floats over the field in the page's top layer, so a modal or a scrolling container no longer clips it, and the page does not move. It is as tall as its tags and scrolls only when it would leave the viewport, keeping the input in view as tags are added. It is the field's width, and at least 480px from `sm` up, so a narrow field still lists two or three addresses per row. Tab and Shift+Tab from the open list go to the controls next to the field
- **form:** The leading icon and trailing count of a `tag` field sit on its first row of tags rather than centred on all of them

## v1.40.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.39.0...v1.40.0)

### 🚀 Enhancements

- **form:** A `tag` field takes `props.overflow: 'wrap' | 'collapse'` (default `'wrap'`, the current behaviour). `'collapse'` keeps the control one line high at every width: the tags that fit show, a `+N` tag counts the rest, and the input keeps room to type. The count is measured and follows resizes and edits. `+N` turns red when it hides an invalid value, and the field message still names that value. Clicking `+N` or focusing the field opens every tag over the content below, at the field's width and without moving the page. In that open list, typing, pasting, suggestions, the crosses and Backspace work as usual. Escape, leaving the field or a press outside folds it back. A disabled field opens from `+N` to show the tags it hides

## v1.39.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.38.0...v1.39.0)

### 🚀 Enhancements

- **form:** The `tag` field is a list of typed values. `item` says what one value is: `format: 'email'` trims, lowercases and checks e-mail addresses with a localized message, `normalize(raw)` turns typed text into the stored value (`null` drops it), and `validate(value)` returns `true` or the value's message. Enter, comma, semicolon, Tab and leaving the field turn the typed text into a tag, pasting a list makes one tag per comma, semicolon or line, and Backspace in an empty input removes the last tag. Values that normalize alike make one tag. An invalid value stays as a red tag with its message on hover, the field message names the first one (`« jean.dupont@ » : Adresse e-mail invalide`), and it blocks submit
- **form:** A `tag` field takes `options`, the option config of `select` and `auto-complete` (a list, a function, query options, or `mode: 'remote'` with a debounced search), and then suggests values in a menu under the input while the user types: never a value the field holds, with loading and empty rows, arrow keys, Enter and click. The first option is highlighted, unless the typed text is already a valid value, which an « Add » row then offers first. A picked tag shows the option label and visual (or `renderValue`), with the value on hover. `props.allowCustom: false` keeps only listed values, and `props.max` caps the list and shows a `2/4` count

### 🩹 Fixes

- **form:** `createForm` with an `onSubmit` that can return `{ success: false }` types `submitData` from the handler again. Since 1.38.0 the failure result declares optional `error` and `band`, so TypeScript matched the call to the `createForm(schema, input)` overload first and `submitData` became `undefined` (or `never` once narrowed). The typed overload now infers the handler's whole result. Two results type differently: `{ success: true }` without `data` gives `submitData: undefined` (was `unknown`), and `{ success: someBoolean, data }`, where `success` is a `boolean` variable rather than `true` or `false`, gives `submitData: undefined` (was the data's type); return `{ success: true, data }` and `{ success: false }` from separate branches to keep the data type
- **form:** The form band of a form page renders under `NutFormPageHeader` rather than from the default page body, so a page that composes its own layout from the page parts still shows its wait and error instead of losing them

## v1.38.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.37.0...v1.38.0)

### 🚀 Enhancements

- **form:** A form shows a band for what a submit leaves behind. Return `{ success: false, error: 'Title' }` or `{ success: false, error: { title, description } }` from `onSubmit`, or `{ success: false, band: { tone, title, description? } }` for another tone (`error`, `warning`, `info`, `success`, `loading`); or call `api.setFormBand(band)`, `api.setFormError(error)` and `api.clearFormBand()` from a form callback. The band is a full-width strip pinned under the form header (modal, drawer, fullscreen, inline) or under the page header (form page), so it stays visible while the body scrolls. It has no close button, is announced (`role="alert"` for error and warning, `role="status"` otherwise), keeps the values, and by default clears as soon as any field is edited (on each keystroke, even in a field that only commits on blur) or the form is submitted again; `clearOn` on a band, on the `error` object or in `api.setFormError(error, { clearOn })` changes that (`'change'`, `'submit'`, `'never'`, or a list of field paths). A `loading` band locks the fields until it is replaced or cleared. A thrown error still reaches the app error handler and shows no band. Restyle it from the app: `ui.root.ui.band`, `bandIcon`, `bandTitle` and `bandDescription` for every tone, and `ui.root.ui.bands.<tone>.{ root, icon, title, description }` for one tone (`error`, `warning`, `info`, `success`, `loading`); the defaults are Nuxt UI colour tokens, and the app's classes win over them
- **form:** An action takes `loadingLabel`, the label the button shows while that action runs (the submit action while the form submits)
- **form:** The body of a modal, drawer or fullscreen form shows a soft shadow under the header while it is scrolled, and above the footer while more content follows. It replaces the faded mask on the body edges, and nothing shows when the body fits. Its colour is a `from-*` class set with `ui.root.ui.scrollEdge`

## v1.37.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.36.5...v1.37.0)

### 🚀 Enhancements

- **form:** A form page can have a side column. Set `aside: true` on a `defineFormPageSection` and the section moves to a second column beside the main one: the main sections stack in the first column and the `aside` ones in the second, each in declaration order, and the two columns are independent (not aligned row by row), so a short card keeps its own height instead of stretching to a neighbour's. The side column is 372px wide (`--nut-form-page-aside-width`) once the sections area is 48rem wide; below that the page is one column, the main sections first. Style the columns with `ui.page.ui.sectionsMain` and `ui.page.ui.sectionsAside`; the gap between cards still comes from `ui.page.ui.sections`. Once a section is `aside`, `span` has no effect on the page, and a column without a visible section is not drawn (the other takes the whole row). `FormPageSectionState` carries `aside: boolean`. A page where no section is `aside` is unchanged

- **display:** A `diff` block takes `variant: 'lines'` with `lines: [{ kind: 'added' | 'removed' | 'same', text }]` to show a text compared line by line; `items` is now optional (it belongs to `inline` and `columns`)
- **display:** A `table` block takes `groups: [{ label, tone?, rows }]` to split its rows under labelled headings, each with its row count
- **display:** An `alert` item takes `tone` (colours its dot or icon), `count` (a figure after the text) and `action` (one fixing button at the end, which turns the items into rows)
- **display:** A `stat` takes `previous`, the value it replaces, struck before the new one with an arrow
- **form:** A `password` field takes `requirementsDisplay: 'inline' | 'popover' | 'none'`
- **form:** An `upload` field takes `maxSize` in bytes. A file over it, or one `accept` refuses, never leaves the browser and shows as a refused row
- **form:** Choice options with an icon draw their radio or checkbox at the end of the row, never before the icon
- **form:** Messages accept plural forms `one | many`, picked with `Intl.PluralRules`
- **form:** `ui.descriptionIcon` styles the ⓘ of a description shown as a tooltip or dialog; avatar options take a `class`
- **table:** `actionsWidth` sets the width of the pinned row-actions column (default 56)

### ⚠️ Behaviour changes

- **form:** A field description is drawn under the control instead of between the label and the control. It keeps `aria-describedby`. The attribute `[data-ui-description]` is now `[data-form-field-description]`
- **form:** Blurring a field the user never changed no longer validates it
- **form:** New defaults: password requirements `inline` (was a popover), a radio whose options have descriptions renders as `card`, the description tooltip icon is `info` (was `circle-help`), and the responsive value `'1 sm:2'` means 2 from 640px
- **form:** `acceptsFile`: a known file extension wins over a mismatched MIME type, and a file with no type and an unknown extension passes (client side only)
- **form:** `FormUploadItem` has a required `refused: boolean`
- **spreadsheet:** The last step's button reads « Importer » and the nav shows « N lignes · fichier »; the French back label is « Retour »
- **table:** The selection column is 32px wide (`SELECT_COLUMN_WIDTH`, was 44); the column header menu always uses the small menu size; the footer range reads « 1 – 24 sur 24 »; numbered page buttons are 30px squares; the header scrollbar starts below the header, 5px wide; the mobile filter button hides when a list has no filters

### 🩹 Fixes

- **form:** the select's « Nouveau … » action closes the list before running, multiple selects included, so the list never stays drawn over the dialog it opens.
- **form:** the focused half of a phone field draws its full focus ring instead of being cut by its neighbour.
- **form:** A `switch` or `checkbox` whose `description` is `{ text, display: 'tooltip' }` or `{ text, display: 'modal' }` showed no description at all. It now draws the same ⓘ (focusable, with the text in a tooltip on hover and focus) or "En savoir plus" button (opens the text in a dialog) right after its label, and a click on it no longer toggles the control

## v1.36.5

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.36.4...v1.36.5)

### 🩹 Fixes

- **form:** A text field's `prefix` and `suffix` no longer sit over the value. The input used to pad one icon's width at each end, so a longer affix (`https://`, a site address, a unit) covered what was typed. The padding now follows the affix's measured width, estimated from its length until it is laid out. A long affix takes at most half the input: a prefix is cut from its start (`…/boutique/`) so its end stays next to the value, and the full text shows on hover

## v1.36.4

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.36.3...v1.36.4)

### 🩹 Fixes

- **table:** Spare width no longer grows a column past its `maxWidth`. When the table is wider than its columns, the extra width is shared in proportion to each column's size; a column stops at its `maxWidth` and what it cannot take is shared again between the columns that still have room. Only a `maxWidth` you set caps this growth: a column without one takes as much as its share gives it. Give fixed columns (a number, a date, a status) `maxWidth` equal to `width` and the text columns get all the extra room. When every column is capped, the columns keep their maximum and the rest of the row stays empty, before the end-pinned columns

## v1.36.3

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.36.2...v1.36.3)

### 🩹 Fixes

- **form:** A stepped form shows its steps as one quiet numbered line, « 1 Choisir · 2 Vérifier », the current step in ink and the others muted, instead of solid and soft badges. The line is an `<ol aria-label>` whose current item carries `aria-current="step"`; the `stepper` and `step` ui slots still apply

## v1.36.2

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.36.1...v1.36.2)

### 🩹 Fixes

- **form:** A field typed into and then erased no longer leaves the form dirty: the dirty check treats `null`, `undefined` and `''` as the same empty value, whichever one the input started with. Stored values and the output are unchanged ([#102](https://github.com/ChronicStone/nuxt-ui-tools/pull/102))

### ❤️ Contributors

- Achraf931 ([@Achraf931](https://github.com/Achraf931))

## v1.36.1

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.36.0...v1.36.1)

### 🩹 Fixes

- **table:** No favorite star until the person's saved favorites have loaded, so a star on a slow first load never replaces the ones already saved. `TableFavoriteFilters` gains `ready`

## v1.36.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.35.0...v1.36.0)

### 🚀 Enhancements

- **table:** Favorite filters, opt-in: after `provideTablePreferences(store)` each person can star a filter in « + Filtre » to keep it in the bar on desktop (phones keep their rules). The store hands the app's own `query` and `mutation` options plus a `variables` mapper; the table caches, applies a change at once and rolls it back if the mutation fails. `provideTablePreferences({ storage: 'local' })` keeps favorites in the browser instead. Without the call, no stars. A filter opts out with `display.favorite: false`; `tag`, `panel` and defaulted filters are never starrable
- **table:** New `auto` location, and app config `nuxtUiTools.dataList.filters.defaultLocation` for filters that declare none. `auto` shows a filter in the bar when it has a default value, a value or a favorite star, otherwise behind « + Filtre ». The library default stays `tag`
- **table:** « + Filtre » lists starred filters under « Toujours affichés », so they can be unstarred, and stays available when only favorites are left

## v1.35.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.34.0...v1.35.0)

### 🚀 Enhancements

- **table:** An option filter can offer a « none » entry for records with no value: `source: { none: { label } }` (optional `icon`, and `key` when the emptiness is tested on another field). It sits first in its own section, keeps its place when ticked, follows search on its own label, shows its count on facet filters, and reads in the chip like any value (« Tags ⊘ Sans tag · VIP »)
- **table:** The rule travels as `~none` in the URL and is rewritten before the request: « parmi [A, none] » becomes `or(isAnyOf [A], isEmpty)`, « n'est pas [A, none] » becomes `and(isNot [A], isNotEmpty)`. A custom `resolve` and `source.remote.resolveSelected` only ever receive real values
- **table:** New operators `isEmpty` / `isNotEmpty`, and `TableFacetResult.missing` for the « none » count; the tree presentation shows the entry too

## v1.34.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.33.1...v1.34.0)

### 🚀 Enhancements

- **media:** `UiVideoPlayer` plays a clip between `start` and `end`: playback starts at `start`, stops at `end` and counts as ended there, and the time readout and timeline show the clip, not the whole file
- **media:** `maxPlays` limits plays, each counted when playback starts from the clip start; `v-model:plays` lets the host keep the count. The start screen and the bar show the plays left, and once all are used the player shows a locked state (the `locked` slot replaces it)
- **media:** `seekable: false` turns the timeline into a progress bar and reverts any other seek (keyboard, native, picture in picture is turned off)
- **media:** `rates` sets the speeds offered (`false` removes the menu), `hide` removes bar controls (`time`, `volume`, `rate`, `captions`, `pictureInPicture`, `fullscreen`, `download`), and `download` adds a download button
- **media:** `autoplay`, `loop`, `preload`, `crossorigin` and `disabled`; `v-model:rate`, `v-model:volume`, `v-model:muted`; `progress` and `ended` events; the exposed API gains `play`, `pause` and `seek`; an `overlay` slot sits over the video
- **media:** New `UiAudioPlayer` with the same options in a compact bar; the file preview's audio renderer uses it
- **media:** `download: true` shows a download button that emits `download`, so the host saves the file its own way; several caption tracks get a language menu with an « off » item

### 🩹 Fixes

- **media:** A restricted video (play limit or no seeking) refuses the browser's context menu, and the browser's own « Loop » ends the play instead of replaying it uncounted
- **media:** Both players shrink to their container, so a player in a grid no longer widens a phone layout to the video's natural width

## v1.33.1

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.33.0...v1.33.1)

### 🩹 Fixes

- **table:** The grid card's selection checkbox was positioned on the control itself, and below `md` the control's own `relative` beat `absolute`: on a phone it fell into the card's flow, stretched the card with an empty band before its footer and was clipped out of view. The checkbox now sits in a positioned shell around the card, outside whatever `renderItem` draws, so every card gets it and the card keeps its natural height

### 🚀 Enhancements

- **table:** `renderItem` receives `selection` (`enabled`, `selected`, `toggle()`, `renderControl()`) so a card can place the checkbox itself; `grid.selectControl: false` turns the corner one off

## v1.33.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.32.0...v1.33.0)

### 🚀 Enhancements

- **table:** When selection is on, every grid card carries a checkbox in its top-right corner (a 44px touch target, named after `rowLabel` or the card's position) and a « select all » row sits above the cards. They edit the same selection as the table, so the selection bar and bulk actions are reachable on a phone. Cards stay unchanged when selection is off. The row takes `ui.grid.ui.selectAll`, and a selected card carries `data-selected="true"`

## v1.32.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.31.0...v1.32.0)

### 🚀 Enhancements

- **form:** A field can declare `empty(value)`, which says whether its value counts as empty. A form page section reads it before the generic check, so a multi-select scope that selects nothing counts as missing instead of « Complet »
- **form:** The `form.page.progress` message receives `{missing}` beside `{filled}` and `{required}`, and each page section carries `data-form-page-missing` with the number of required fields still empty. The default copy is unchanged

### 🩹 Fixes

- **form:** A `select` trigger takes its name from the field label through `aria-labelledby` instead of Reka's generic « Show popup »; a field without a label falls back to an `aria-label` from its placeholder, then its key

## v1.31.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.30.2...v1.31.0)

### 🚀 Enhancements

- **form:** A `radio-card` or `checkbox-card` option takes a `tone`, a Nuxt UI color or a tone registered in `appConfig.nuxtUiTools.display.tones`: the icon tile takes it, and once the card is selected so do its border, ring, background and corner check or switch. A disabled option stays neutral
- **form:** `renderOption` works on `radio-card` and `checkbox-card`: what it returns replaces the card's icon, label and description and spans the card, which keeps its border, selection styling and mark
- **form:** `props.icon` on a `switch` draws an icon before its label and description, centered on both, styled with `ui.leadingIcon`

## v1.30.2

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.30.1...v1.30.2)

### 🩹 Fixes

- **form:** A section or other container hidden by its `condition` no longer validates the fields it hides. Their required rules held the submit back with no message on screen, because nothing could show one

## v1.30.1

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.30.0...v1.30.1)

### 🩹 Fixes

- **form:** A `flush` section also leaves out the padding an app sets with `ui.page.ui.sectionBody`, which is where most apps set it

## v1.30.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.29.0...v1.30.0)

### 🚀 Enhancements

- **form:** `flush` on a form page section lets its content reach the card's edges, for a block that draws its own rows
- **shared:** `useSheetNavigation` makes a grid of inputs walk like a spreadsheet: arrows and Enter move between inputs marked with `data-sheet-col`, and focusing one selects its value
- **table:** `UiGroupHeader`, the fold header of a row group without the table's state, for grids built by hand

## v1.29.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.28.0...v1.29.0)

### 🚀 Enhancements

- **table:** Row groups: `table.groupBy` and `grid.groupBy` gather rows that share a value under a header that folds them, with a count, a checkbox for the whole group when the rows have one, and fold state remembered per table. A column sort applies inside each group

## v1.28.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.27.5...v1.28.0)

### 🚀 Enhancements

- **media:** `UiVideoPlayer`, the file preview's video player as a standalone component: custom controls that hide during playback (play, time, seek, volume, speed, captions, picture-in-picture, full screen), a start overlay with an optional title, and Space / K / M / F shortcuts while the player has focus. The file preview renders it, and the media controls live in the new `media` runtime domain (`#ui-tools/media`, `nuxt-ui-tools/media`)

## v1.27.5

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.27.4...v1.27.5)

### 🩹 Fixes

- **form:** An array field (`array-list`, `array-table`, …) starts from its `default` when the form input leaves it out; it used to start empty, ignoring the default

## v1.27.4

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.27.3...v1.27.4)

### 🩹 Fixes

- **table:** An option filter opened from the add-filter picker searches its remote options again. The embedded editor marked its content unready right after mounting it, so typing kept the first page on screen and never reached the server

## v1.27.3

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.27.2...v1.27.3)

### 🩹 Fixes

- **shared:** The scrollbar stylesheet no longer declares a `transition` on every element. A modal drawer opening or closing made Chrome start about a thousand of them, which delayed the drawer; the thumb still appears on hover, without the 0.2 s fade
- **dashboard:** A view tab reserves the width of its bold label, so tabs an app turns bold when active (through `ui.viewTabs`) no longer shift their neighbours by a few pixels
- **display:** A `breakdown` block renders `total.detail` next to the total label, the same way as the line details

## v1.27.2

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.27.1...v1.27.2)

### 🩹 Fixes

- **table:** Query filters are declared with `filter.query.option`, `.boolean`, `.text`, `.number` and `.date`, which take any key and set `behavior.applyTo: 'query'`. Every other filter is keyed by a row field path again, as before 1.27.1, so a filter with `resolve` keeps typing its callback and nested row paths are accepted again

## v1.27.1

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.27.0...v1.27.1)

### 🩹 Fixes

- **table:** A filter with `behavior.applyTo: 'query'` may use any key, since its key names a query parameter rather than a row field (`filter.option('period', { behavior: { applyTo: 'query' } })`). Every other filter key must still be a row field path, and a key outside the row without `applyTo: 'query'` is a type error

## v1.27.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.26.0...v1.27.0)

### 🚀 Enhancements

- **table:** A filter with `behavior.applyTo: 'query'` scopes the data instead of the rows: its value shows as a tag, lives in the URL and reaches the source query through `filters`, but a client source never matches its rows or facet counts against it. A client table can now ask the server for one period or one certification from its own filter bar
- **table:** A filter with `behavior.persist: true` remembers its last value in `localStorage`, per table and filter. The next visit starts from it when the URL does not set the filter, without a history entry; a value the filter no longer accepts is ignored, and the stored value is forgotten once the filter is back at its default
- **table:** `table.data.filteredRows` gives every row of a client source that passes the filters and the search, sorted and before pagination, for summaries computed over the whole filtered set

## v1.26.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.25.1...v1.26.0)

### 🚀 Enhancements

- **form:** A form opened with `createForm` as a modal, drawer or fullscreen overlay asks the provider's `confirm` before Escape, an outside click, the close button, Cancel or `api.close()` discards unsaved changes, and stays open when the answer is no. A form never edited closes at once, and `controls: { confirmNavOnDirty: false }` closes without asking. Leaving the page still asks only when `confirmNavOnDirty` is set
- **form:** Actions and submit handlers get `api.close()`, which closes the form the way its Cancel action does, as field callbacks already could with `api.form.close()`
- **table:** Option filters take `source.label: (value) => label | undefined` to label the values their facet lists, such as provider statuses stored as `Approved` or `Security compromised`. Facet counts and order are kept, a value it returns nothing for shows as stored, and tags of committed values read the same labels

### 🩹 Fixes

- **form:** A date typed outside `props.min`/`props.max` stays in the field and reads « Date antérieure au 24 oct. 2026 » or « Date postérieure au 31 déc. 2026 » (month and year fields say « Mois… », « Année… »), instead of being erased and reported as required
- **form:** A number typed outside `min`/`max` is no longer clamped: it stays in the field and reads « Valeur minimale : 1 » or « Valeur maximale : 1 200 ». The steppers stop at the bounds
- **form:** An incomplete phone number (« 12 ») stays in the field and blocks submit with « Numéro de téléphone incomplet », or « Numéro de téléphone invalide » for a number its country or allowed types reject, instead of being saved empty
- **form:** A remote select stays usable while the menu loads its first page, so its search input takes focus on open and typing filters, with the mouse as with the keyboard. Its `disableOnLoading` is ignored
- **form:** A `custom-component` field builds its `render` output on every render instead of reusing a cached VNode, which broke unmounting a matrix whose cells render a `UTooltip` (« Cannot read properties of null (reading 'nextSibling') », then the app stopped rendering)
- **file-preview:** A file that fails to load (a rejected `src` function, or a text, CSV or Markdown file answering 404) no longer offers « Ouvrir dans un nouvel onglet » or Download, in the header, the phone menu or the error message, until a retry loads it
- **form:** The date picker's calendar is named after the field (or « Calendrier » / « Calendar ») instead of Reka's « Event Date »; table date filters name theirs after the filter

## v1.25.1

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.25.0...v1.25.1)

### 🩹 Fixes

- **display:** Text a block cuts short (record titles, meta and descriptions, people, list items, file names, chips, chart labels, code values, and any text an app clips through `ui`, such as a facts value) shows its full text on hover and focus through a `title`, set only while the text is cut. An authored `title` is kept
- **display:** Record `stack` items render every record field: reference, title, meta, description, badges, image, avatar or icon, and the chip together with the trailing value and its caption. A new `avatar` slot styles record avatars in every variant
- **display:** A block's `ui` merges over its preset's `ui` slot by slot with tailwind-merge, instead of replacing it
- **display:** Dates outside the current year show their year, such as a countdown's « Échéance jeu. 30 sept. 2027 »
- **display:** The diff `columns` table frame takes a `frame` slot class
- **display:** Links of facts, records, person contacts and actions open an absolute http(s) address in a new tab with `rel="noopener noreferrer"` instead of navigating away from the form; a `target` on facts items, record items and contacts (and the actions' own `target`) chooses, and `null` keeps the same tab
- **form:** A submit handler that throws or rejects no longer reaches the page's error boundary and replaces a page form: in every mode the form keeps its values, leaves the submitting state, and the error goes to the app error handler, where modal and drawer forms already sent it
- **display:** `display.ui.chip` in the app config styles every chip the blocks draw, per `UBadge` slot, with each chip's `ui` merged over it; tones still color the chips. The date range duration is now one of those chips

## v1.25.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.24.0...v1.25.0)

### 🚀 Enhancements

- **display:** Display blocks: 19 kinds of read-only content, each with its variants: `heading` (title, eyebrow), `text` (body, lead, muted, caption, quote, legal, prose, with `maxLines`), `alert` (soft, outline, subtle, solid, callout, inline, banner, with items, lists, folded details and actions), `facts` (ledger, grid, inline, columns, tiles, with groups, copy, chips, emphasis, per-item `loading` and block `actions`), `stat` (hero, price, row, trend with a delta and a sparkline), `breakdown` (open, collapsible, compare), `meter` (bar with thresholds, segments, split, ring, scale), `chart` (bars, line, donut, funnel in the dashboard palette), `table` (sticky header and footer, `maxHeight`), `diff` (inline with `showUnchanged`, columns), `record` (row, card, compact, stack), `person` (user, group, contact), `list` (bullets, numbered, icons, checks, steps, columns, files, chips), `timeline` (vertical, log, pipeline, schedule with a « today » marker), `date` (tile, range, countdown), `media` (image, gallery, video, document, link), `code` (block with JSON highlighting, value, secret), `empty` and `accordion` with nested blocks. Every block has a skeleton (`loading`), named slots (`ui`), and words in English and French
- **display:** `UiDisplay` draws any block outside a form: `<UiDisplay display="facts" :props="…" />`. Types are exported from `#ui-tools/display`
- **display:** `appConfig.nuxtUiTools.display` takes `presets` (named default props per kind, picked with `preset`), `ui` (slot classes per kind) and `tones`
- **display:** Tones go through five CSS variables each (`--nut-display-<tone>`, `-ink`, `-soft`, `-line`, `-contrast`). `display.tones` restyles the built-in tones and registers new ones from a single `color`, with `dark` overrides; augmenting `DisplayToneRegistry` makes the new names type-check on every `tone`. Badges of a registered tone are recolored neutral `UBadge`s
- **display:** File links of `list` files and `media` documents, links and images accept a function returning the URL, such as a signed URL. It runs only when the file is opened, previewed or downloaded, with the button showing its progress and a « Retry » line when it fails; a new tab opens during the click so popup blockers let it through
- **form:** The `info` field draws a display block with `display` and `props`, typed per kind. `props` can be a callback `({ ctx, deps, api }) => props` that runs again when its `dependencies` change, a promise of props, or TanStack Query options (with `select` mapping the cached data to props). Loaded props show the block's skeleton, then the block, or a compact error with a « Retry » button; an answer to an older run never overwrites a newer one
- **form:** An `info` field with a `label`, `description`, `hint` or `help` sits in the standard field wrapper, like an input, for read-only values in a form grid
- **form:** Field callbacks get `api.form.close()`, which closes the form the way its Cancel action does, confirming unsaved changes when the schema asks for it

### 🩹 Fixes

- **file-preview:** A source function that fails with an error carrying a `title` or `description` (such as the new `FilePreviewSourceError`, exported from `#ui-tools/file-preview`) shows them in place of the generic « The link may have expired » copy, without the raw error message under it. Errors without a description keep the generic copy and the message
- **form:** An upload thumbnail or a picked image preview that fails to load (an expired signed URL) shows the file icon instead of a broken image, and a new thumbnail or file is tried again

## v1.24.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.23.0...v1.24.0)

### 🚀 Enhancements

- **table:** Below `md`, the selection bar is a compact bar with a clear button, the count (« 2 sélectionnés », or « Tous les 144 résultats ») and an « Actions » button. The button opens a bottom sheet with the selection / all-results switch and every bulk action as a full-width row with its icon, label and description. Destructive actions (`color: 'error'`) come last, in red. Tapping a row closes the sheet and runs the same handler as the desktop button. Labels are no longer cut down to « N… » on a phone. While the bar is shown, the list's scroll areas end with room for it, so the last row scrolls above it. The desktop and tablet bar is unchanged
- **table:** Bulk and toolbar actions take an optional `disabledReason` (text or a callback that receives the action context). The mobile actions sheet shows it under a disabled action's label, and `state.disabledReason` exposes it to custom renderers
- **table:** The selection bar's `ui` takes `trigger` and `sheet` classes, and its `props` take `trigger` button props, for the mobile « Actions » button and sheet

## v1.23.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.22.2...v1.23.0)

### 🚀 Enhancements

- **table:** The table's overlay scrollbars read three theme tokens: `--nut-table-scrollbar-size` (thickness, `5px` by default), `--nut-table-scrollbar-idle-opacity` (`0` by default, so they still appear only on hover, scroll or drag) and `--nut-table-scrollbar-idle-pointer-events` (`none` by default). An app that sets the opacity above `0` and the pointer events to `auto` keeps its scrollbars visible and draggable at rest

## v1.22.2

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.22.1...v1.22.2)

### 🩹 Fixes

- **table:** A table whose data is already cached shows its rows on the first render instead of a skeleton during the startup frames, and its data query mounts enabled, so the client's `refetchOnMount` applies: with `'always'`, reopening a list revalidates the cached rows behind them

## v1.22.1

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.22.0...v1.22.1)

### 🩹 Fixes

- **form:** With `ui.page.status` and `controls.dirtyCheck`, a section's status sits at the end of its heading and the reset button appears before it, instead of the reserved reset space pushing the status away from the edge

## v1.22.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.21.0...v1.22.0)

### 🚀 Enhancements

- **form:** A multiple `select` shows each chosen option as a token with its icon, avatar or chip instead of a comma-separated line; tokens wrap, one row keeps the input height, and a value still loading keeps its place under its raw value
- **form:** The tags of a multiple `auto-complete` draw the icon, avatar or chip of their option
- **form:** A `switch-group` draws the icon, avatar or chip and the suffix of each option, and spaces options further apart in a row
- **form:** A `tree-select` or `cascader` draws the chosen option's visual in its control and tokens for a multiple selection, and the rows of a tree with selection controls draw their option's visual

## v1.21.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.20.1...v1.21.0)

### 🚀 Enhancements

- **form:** A form page has a `panel` surface: each section is a card whose heading sits in a bar across its top, above the padded fields
- **form:** A form page section takes a `span` out of twelve columns, so short sections share a row once the sections area is 48rem wide; without one a section keeps the full row, and a page with no span keeps its column
- **form:** `ui.page.status` shows where each section stands at the end of its heading ("2 sur 3", "Complété", "À corriger"); the section state passed to slots carries `required` and `span`

## v1.20.1

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.20.0...v1.20.1)

### 🩹 Fixes

- **form:** A `select` or `auto-complete` whose chosen option has an icon, an avatar or a chip pads its control for that visual even when the value is picked after mount; the visual no longer covers the start of the label

## v1.20.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.19.0...v1.20.0)

### 🚀 Enhancements

- **form:** A form page section takes an `icon`, drawn in a tile before its title (`ui.page.ui.sectionIcon`, `data-form-page-section-icon`), and the section state passed to slots carries it

## v1.19.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.18.0...v1.19.0)

### 🚀 Enhancements

- **form:** Rich options on `select`, `auto-complete`, `radio`, and `checkbox-group`: an option takes an `icon`, an `avatar` (`{ src, alt, text }`), a `chip` (`{ color }`), and a `suffix` next to its `label` and `description`, and every field draws them without any rendering code (leading visual, description under the label, suffix at the end of the row, and the chosen option's visual and suffix in the closed control). `renderOption({ option, item, selected, disabled })` replaces the content of each option on the four fields and `renderValue({ option, item })` replaces the closed control of a single `select` or `auto-complete`; `ResolvedFormOption`, which carries the authored option as `item`, and the render contexts are public types
- **form:** `select` and `auto-complete` list options under headings, with the contract of the choice cards (inline `group`, the field `groupKey`, `groupKey: false`); a search keeps a heading only while its group has a match. `FormChoiceCardGrouping` is now `FormOptionGrouping`
- **form:** `layout.newRow` starts a field on a new grid row and works with responsive spans
- **form:** On a page without a navigation, the header row takes the centered column of the body, so both share their edges (`ui.page.ui.headerRow`); the beside layout is unchanged

### 🩹 Fixes

- **table:** `remoteTableOptions` resolves the labels of selected values without the base `filters`, so a stored value that those filters now exclude (an inactive account, a contact no longer flagged) shows its label instead of its raw id

### ⚠️ Behavior notes

- The `icon` of a `checkbox-group` option is now its leading visual before the label; it no longer replaces the check mark
- Inline options of a `select` or `auto-complete` that carry a `group` are now listed under headings; set `groupKey: false` on the field to keep one list

### ❤️ Contributors

- Cyprien Thao ([@ChronicStone](https://github.com/ChronicStone))

## v1.18.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.17.1...v1.18.0)

### 🚀 Enhancements

- **table:** Summary rows below `md` (`TableTableSchema.summary`) with a "Vue tableau" toggle, 44px mobile tap targets, `TableSchema.rowLabel` for named row controls, and `TableSchema.empty.action` for a first-use create action
- **form:** Honest section status (Facultatif, Complété, À corriger, À compléter), `FormPageUiConfig.surface: 'plain'`, `navigation.minSections`, and `disabledReason` on fields
- **form:** Choice cards accept `density: 'compact'` and group their options under headings, through a field-level `groupKey` (inline options group by `group`; `groupKey: false` opts out)

### ⚠️ Breaking changes

- The default text placeholder is gone, as are `form.page.optional` and `table.tree.{selectRow,selectAll}`
- `FormPageSectionStatus` gains `optional`

### ❤️ Contributors

- Cyprien Thao ([@ChronicStone](https://github.com/ChronicStone))

## v1.17.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.16.10...v1.17.0)

### 🚀 Enhancements

- **table:** Add expandable tree rows ([#69](https://github.com/ChronicStone/nuxt-ui-tools/pull/69))

### ❤️ Contributors

- Cyprien Thao ([@ChronicStone](https://github.com/ChronicStone))

## v1.12.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.11.2...v1.12.0)

A toolbar or bulk action can report a failure without throwing, like a form submit handler. Returning `false` or `{ success: false }` from `action` keeps the selection, even with `selectionClear: 'success'`, and `execute()` now resolves `true` only when the action ran and succeeded. An app that already shows its own error can catch it and return `false` instead of rethrowing, so the dropdown and selection bar no longer leak an unhandled rejection. A rejection still keeps the selection and propagates as before.

Form error and focus paths address array items by index. `api.setError('contacts.1.email', message)`, `clearError`, and `focus` accept `contacts.${number}.email` and nested indexed paths, while the unindexed `contacts.email` stays accepted.

Array remove buttons name their item: the list, collapse, and table layouts label each one "Remove" followed by the item heading, such as "Remove Center 2 · Lyon", instead of a generic "Remove item". Cards removed from a list layout fade out, and added cards fade in; both respect reduced motion.

Remote option mappers are typed over generated query options. `QueryFunctionResult` reads the data from a tagged `queryKey`, so `defineRemoteOptions` over Tuyau-style options, whose options are ref-wrapped, types `mapPage` and `mapSelected` instead of passing `unknown`. A `queryFn` held in a ref and a `skipToken` alternative resolve too.

## v1.11.2

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.11.1...v1.11.2)

Form API forms keep their state when the overlay layout changes. Resizing across the modal and drawer breakpoint remounted the renderer, and the runtime that held the values was created inside it, so the form rebuilt itself from its initial input and lost what the user had typed. The overlay controller now owns the runtime and the modal, drawer and fullscreen layouts only render it, so values, step, errors and touched fields survive the switch.

# Changelog

## v1.16.10

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.16.9...v1.16.10)

Table queries keep the `meta` of the source query. Cursor tables rebuilt their infinite query from the source definition and dropped its `meta`, and page facet counts did the same, so an app that reads `query.meta` from the cache, for example to invalidate the queries showing a changed record, could not find those queries. `QueryDefinition` now declares `meta`, and both derived queries carry it over.

Page context stays loaded while the table refreshes. The page context queries were removed every time the base rows refetched and created again afterwards. With an app default of `refetchOnMount: 'always'`, each refresh then fetched every page context query a second time. Those observers now stay mounted and only pause while the rows load, so a refresh with unchanged rows reuses the page context it already has, and the cells built from it no longer blank out during the refresh.

## v1.16.9

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.16.8...v1.16.9)

Hidden fields take no place in the form layout. A `hidden` field is headless: it holds and submits a value but renders no control, so it no longer gets a grid cell. In a two-column form, a hidden field declared first used to leave an empty cell and push the next field into the second column. A field kind that declares no layout renders without the layout wrapper, and the loading skeleton skips it too.

## v1.16.8

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.16.7...v1.16.8)

Radio and checkbox cards can draw a switch as their selection mark. `props: { indicator: 'switch' }` puts a switch in the top corner of every card, on when the card is selected, for cards that turn something on, such as the spaces a person can access. Like the corner check, the switch is drawn by the card and the group's own control keeps the semantics. Style it through `ui.switch` and `ui.switchThumb`.

The card tile and the switch carry the option value as `data-value`, so one option can take its own colors from the field's `ui`, for example `tile: 'data-[value=billing]:bg-info/10'`.

A custom component field that holds an object is validated as one value. Validation used to walk into the object as if its keys were nested fields, so a validator written for the whole value never reported its message: the form refused to submit without saying why. Walking it was also slow: every change rebuilt one validation entry per item, and a value holding 500 rows took close to a second per keystroke. The field's validators now receive the object itself, and its size no longer affects how fast the form reacts.

## v1.16.7

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.16.6...v1.16.7)

Radio and checkbox group fields render their `table` variant. `props: { variant: 'table' }` was accepted but drawn as the plain list; it now reaches Nuxt UI, which joins the options into one framed list with a divider between rows and tints the selected row. It suits a choice of roles where each option has a description.

A `custom-component` field with a `component` now works as a control. The component receives the field value as `modelValue`, the field's resolved `props`, and `disabled`, and sets the value by emitting `update:modelValue`, so validation, dirty tracking and submission treat it like any other field. Before, the component was mounted with no props and could only reach the value through a `render` callback.

## v1.16.6

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.16.5...v1.16.6)

Form confirmations can go through the app. Leaving a dirty form and removing an array item asked with `window.confirm`, which embedded browsers answer `false` without showing anything, so cancel and remove silently did nothing there. `UiFormProvider` now takes a `confirm` handler: it receives `{ kind: 'unsaved-changes' | 'remove-item', message }` and resolves `true` to go ahead, so an app can show its own modal. Without a handler the native dialog is still used.

The unsaved-changes message is now localized (`form.confirm.unsavedChanges`). Cancelling a dirty form and confirming no longer asks a second time when the page then navigates away; editing again re-arms the question.

## v1.16.5

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.16.4...v1.16.5)

A single select closes its menu when the create action in the menu footer runs. The menu stayed open behind a creator that opens its own form, and was still open over the field once the created option had been selected. Multiple selects keep the menu open so the user can keep picking.

## v1.16.4

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.16.3...v1.16.4)

Remote option fields now read the shared option settings. A `mode: 'remote'` config was not recognised as an option config, so its `create` hook, `allowOptionsRefresh` and `disableOnLoading` were ignored: a remote select never showed its create action. The create action now appears in the menu footer, runs the handler, and selects the created option like a local field.

## v1.16.3

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.16.2...v1.16.3)

The selection bar keeps its actions inside the bar. It showed up to three actions inline whatever their length, so long labels pushed the last action and the overflow button under the dismiss control, out of reach. It now measures the strip after each render and moves the actions that don't fit into the overflow menu, again when the bar is resized or the labels change; the three-action cap (one on mobile) still applies.

Column menus no longer set their own text colors. The active sort item was forced to `--ui-text-highlighted` and the title to `--ui-text-dimmed`, which made them invisible in an app whose dropdown theme uses a dark or inverted surface. The active item keeps its weight and dot, and both now take the menu theme's colors.

## v1.16.2

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.16.1...v1.16.2)

Custom component fields keep what they render mounted. The output of a `render` callback was wrapped in a new inline component on every update, so any change to the field's value, its dependencies, or the state its closure reads remounted the whole subtree: a component rendered there lost its local state, its focus, and its running transitions each time. The output now renders through one component created with the field, so updates patch the existing tree.

## v1.16.1

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.16.0...v1.16.1)

Row action menus and the selection bar's overflow menu no longer force their icons grey. Both passed `text-muted` to every item icon, which overrode Nuxt UI's item colors: a destructive action showed a red label next to a grey icon, and an app's own `dropdownMenu` theme could not color the icons either. The icons now take the item's color, so a `color: 'error'` action is red throughout and a themed menu applies its icon colors.

## v1.16.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.15.0...v1.16.0)

Column preferences take a few bytes in their cookie. A table now stores only what differs from its schema defaults, as a compact string such as `1!hcity~email!wname*240` (two hidden columns and one width), instead of its full order, visibility, pinning and sizing as URL-encoded JSON. A table left on its defaults stores no cookie at all, so an app with many tables stops inflating the `Cookie` header of every request. The sections are `o` (order), `h` (hidden), `v` (shown), `l` and `r` (pinned left and right) and `w` (widths as `id*px`), and a column id is URI-escaped only when it contains a separator. An existing JSON cookie is read once and rewritten in the new format: its order, pinning, widths and hidden columns are kept, while the columns it merely listed as visible follow the schema defaults again, because the former format saved every column on each visit, customized or not. `encodeColumnPreferences`, `decodeColumnPreferences` and `applyColumnPreferences` are exported with the table column utilities.

Row actions can be grouped. A `group` key on a row action renders it with the other actions of that group, and the groups are separated by a divider in the dropdown and in the mobile action sheet, in the order of their first visible action. Actions without a group share one, so existing menus are unchanged. `createRowActionDropdownGroups` returns the grouped items.

A custom empty state (`ui.table.props.empty`) now describes the list when it is truly empty. When a search or a filter leaves no rows, the table and grid show the "no results" message with its reset button instead of the custom text, which used to tell users there was nothing yet while their filter was hiding rows.

## v1.15.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.14.0...v1.15.0)

A matrix can name its row label column. `props.rowHeaderLabel` renders a left-aligned heading in the header corner, above the row labels, such as "Event" over a list of notification events. The corner stays empty when it is not set.

## v1.14.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.13.1...v1.14.0)

Matrix rows can be grouped into sections. A `{ type: 'section', label, description? }` entry in `rows` opens a full-width row group: each section renders as its own `<tbody>` headed by a `rowgroup` header that spans every column, and its cells name the section in their `headers`. Sections are optional, hold no value, and never appear in the inferred output, which keeps only the row keys. Rows also accept a `description`, rendered under their label. The new `rowLabel`, `rowDescription`, `section`, `sectionHeader`, `sectionLabel` and `sectionDescription` matrix UI slots theme these parts.

## v1.13.1

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.13.0...v1.13.1)

The password requirements popover no longer swallows the first click on what it covers. It opens under the focused field and often sits over the next field or the submit button, always on phones where fields stack. Pressing it blurred the field, which closed the popover before the button was released, so the click reached nothing and the user had to click twice. The popover is informational, so its content and Reka's positioning wrapper now ignore the pointer, and clicks go straight to what is underneath.

## v1.13.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.12.0...v1.13.0)

Spreadsheet imports are public, through `nuxt-ui-tools/spreadsheet` and `#ui-tools/spreadsheet`. `defineSpreadsheetSchema` describes the data: columns are chained, `(c) => c.text('secureCode', { required: true }).select('productId', { options })`, and the callbacks of a column receive `row`, typed with the columns declared above it, so its options, default, parser, and rules can follow another column: `options: ({ row, ctx }) => scaleOf(ctx, row.productId)`. Reading a column declared below, declaring a key twice, or reading `from` a column that is not above is a type error. `group` nests columns, and `dynamic` builds one column per item of the context.

Headers and values match declared names exactly, ignoring case, accents, spaces, and a trailing `*`; nothing is guessed. A value that is not an option follows the column's `unknown` policy: `ask`, `error`, `skip-rows`, `leave-empty`, or `create`, which calls `options.create.handler` once when the rows are sent. Each unknown value is asked once, per set of options when the options depend on the row. `rows.key` identifies rows: duplicates block both rows or keep the first or the last, and the stored records returned by `existing.lookup` update, skip, or block each row.

`useSpreadsheetImport` runs an import headless, with one reactive model per concern: `file`, `context`, `layout`, `columns`, `values`, `rows`, `review`, `submit`, and `readiness`. `onSubmit` receives the rows in batches, with progress and an abort signal, and returns the rows the server refused, which go back to review. The `UiSpreadsheetImport*` parts compose any screen, `useSpreadsheetSteps` runs built-in and custom steps, and `UiSpreadsheetImport` is a ready wizard.

Remote option loaders accept an optional `resolveLabels` query that returns the options whose label is exactly one of the given labels, with the response shape of `resolveSelected`.

Spreadsheet imports read files with SheetJS, an optional peer that must be 0.20.2 or later. npm only serves 0.18.5, which has known vulnerabilities, so install it from the SheetJS CDN: `bun add https://cdn.sheetjs.com/xlsx-0.20.3/xlsx-0.20.3.tgz`.

## v1.11.1

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.11.0...v1.11.1)

The global stylesheets now sit in cascade layers, so an app's Tailwind utilities win over them. The scrollbar stylesheet's unlayered `*` rule set `transition: scrollbar-color` on every element and overrode every `transition-*` utility, because Tailwind v4 keeps utilities in the `utilities` layer and unlayered rules beat layered ones: hover and state changes snapped instead of animating. The scrollbar rules and the theme variables now live in `base`, the dashboard and file preview classes in `components`, and both files declare Tailwind's layer order first so it holds whichever stylesheet loads first. Arbitrary utilities such as `[scrollbar-width:none]` apply again.

## v1.11.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.10.1...v1.11.0)

A field's help, hint, and description can follow its dependencies. Each accepts a callback that receives `{ ctx, deps, api }`, like `placeholder`, and the copy updates as those dependencies change: `help: ({ deps }) => (deps.get('country') === 'FR' ? 'The 14 digits of your SIRET' : 'Your local registration number')`. A `description` callback may also return `{ text, display, title }`. Static text and functions without arguments work as before; `label` stays static, because table columns and matrix headers resolve child labels without field callback parameters.

A text field whose mask is removed accepts free text again. When a `props` callback stops returning a `mask`, for example after the country it follows changes, the previous mask no longer reformats what the user types.

## v1.10.1

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.10.0...v1.10.1)

A query option source that states `enabled: false` offers no options and is not loading. A select whose query waits on a dependency no longer spins before the dependency is set, keeps no options from its previous dependency, and clears a value it no longer allows. The explicit create action in an option menu now runs the create handler without a search term, with an empty label, so a creator that opens its own form works from the menu footer; a blank typed label still creates nothing.

## v1.10.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.9.0...v1.10.0)

Field callbacks read their dependencies through `deps.get(key)`. `deps.get<number | null>('year')` returns the dependency declared under `year`, typed as the callback states, and a key the field did not declare reads as `undefined`. The same reader reaches option sources and `create`, conditions, props, placeholders, validators, transforms, dependency effects, and array templates. This replaces reading `deps` as an object of values: change `deps.year` to `deps.get('year')`, and `'year' in deps` checks to a check on the value. `FormDependencyValues` is replaced by `FormDependencies`.

An object-form local option source is typed like a shorthand one, so `options: { source: ({ deps }) => …, create }` no longer leaves `deps` untyped. For that, a remote option config now loads its pages with `load` instead of `source`, the name `RemoteOptionsLoader` already uses; configs built from a `loader` are unchanged.

## v1.9.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.8.1...v1.9.0)

Dashboard figures count toward their new values instead of jumping. A stat and each figure of a stats block count up or down over 700 ms on the first load, a filter change, or a refresh, through the block's own format, and whole numbers count through whole numbers. Figures change at once when the user prefers reduced motion, and exports keep the exact values.

A select whose options come from an array, a function, a promise, or query options now clears a value its options no longer offer, as `clearOnInvalid` already did for object option configs: narrowing what a dependent select offers empties it instead of leaving the raw value. Values are kept while the source loads or fails, and fields without an options source are never touched.

## v1.8.1

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.8.0...v1.8.1)

A number column's loading skeleton follows the column's alignment instead of always sitting on the right, so a left-aligned number column no longer jumps from right to left when its values load. The peer dependency ranges for `@internationalized/date`, `@tanstack/vue-virtual`, `@vueuse/core`, and `tailwind-merge` accept the whole major line these packages are used on, so apps on an earlier Nuxt UI 4 release install without peer warnings.

## v1.8.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.7.0...v1.8.0)

Any file opens in a preview. `useFilePreview()` and `useNuxtApp().$filePreview.open()` show one file or a gallery in a modal, a drawer, or a fullscreen overlay rendered by `<UiFilePreviewProvider>`, with a renderer made for each kind: zoomable images, video and audio with custom controls, PDFs, text and JSON, CSV tables, Markdown through an app-provided sanitizer, and a download card for Office files and archives. Sources can be URLs, `File` or `Blob` objects, or functions that return a short-lived link on demand; renditions preview formats browsers cannot display, and `defineFilePreviewRenderer` adds custom kinds. Upload fields resolve stored values through `upload.resolve` so saved files show their name, size, and thumbnail, open them through `upload.open`, cancel uploads through an `AbortSignal`, cap files with `max`, and preview their files as a gallery when a provider is mounted.

Form input is typed from the schema. `useForm({ input })` and `formApi.createForm(schema, { input })` accept `ExtractFormInput<typeof schema>`: any field may be missing or `null`, and a field with `transform.input` takes the value that hook accepts, such as a record loaded from the API. A container's `transform.input` now runs before its children read the result. Outputs are narrower too: a date field submits a `YYYY-MM-DD` string, or a `Date` with `outputFormat: 'date'`, and a hidden field holds what its `transform.input` returns. Fields defined outside a schema read their `deps` as form values. `useQueryState` without a default, or with an `undefined` one, types its value as possibly `undefined`. A page stays still when it becomes modified: the unsaved badge and the section reset keep their place, the modified ring is drawn inside the section, and on narrow pages the reset shares the title's row. The page now gives the navigation the `--nut-form-page-header` variable and each section its `scroll-margin-top` rather than setting the variable on the page root, so a resized header restyles only them. `optional: false` keeps an array section required.

Table searches wait for a pause in typing: the search input applies its query after 300 ms without a keystroke instead of on every one. Spare width goes to the data columns, in proportion to their widths, instead of to a trailing filler column.

Dependencies are pinned to exact versions. `@internationalized/date`, `@tanstack/vue-virtual`, `@vueuse/core`, and `tailwind-merge` are now peer dependencies, which Nuxt UI already brings. `vue-draggable-plus`, for drag-to-reorder arrays, and `xlsx`, for spreadsheet imports, are optional peer dependencies to install when an app uses those features. `motion-v` and `@tanstack/pacer` are no longer dependencies.

## v1.7.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.6.5...v1.7.0)

Dashboard pages can describe one record. `UiDashboardPage` takes breadcrumbs, a logo, a facts row, and a banner through its `#eyebrow`, `#leading`, `#details`, and `#banner` slots, and a schema's `badges` count what waits in each view from the root data before the view is opened. The new `UiDashboardDetails` block lists a record's fields with placeholders, formats, copyable identifiers, links, and per-field slots. The module exposes one form API as `useNuxtApp().$formApi`, so actions outside setup open forms that `<NutFormProvider>` renders. Choice cards draw their option icon once and keep tile content aligned.

## v1.6.4

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.6.3...v1.6.4)

The filter reset action appears only when table filters are active. Search text keeps its own clear control and remains in place when filters are reset.

## v1.6.3

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.6.2...v1.6.3)

Table summary rows stay at the bottom of a filled table and disappear when its query fails. The last data row and summary footer share one separator. A dynamic filter remains open when it is the only available filter.

## v1.6.2

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.6.1...v1.6.2)

Columns can declare `summary: [{ render, condition? }]` to render typed, multi-row footers from the raw query response, page rows, locally available rows, selection, and current request context. The existing summary API remains available. Declared cells remain visible when the current page is empty, including when the response summarizes a larger filtered set.

## v1.6.1

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.6.0...v1.6.1)

Table summary resolvers now receive the typed table request context, so remote filtered totals can reuse the same filters and search as the list query.

## v1.6.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.5.0...v1.6.0)

Tables keep the widths you declare, draw placeholders shaped like their cells, and refresh without moving rows around.

### Migration notes

- A column's authored `width` now wins over the header-label floor. Columns that relied on the floor to widen past their `width` render at that width; widen the `width` where a label must stay fully visible.
- Spare horizontal space goes to a trailing filler column instead of stretching every column proportionally.
- Active filter tags no longer honor a `bg-*` utility in `filterTags.ui.activeRoot`; set `[--nut-dl-tag-bg:<color>]` instead.
- Filter tag editors now default to `commitMode: 'auto'`: option and boolean rows apply on click, date picks apply and close, and typed text, number, and date values apply after a short pause, on Enter, or when the popover closes. Set `behavior.commitMode: 'manual'` on a filter to keep the `Clear all / Apply` footer.
- Every filter tag editor opens with the same header (filter label plus `Clear`); text, number, date, and boolean editors accept the `header` prop and emit `back` like the option editor already did.
- Tables virtualize columns once more than 12 unpinned columns are visible (previously 32). Off-screen cells are no longer in the DOM; scroll the column into view before querying its cells.

### Enhancements

- Register `<UiDataListErrorState>` as a public part and give it `title`, `description`, `reference`, and `icon` props plus an `actions` slot, so applications render their own error copy and support reference inside the shared layout. Table and grid renderers now share this one error state and expose it through the `error` slot with `error` and `retry`.
- Center the empty and error states in the remaining body height when a table or grid fills its container, instead of parking them under the header.
- Give active filter tags a slight hover (a 6% ink tint and an accented ring). The background reads `--nut-dl-tag-bg`, which applications override through `filterTags.ui.activeRoot`, for example `[--nut-dl-tag-bg:var(--ui-bg-muted)]`.
- Accept a `skeleton` config (`{ kind, lines, avatar, width, count }`) besides the kind string, and add the `icon` and `progress` kinds, so first loads mirror the cells they replace: caption lines, round or square avatars, per-row width ranges, and badge counts.
- Show a loading line along the bottom edge of the header whenever rows are already on screen and a new page, sort, filter, or refresh is pending.
- Keep existing rows in place while a replacement query runs, dimming them only when the wait is noticeable, instead of animating rows in and out on every search, sort, or page change.

- Add a clear button to the search input; it appears once a term is typed and `Escape` clears too. Style it through `search.ui.clear`.
- Render each body row as a keyed component, so rows already on screen do not re-render while the virtual window slides. The previous `v-memo` on the row loop cached by list position and missed on every slide. Column headers receive props built once per sorting, pinning, or sizing change instead of fresh menu arrays and resize handlers on each render, and row heights come from resize observer entries instead of forced layouts.
- Label the summary row with its scope (`Page`, `Selection`, or `Total`) and a row count, and switch the totals to the selected rows while a selection exists when `selection` is one of the configured `scopes`.
- Keep the loading line visible for at least 600 ms once it appears, so a refresh that completes in a few milliseconds still registers. Its sweep now takes 0.8 s and restarts from the start on every activation and every refresh request, which the table data exposes as `refreshes`.
- Open filter popovers without focusing the header's `Clear` button: searchable option editors focus their search field on devices with a fine pointer, and other editors focus the popover itself so `Tab` enters it.
- Localize the date editor captions (`table.filters.date.*`), the search clear label (`table.controls.clearSearch`), and the summary row unit (`table.summaries.rowOne`, `table.summaries.rowOther`).

### Fixes

- Remove the doubled border above the table header.
- Show the option editor's empty state again when a search matches nothing; it names the term that found no option.
- Keep the sort menu's direction control inside the popover and give it an explicit focus ring.
- Toggle a column from anywhere on its row in the column panel, not only from the checkbox or label.
- Make boolean filter rows selectable across their whole width.
- Request embedded facets once per filter context, instead of repeating them on the next page or sort request.
- Align summary totals and the summary label with the cells above them; footer cells now share the body cell padding.
- Apply a number typed in a number filter after a pause, on Enter, and when the editor closes. The number field only commits its value on blur, so Enter and closing used to drop it; the editor now reads the typed text with the locale's separators and respects `maximumFractionDigits`.
- Keep a value typed in an editor embedded in the add-filter picker or the mobile filter sheet when the picker or sheet closes before the pause ends.
- Keep option rows within the editor width, so long labels end with an ellipsis and show in full on hover; the multiple-choice list's `truncate` prop now defaults to `true` as intended instead of being cast to `false` when omitted.
- Keep the add-filter trigger dashed, like a dormant tag, while a filter is selected and its value is being chosen, instead of rendering its label as bare text.

## v1.5.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.4.0...v1.5.0)

Version 1.5.0 lets one typed remote options loader serve dashboard filters, table filters, and form fields. Mobile table filters also keep persistent tags visible beside a single panel filter control, with the tag wrapping below the toolbar controls when space runs out.

### Migration notes

- No public loader API is removed. Inline dashboard, table, and form remote definitions remain valid, and a field can still define its own loader.
- `<UiDataListFilterTags />` now renders tag filters inline on mobile by default. Set `mobile="sheet"` to keep the previous bottom sheet. To show optional filters in the panel on mobile and as tags on desktop, set their location to `panel md:tag`.

### Enhancements

- Add `defineRemoteOptions(queries, config)` from `#ui-tools/shared`. Define `load` and optional `resolveSelected` endpoint query options once, map their responses to options, then pass the loader to dashboard `f.remote(users, ...)`, table `source: { remote: users }`, or form `options: { mode: 'remote', loader: users }`.
- Keep `remoteTableOptions(query, config)` for endpoints using the table request protocol. It returns the same reusable loader contract and exposes page and selected lookup query keys.
- Let page and selected lookup keys follow their own reactive inputs. Restored dashboard, table, and form selections update their labels when lookup-only scope changes, and a searched form selection retains its label after the list reloads.
- Keep persistent mobile tags in the toolbar while search, the icon-only panel trigger, sort, and refresh stay together on the first row. The panel trigger keeps a visible label when its configured icon is empty. Every option row accepts clicks across its full width.

### Tests and examples

- Add `/dashboard/remote-options` to the playground. One users loader is used by a dashboard filter, table filter, and form select; a second table-protocol loader demonstrates workspace-scoped dashboard search.
- Cover loader keys, selected hydration, search, pagination, form selection retention, mobile filter presentation, and full-width option row clicks in unit and DOM tests. Verify the mobile layout and option row click target manually in Chromium.

### Contributors

- THAO-Cyprien

## v1.4.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.3.0...v1.4.0)

Version 1.4.0 adds form pages: one form laid out as a page of sections, with a navigation that follows the section in view and shows where each section stands, and a ring around every section an edit changed. A page is declared like any form schema, from plain section functions, and renders from public parts you can recompose and restyle. Radio and checkbox cards gain a fixed grid, icon tiles, and a check in the corner.

### Migration notes

- No public API is removed.
- **A successful submit saves the baseline:** dirty state (`isDirty`, `dirtyPaths`, the field reset buttons) clears after a successful submit instead of comparing with the values the form opened with. `reset()` still goes back to the form input.
- **Navigation guard:** `confirmNavOnDirty` no longer asks on a navigation that only changes the hash, nor on one made while a submit is pending, such as an `onSubmit` that navigates after saving.
- **Schema label placement:** `layout.labelPosition` and `layout.labelWidth` set on a schema or a step now reach its fields; they were dropped before.
- **Autofocus:** `controls.autoFocus: true` focuses the first field that renders, including one inside a container.
- **Visual changes:**
  - Fields leave 6px between a top label and its control (was 4px), with a gap instead of a margin.
  - Radio and checkbox cards sit 10px apart and use the default border color.

### 🚀 Enhancements

#### Form pages

- Add `defineFormPageSchema` and `defineFormPageSection`. A page schema takes `sections` (each a key, a label, an optional description, a layout, a condition, and fields) and returns a normal form schema whose fields are cards generated from the sections: `useForm`, validation, dependencies across sections, and the typed `formData` work as for any schema, and the same schema opens in a modal or drawer as a stack of cards. Every text accepts a function, so it can be translated.
- Add `UiFormPage` and its parts `UiFormPageHeader`, `UiFormPageNavigation`, `UiFormPageSections`, and `UiFormPageActions`. The page renders a default layout from the parts; put parts in its default slot to compose another layout, or change one part through the slots it forwards (`navigation-footer`, `header-actions`, `section-actions`, and more).
- The navigation shows each section as complete, invalid, or pending, marks optional sections, and sums up the sections left to complete. It follows the section in view, and the section of a field that takes focus, such as the first invalid field on submit. A click scrolls the section under the pinned header, focuses its title, and records it in the URL hash, which also opens the page on that section.
- With `controls.dirtyCheck`, modified sections get a ring, a reset button, and a dot in the navigation, and the header shows an unsaved-changes badge.
- From 768px of page width, the navigation is a pinned column (200px, 230px from 1024px) beside the sections; below, it is a row of chips that scrolls sideways.
- Style every part through `ui.page.ui` (app config, schema `ui`, or the `ui` prop), with `data-active`, `data-state`, and `data-dirty` for states, and `--nut-form-page-header` and `--nut-form-page-gap` for the pinned offset.
- Add English and French messages for the page chrome.

#### Choice cards

- `radio-card` and `checkbox-card` take `columns` (a fixed grid with breakpoints, such as `'2 xl:3'`), `indicator: 'corner'` (a check in the corner of the selected cards), and `icon: 'tile'` (the option icon in a tile above the label). `ui.tile`, `ui.tileIcon`, `ui.optionIcon`, `ui.check`, and `ui.checkIcon` style the parts the engine renders.

### 🩹 Fixes

- **form:** Keep schema-level `labelPosition` and `labelWidth` in the resolved layout.
- **form:** Stop checkbox cards from rendering option icons as their check mark.
- **form:** Clear dirty state after a successful submit, and let `onSubmit` navigate without the unsaved-changes prompt.

### 🧪 Tests

- Cover page schema inference, section states, conditions across sections, invalid marking, dirty rings and resets, the saved baseline, section grids, scrolling and the hash, the section of a focused field, and custom compositions in unit and DOM tests, along with choice card grids, tiles, and checks.
- Measure the page in Chromium, Firefox, and WebKit: the two-column layout, the pinned header offset, the scrollspy, a navigation click, the section of a focused field, the mid-width column, and the row of chips.

### 📖 Documentation

- Document form pages and choice cards in the consumer form skill, and the form root, the page runtime, and the choice card family in the maintainer reference.
- The table playground gets account create and edit pages built from section functions; the main playground adds `/form/page`, whose texts are all translated through lazy callbacks.

### ❤️ Contributors

- THAO-Cyprien

## v1.3.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.2.0...v1.3.0)

Version 1.3.0 lets dashboard code declare business logic only. A dashboard is composed from plain functions that take what it is about (an id, the audience) and return a schema or a view, with filters declared inline; `useDashboard` rebuilds it when that input changes. The engine ships the page, the filter bar and pills, the view tabs, and the controls charts and blocks render. One schema can serve several audiences: views, queries, and filters take lazy `enabled` conditions, and grids close up around whatever an audience cannot see.

### Migration notes

- **Breaking release:** each removal below has a direct replacement.
- **Params are filters.** Rename the `params` key of schemas, views, and queries to `filters`, the `params` of the `queries` and `derive` contexts and of a query's scope to `filters`, and `dashboard.params` to `dashboard.filters`. `DashboardParam*` types become `DashboardFilter*`.
- **Option handles are controls.** `options` on the dashboard, view handles, and resources becomes `controls`, and `DashboardOptionsHandle` and `DashboardOptionsHandles` become `DashboardFilterControl` and `DashboardFilterControls`. `DashboardOptionParamKeys` is removed: every filter has a control, so `keyof` the filter map names them.
- **Views are a map.** Replace the `views: (view) => ({ … })` builder with `views: { consumption: consumptionView() }`, each view declared with `defineDashboardView`. A view reads its own filters: declare the ones it reads (a `year` declared by the root and by a view is one filter), and pass context as params of the function that builds it.
- **URL keys:** view filters are no longer prefixed with the view key (`?currency=USD`, not `?consumption.currency=USD`), so links saved with the old keys open on the defaults. Query filters keep `<query>.<filter>`.
- **Reserved keys:** a query, derived value, or view can no longer be named `filters`, `controls`, `filtered`, or `resetFilters`; `params` and `options` are free.
- **Grids are wrapping flex rows:** spans keep the widths a CSS grid gives them, and the responsive `columns` / `size` syntax (`"2 md:3 xl:5"`) is unchanged. A row that is not full, because a block is hidden or the last row is short, now stretches its cells in proportion to their spans. Set `fill={false}` on `UiDashboardGrid` to keep every cell at its span.
- **`rows` is removed** from blocks: a flex row has no row spans. Stack blocks in a nested `UiDashboardGrid` instead.
- **The form's `FormRemote*` aliases are removed:** use `RemoteOptionsPage`, `RemoteCursorOptionsPage`, `RemoteOptionsResult`, `RemoteOptionsPagination`, and `RemoteOptionsSearch` from the shared types.
- **Visual changes:**
  - Cards draw their progress bar whenever a request is in flight, including while an errored block retries.
  - Missing numbers print "—" in formatters, totals, and stat values.
  - Chart axes over whole-number data use whole-number ticks.
  - `UiDashboardViewTabs` renders nothing while fewer than two views are enabled.
  - Inline forms no longer draw a divider or add top padding between their fields and their actions; overlay footers keep their border.
  - Selected radio and checkbox cards show a ring in a light tint of the primary color.
- **Contributors:** `bun run test` now includes a `browser` project that runs in Chromium, Firefox, and WebKit. Install the browsers once with `bunx playwright install chromium firefox webkit`.

### 🚀 Enhancements

#### Schemas and views as functions

- Add `defineDashboardView`: one view (tab) with its label, `enabled` condition, filters, queries, and derived values. `defineDashboardSchema` takes a map of views.
- Compose a dashboard from plain functions that take its context as typed params, the way form schemas compose fields: `accountSchema({ accountId })` returns a schema built from `activityView(params)` and `invoicesView(params)`.
- `useDashboard` takes a schema or a function returning one. The function runs in setup, and again when what it reads changes: the dashboard rebuilds behind the same objects (the dashboard, view handles, and every descendant's handle), filters keep their values, queries whose key changed load, and the previous build stops. It keeps the locale of the component that created it, including in the formats the function creates with `useDashboardFormat()`.
- Add `useDashboardView(view)` and `injectDashboard(schema)`: typed handles in any descendant, without props. `UiDashboardPage` scopes each view slot, so a component finds the view it renders in. `InferDashboard` and `InferDashboardView` name the types.

#### Filters and controls

- Declare filters inline with the `f` builder in the schema, a view, or a query. A filter key names one state across the dashboard: two views declaring `year` share its value, so it survives a tab change, and declaring it two different ways fails with an error naming both.
- Filter definitions expose their current `value`, so a sibling's lazy options can read it: `format: (on) => (on ? String(year.value - 1) : 'None')`.
- Give every filter a control: a writable `value`, `label`, `display` ("All", a label, "3 selected"), `items`, `selected`, `isSelected()`, `toggle()`, `reset()`, `changed`, `enabled`, the state of a remote list (`search`, `loading`, `hasMore`, `loadMore()`), and `menu` bindings for `USelectMenu`. The dashboard and view handles expose `filtered` and `resetFilters()`.
- Add filter options:
  - presentation: `label`, `placeholder`, `format`, `columns` (menu grid), `max` (multiple cap), and `presets` (shortcuts that set the whole value);
  - behaviour: `headless` (state only), `enabled`, and `sync` to the URL (default), memory, a ref, or a read-only getter.
- Add list filters (`f.string({ multiple: true })`, `f.number({ multiple: true })`), getter defaults that follow data (such as the top three products of a loaded list), and `f.remote(source, options)` for reusable remote sources.
- Add `remoteTableOptions(query, { option, search, sort, valueKey })`, which builds table-protocol requests (search fields, cursor pages, selected values) for dashboard filters, table filters, and form remote options, and accepts generated client query options such as Tuyau's `queryOptions()`.

#### Page and controls

- Add `UiDashboardPage`, the whole page: the title over today's date and the update time, page actions and the refresh control, the tabs and the filter bar pinned while the page scrolls, and the current view from the slot named after it. A page only instantiates the dashboard and binds it.
- Add `UiDashboardFilters` (the bar, in declaration order, with a reset while any filter differs from its default, `only` / `exclude`, and slots per filter), `UiDashboardFilter` (one pill: dense menus, a multiple-choice grid, presets, searchable remote lists that load ahead of the scroll, a clear button, and a `button` variant), and `UiDashboardViewTabs` (underline tabs that scroll sideways and keep the current tab in view).
- A bar or line chart takes a multiple filter's control as its `series`: one series per picked option (`series-value`), with the picker (add, presets) and removable chips in the series colors.
- A block's `filters` lists the drill-down filters narrowing it as removable chips.
- A header action with a `to` reads as a text link with a chevron. `UiDashboardList` rows take `to`.

#### Queries and conditions

- Add `select` on queries: several typed resources over one shared request, one per block. The selector runs again when a filter it reads changes.
- `requires` follows the resources it reads: `loading` while they load, then `ready` with the `defaultValue` when the requirement stays empty.
- Add `enabled` on views, queries, and filters, a lazy callback (`enabled: () => can('margin')`):
  - **A disabled query** never fetches and reports `disabled`, and every block bound to it renders nothing; dashboard states and background stages leave it out.
  - **A disabled view** has no tab and is never the current view; a URL naming it falls back to an enabled one.
  - **A disabled filter** leaves every filter bar, reads its default, and ignores writes, so queries never send it.

#### Blocks, grid, and formats

- Grids lay cells out as wrapping flex rows: each cell starts at its span's width and a short row shares its free width by span (`fill`, on by default), so rows close up around hidden blocks, including blocks left out with `v-if`. A grid whose blocks all render nothing collapses.
- Add the `fetching` flag on sources: cards draw their progress bar while any request is in flight, and the retry button spins until the request settles.
- Add chart `totals` (`true`, `'sum'`, or `'average'`): footer totals per series in the chart's format. `UiDashboardTotal` accepts numbers and a `format`.
- Add `DashboardValueFormat` everywhere a block takes a `format`: a preset (`number`, `integer`, `decimal`, `compact`, `percent`, `ratio`, `month`), `Intl.NumberFormatOptions`, `{ currency }` for whole amounts in a currency, or a function. The locale-bound formatters are public through `useDashboardFormat()`, and print "—" for missing numbers.
- Add the stat `compare-mode="difference"` (absolute deltas, in points for percentages) and delta presets.

### 🩹 Fixes

- **dashboard:** Collapse emptied grids. The grid's inline `display: flex` overrode `empty:hidden`, so an emptied panels grid kept its border as a 2px strip.
- **dashboard:** Keep whole-number data on whole-number axis ticks. An axis over zeros printed `0, 0, 1, 1, 1`.
- **dashboard:** Run a query's `select` again when a filter it reads changes.
- **dashboard:** Report a schema error thrown in setup once: `UiDashboardPage` renders nothing without a dashboard instead of failing again on it.
- **dashboard:** Keep header links to the height of the title beside them.
- **dashboard:** Ring the whole filter pill on keyboard focus.
- **table:** Accept generated client query options in `remoteTableOptions`.
- **form:** Drop the divider and top padding between inline fields and their actions. Overlay footers keep their border.
- **form:** Ring selected radio and checkbox cards, including the card variants of radio and checkbox groups, with a 4px tint of the primary color. The ring is a shadow, so selecting a card never moves it; `ui.item` classes override it.
- **form:** Read a field's focus from its own document, so a focus check that settles after its document is gone no longer throws.

### 🧪 Tests

- Add a `browser` Vitest project. It mounts real grids with the shipped Tailwind classes in Chromium, Firefox, and WebKit (Playwright) and measures:
  - span widths, row breaks, and proportional fill as blocks hide and show;
  - `fill: false`, short rows, and responsive columns and spans;
  - a phone layout, and a sweep of widths, gaps, and column counts for rounding wraps;
  - panel rules, equal row heights, and the collapse of emptied and nested grids.
- Cover schema functions (rebuilds behind the same objects, the previous build stopped, the locale kept), shared filter keys and their conflicts, conditions, controls, injection, and the page shell in DOM tests, and the inference of functions, filters, and handles in type tests.
- CI and the release workflow install the browsers.
- Give the WebKit grid sweep, which forces about 28,000 layouts, a 60 s timeout.

### 📖 Documentation

- Document schema and view functions, inline filters and their controls, injection, the page, presets, remote pickers, formats, conditions, and the grid model in the consumer dashboard skill. The maintainer references cover the runtime and its tests.
- Compose both playgrounds' dashboards from view functions with inline filters; each page only instantiates a dashboard and binds `UiDashboardPage`.
- Document the form keyboard contract: Enter submits from a single-line field through the form lifecycle, and Tab moves through every focusable control, including checkboxes.

### ❤️ Contributors

- THAO-Cyprien

## v1.2.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.1.0...v1.2.0)

Version 1.2.0 lets table option filters load their options page by page from the server, the way the form engine's remote options already do, and fixes two layout issues found while reviewing the dashboard playground.

### Migration notes

- **Additive release:** no existing public API changes behaviour. `source.query` keeps loading the whole option list in one request.
- **Scrollbars:** the module's global scrollbar styles now use the standard `scrollbar-width` / `scrollbar-color` properties where the browser supports them. Platforms with overlay scrollbars (macOS) draw them over the content again instead of reserving an 11px gutter in every scroll container, so layouts that compensated for that gutter can drop the compensation.

### 🚀 Enhancements

#### Table filters

- Add `source.remote` on option filters: `load({ search, page })` returns a query definition for one page (`{ options, hasMore }` or `{ options, nextCursor }`, the shared `RemoteOptionsResult` contract), with server-side search (`search.debounce`, `search.minLength`) and page or cursor `pagination`. It takes precedence over `options` and `query`.
- Load the next page ahead of the scroll (three viewport heights by default, `pagination.prefetchDistance` in pixels to tune), with inline loading rows and an inline retry instead of a load-more button.
- Add `resolveSelected({ values })` for committed values the loaded pages do not contain: a table-level registry labels them in tags, panel chips, and the mobile filter sheet, and `prefetchTable` warms the query for values in the URL. Picked values stay listed at the top of the editor, even when the current search does not return them.
- Count paged options through the filter's own `source.facet.query`, once per loaded page, with that page's values in the new facet descriptor field `values`. Remote tables no longer take these counts from the main request, which cannot count options it never lists; rows show a placeholder until their page is counted.

#### Shared and playgrounds

- Move the page/cursor next-page helper to `shared/utils/remote-options.ts`; the dashboard's remote params use it.
- Page the default playground's remote company filter over 64 demo companies, with local endpoints for paged options, selected labels, and per-page counts.
- Redesign the custom playground dashboard controls: a pinned filter bar of uniform "Name value" pills with a reset, page actions in the title row (icon buttons on phones), view tabs that scroll instead of wrapping, and dense filter menus.

### 🩹 Fixes

- **shared:** Draw scrollbars over the content instead of reserving a gutter (see migration notes).
- **dashboard:** Frame feed events evenly on hover: rows pad 8px above and below, the timeline rail runs through the padding, and the skeleton matches.

### ❤️ Contributors

- THAO-Cyprien

## v1.1.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.0.1...v1.1.0)

Version 1.1.0 adds the dashboard engine, the third runtime domain next to forms and tables. A dashboard is declared once as a typed schema (URL-synced params, staged queries, derived values, optional views) and composed in the template from generic blocks that bring their own loading skeleton, scoped error with retry, empty state, refresh indicator, card menu, and actions. Typing flows from each query result to the accessors written in the template, so a wrong field is a compile error.

### Migration notes

- **Additive release:** no existing public API changes behaviour.
- **Charts:** the chart blocks render with unovis, a new optional peer dependency. Install `@unovis/vue` and `@unovis/ts` (`>=1.6.0`) to use `BarChart`, `LineChart`, `ComboChart`, and `DonutChart`; every other block works without them.
- **Shared contracts:** the form's `FormRemoteOptionsPage`, `FormRemoteCursorOptionsPage`, `FormRemoteOptionsResult`, `FormRemotePagination`, and `FormRemoteSearch` types are now deprecated aliases of the shared `RemoteOptions*` contract, and `TableQueryDefinition` aliases the shared `QueryDefinition`. Existing imports keep working.

### 🚀 Enhancements

#### Dashboard schema and runtime

- Add `defineDashboardSchema(...)` and `useDashboard(...)` (auto-imported, `nuxt-ui-tools/dashboard` entrypoint): a facade with no `.value`, where params are writable `v-model` targets and every query or derived value can be bound to a block.
- Add typed, URL-synced params: `string`, `number`, `boolean`, `date`, `dateRange`, `enum`, `options`, `remote` (searchable, paginated, with selected-value hydration), `comparison`, and `custom` codecs, with `multiple`, `defaultValue` narrowing, `urlKey`, `omitDefault`, and `historyMode`. Option-backed params expose handles ready for `USelect` / `USelectMenu`.
- Add staged queries: `essential` (drives the dashboard state), `background` (waits for essentials to settle), and `deferred` (fetches when a block nears the viewport, on mount, or manually), with `requires` gating that narrows dependent queries, `enabled`, `defaultValue`, and previous-data retention.
- Add derived values: each entry is a resource whose state follows the sources it actually read.
- Add optional views (tabs) with their own params and queries: a view's queries stay idle until it opens once, then stay warm; the current view is in the URL and in history.
- Add widget-scoped params on queries, URL-synced under the query (`<view>.<query>.<param>`), for per-card state such as a table sort or a segment tab.
- Add readable URL keys named after the schema (`year`, `view`, `consumption.currency`), `urlPrefix` for several dashboards on one page, and compile-time plus runtime guards against reserved or colliding keys.
- Add `updatedAt` on every resource, derived value, view, and the dashboard (the oldest fetch on screen), single-flight `refresh()`, and `autoRefresh`: a schema default, a writable facade member kept in the URL (`refresh`), applied as a `refetchInterval` on every active query and paused in background tabs.
- Add comparison periods: `p.comparison()` (`'previous' | 'year' | 'none'`, localized option labels) and `resolveDashboardComparisonRange(range, mode)` (calendar days, Feb 29 falls back to Feb 28).

#### Dashboard blocks

- Add `DashboardGrid` with responsive column and row spans, `cards` and `panels` variants (joined cells separated by rules), and nested grids for split cards; grids pass `menu` and `freshness` to their blocks.
- Add `DashboardStat` with deltas (direction and good/bad color), captions, sparklines as area, line, or mini bars, goal progress, status badges, and `compare` (default delta and "vs … previous period" caption); `DashboardStats` for several figures from one source (deltas, progress, badges; plain, divided, or tile layouts); and `DashboardGauge` (arc or ring, target tick, threshold colors).
- Add unovis charts behind an async renderer seam: `DashboardBarChart`, `DashboardLineChart`, `DashboardComboChart` (bars and lines on two value axes), and `DashboardDonutChart`, with accessor-based series, stacking, areas, reference lines, comparison lines, per-series comparison periods (faded bars or dashed lines), `highlight`, value `labels`, and round axes for negative values.
- Add `DashboardList` (avatars, codes, icons, progress rings, shares, deltas), `DashboardBars`, `DashboardPairedBars`, `DashboardFunnel`, and `DashboardStackBar`.
- Add `DashboardAlerts` (severity-sorted rows with actions and an all-clear state), `DashboardFeed` (a timeline with day headings and live relative times), and `DashboardTable` (text, number, delta, percent, and inline bar columns, `v-model:sort`, sticky header, `#cell-<key>` slots).
- Add `DashboardWidget` for custom content with the same states, `DashboardCard` for fully custom cards, `DashboardTabs` (a typed tab strip for widget params or local switches), `DashboardRefresh` (refresh button, auto-refresh menu, "Updated …"), `DashboardRelativeTime`, `DashboardLegend`, and `DashboardTotal`.
- Add automatic states on every block: shaped skeletons (values never in the DOM while loading), a retryable error scoped to the block, empty states, and a background refresh bar that keeps stale values readable.

#### Dashboard cards and interaction

- Add card menus: a data table view, CSV export (locale-aware separators and decimals), an expand dialog, custom Nuxt UI items, or a function of the block's context (`title`, `table()`, `download()`, `expand()`).
- Add card `actions` (header buttons, or full-width buttons under the content) and a `freshness` line ("Updated 3 min ago") on one shared clock.
- Add `select` on every row and chart block (charts select by click or tap position), `selected` to show the stored value (row tint and accent, faded bars and segments, a band on line charts), and `rowActions` (inline icon buttons and a `⋮` menu) on list, bars, alerts, feed, and table rows.
- Add theming through `--nut-dash-*` tokens mapped onto Nuxt UI (a default palette that stays distinct on the stock theme, dark mode included) and class overrides layered library defaults → `appConfig.nuxtUiTools.dashboard` → the block's `ui` prop.
- Add English and French messages for every dashboard string.

#### Shared, docs, and playgrounds

- Share the query definition and remote-option contracts between the form, table, and dashboard runtimes.
- Add the dashboard consumer skill (schema, params, blocks) and the maintainer runtime reference.
- Add dashboard examples to the playground (analytics with two views, a single-view schema, and an operations dashboard on the stock theme) and reproduce the identity4 analytics design in `playground-table`, with an Opérations tab for the operational features.

### ❤️ Contributors

- THAO-Cyprien

## v1.0.1

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v1.0.0...v1.0.1)

### Enhancements

- **form:** Add live, localized password requirement feedback without replacing native Regle validation ownership.

### Fixes

- **form:** Use native Regle validators as the single validation contract and skip masking for native inputs that do not configure a mask.
- **table:** Keep runtime context out of remote transport payloads while preserving row inference for inline and external query functions.
- **table:** Resolve facet-backed options once, hide unavailable facet counts, restore layout-specific sorting, and render row scope through Vue slots.
- **table:** Preserve responsive controls, selection context, independently wrapped filter tags, and list chrome when replacement queries fail.
- **table:** Keep the background progress line visible beneath populated table headers and let refresh icons complete their current rotation when loading finishes.

### Contributors

- THAO-Cyprien

## v1.0.0

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v0.1.3...v1.0.0)

Version 1.0.0 promotes the form and table engines from their initial public runtime to the stable package contract. It consolidates more than 200 commits across the runtime, public types, tests, consumer skills, and two integration playgrounds.

### Migration notes

- **Runtime baseline:** Raise the supported stack to Nuxt `>=4.5.2`, Nuxt UI `>=4.10.0`, Vue `>=3.5.41`, Vue Router `>=4.6.4`, TanStack Vue Query `>=5.101.4`, Tailwind CSS `>=4.3.3`, and TypeScript `>=5.9.0`.
- **Form schemas:** Move Nuxt UI control-specific options into each field's `props` object. Field behavior, layout, validation, option loading, and presentation remain schema-owned through their dedicated contracts.
- **Form controller:** Replace the ref-driven `useFormSubmit(...)` helper with `useForm(...)`, which now owns typed submission state, handlers, validation, navigation, and rendered runtime binding through one controller.
- **Table schemas:** Adopt the rebuilt data-list, column, filter, action, selection, summary, layout, and locale contracts. Define sources inline with `source: tableSource({ ... })` so query results drive row inference without manual source annotations; consumers using low-level runtime internals should migrate to the public schema builders, `useTable(...)`, composed DataList components, and exposed table API.
- **Components:** Keep the public Nuxt component names stable while normalizing internal component files to kebab-case and expanding the composed DataList component family.
- **Publishing:** Add the `query-prefetch` package entrypoint and auto-imports. The spreadsheet engine remains internal and is not part of the public 1.0.0 surface.

### 🚀 Enhancements

#### Form engine

- Add Regle-backed validation with field-level `required` flags, native and async validators, pending state, blocking custom errors, submit integration, and validation triggers that respect interactive overlays.
- Add field-scoped form APIs, awaited reset with tracked effects, dependency synchronization that ignores unchanged values, and state/output inference across nested, repeated, and variant fields.
- Rebuild remote option ownership around Query options with search, pagination, selected-value hydration, previous-data retention, explicit loading/error states, dedicated creation flows, and viewport-driven prefetching.
- Add lazy remote hierarchy roots and children, scroll-driven pagination, selection controls, selected-path hydration, and stable option ordering while editors are open.
- Rebuild the date family on Nuxt UI calendar and time primitives: date, range, month, month range, year, datetime, datetime range, manual entry, masks, presets, default times, and min/max validation.
- Expand repeated fields with `array-collapse`, `array-primitive`, list, tabs, steps, variants, and table presentations; configurable actions; drag/reorder; append-and-activate; invalid-item reveal; sticky table actions; click-to-edit primitive previews; and stable active panes.
- Add the tabs and section container kinds, schema eyebrow/description/header controls, left-label layouts, field widths, tooltip/modal descriptions, and consistent full-row ownership for structural fields.
- Expand input contracts with text masks and case tokens, prefixes/suffixes, number formatting, textarea sizing/counts, radio variants, option icons, select limits, info options, and password/phone refinements.
- Rebuild file and upload controls with dropzones, replaceable single-file rows, custom rows, previews, downloads, deletion, progress, and overlay-safe focus behavior.
- Add modal size presets, shared control sizing, scroll shadows, overlay veils, inset scrollbars, and consistent Nuxt UI `props` passthrough for every field kind.

#### Table engine

- Rebuild the DataList schema, locale, runtime state, root configuration merge, TanStack adapter, and public API inference around composable table, grid, and mobile surfaces.
- Add the inline `tableSource(...)` inference boundary so client and remote query results propagate through columns, filters, actions, and page context without separately typed source constants.
- Add first-class local, remote offset, and cursor/infinite data modes with exact counts, embedded facets, previous-data retention, initial skeleton rows, non-destructive refresh/loading states, and contained virtualization.
- Add schema-owned row, toolbar, and bulk actions; selection scopes; public action state/execution APIs; dropdown/toolbar renderers; and a floating selection action bar.
- Add summaries, virtualized table and grid renderers, stable row heights, sticky headers, contained horizontal scrolling, and row/card motion during sort and filter transitions.
- Add route-aware `prefetchTable(...)` coverage for layout, pagination, sorting, search, filters, facets, option queries, runtime context, and page-context data.
- Rebuild filter tags, triggers, pickers, match modes, live/staged panels, the slideover flow, facet counts, result counts, and text/number/date editors, including mobile filter sheets.
- Rebuild sort, column, layout, and row-action controls with mobile sheets, shared sort panels, persistent open-state behavior, accessible titles, and responsive layouts.
- Persist column order, visibility, pinning, and widths in a cookie, while retaining schema defaults and keeping pin/resize/header geometry aligned with body cells.
- Introduce XS/SM/MD/LG/XL sizing across search, tags, panels, menus, headers, rows, grids, pagination, and composed controls.

#### Query prefetch, module, and playgrounds

- Add route-aware query prefetch plans, staged dependencies, automatic NuxtLink integration, `prefetchPage(...)`, and a public `query-prefetch` runtime entrypoint.
- Fix Nuxt app imports and runtime Tailwind source registration for current Nuxt UI CSS generation.
- Replace the original playground switcher with hierarchical navigation and focused form, validation, settings, table data-mode, filter, action, and composition routes.
- Add a second Atelier-style table/form playground with accounts and audit scenarios, responsive/mobile acceptance surfaces, and reference captures.
- Back remote table demos with Drizzle ORM, SQLite, and `drizzle-resource`, including offset and cursor/infinite examples.
- Tighten the internal spreadsheet schema, row parsing, validation, reference resolution, import orchestration, review, and preview contracts without publishing the spreadsheet entrypoint.

### 🩹 Fixes

- **form:** Stabilize focus and overlay ownership so popovers, drawers, modals, and provider overlays no longer trigger premature validation or lose focus unexpectedly.
- **form:** Fix remote option load-more ownership so menus fetch from their scroll viewport, preserve open-session option order, and do not let stale or unchanged dependency values restart work.
- **form:** Fix password visibility configuration typing, text-mask enforcement, date bounds, grouped/array child rendering, and nested layout ownership.
- **form:** Fix single-file dropzones so replacement stays inside the field row instead of overlaying the page.
- **table:** Keep existing rows visible during page/filter/sort/search changes and use Nuxt UI's built-in loading indicator instead of replacing populated tables with skeletons.
- **table:** Fill initial table loading space with the correct number of skeleton rows and use a non-destructive bottom loader for infinite mode.
- **table:** Fix sticky headers by making the DataList viewport the scroll owner, stabilize row heights during horizontal scrolling, and keep virtualized table/grid content contained.
- **table:** Correct `isNot` client filtering, option-count visibility, selection pressed state, filter-tag leave layout, sort-menu interaction, page-size width, and mobile sheet height.
- **table:** Honor schema-owned responsive header controls and pagination visibility flags across the default composed DataList surface.
- **table:** Hydrate cursor-prefetched data under the infinite-query cache key and shape consumed by the runtime, including page-context rows.
- **table:** Align sortable headers with cell content while retaining padded hover affordances, and keep column order and pinned option placement stable during interaction.
- **module:** Fix runtime Tailwind source injection against current Nuxt UI CSS generation.
- **module:** Restore public component registration after normalizing source filenames to kebab-case.
- **query-prefetch:** Import the Nuxt plugin helper from the correct application boundary.
- **tests:** Keep pure runtime utilities isolated from Nuxt app-only imports so the test projects run cleanly under Nuxt 4.5+.
- **tests:** Typecheck both integration playgrounds in local and CI release gates.

### 🧰 Developer experience

- Strengthen query-state inference, typed locale contracts, shared runtime predicates, form/table/spreadsheet boundaries, and public API inference to reduce widening and unsafe casts.
- Add a DOM Vitest project, Nuxt UI stubs, and dedicated table/form harnesses covering runtime internals, renderers, summaries, filters, selection, layouts, submission, dependencies, arrays, and overlays.
- Adopt the Ultracite Oxlint preset and repository-specific type-safety rules, then normalize component/test naming and canonical formatting.
- Expand consumer skills for form validation/options, table actions/selection/filters/data modes, and query prefetching; add internal playground routing guidance.

### ❤️ Contributors

- THAO-Cyprien

## v0.1.3

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v0.1.2...v0.1.3)

### 🩹 Fixes

- **table:** Treat filter defaults as baseline ([f1f518b](https://github.com/ChronicStone/nuxt-ui-tools/commit/f1f518b))

### ❤️ Contributors

- THAO-Cyprien

## v0.1.2

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v0.1.1...v0.1.2)

### 🩹 Fixes

- **table:** Keep renderer states exclusive ([0ae58a5](https://github.com/ChronicStone/nuxt-ui-tools/commit/0ae58a5))

### ❤️ Contributors

- THAO-Cyprien

## v0.1.1

[compare changes](https://github.com/ChronicStone/nuxt-ui-tools/compare/v0.1.0...v0.1.1)

### 🚀 Enhancements

- **table:** Expose composable data list styling ([eb08d53](https://github.com/ChronicStone/nuxt-ui-tools/commit/eb08d53))
- **table:** Polish data list filters and runtime integration ([4674867](https://github.com/ChronicStone/nuxt-ui-tools/commit/4674867))

### 🩹 Fixes

- **form:** Polish field behavior and semantics ([c49ca2d](https://github.com/ChronicStone/nuxt-ui-tools/commit/c49ca2d))

### ❤️ Contributors

- THAO-Cyprien

## v0.1.0

This is the first public release of `nuxt-ui-tools`.

### Features

- Add a schema-driven table runtime with local and remote data, typed query state, filters, facets, selection, pagination, grid rendering, and row actions.
- Add a schema-driven form runtime with typed state and output inference, validation, layouts, provider overlays, actions, dynamic options, repeatable fields, hierarchy selection, matrix inputs, and polished Nuxt UI field components.
- Add typed runtime translations, responsive breakpoint helpers, typed URL state, curated Nuxt auto-imports and components, consumer skills, and an integration playground.
- Publish explicit `form`, `i18n`, `query-state`, `shared`, and `table` runtime entrypoints while keeping the spreadsheet import engine internal.

### Fixes

- Keep pure table utilities isolated from Nuxt runtime entrypoints so the full test suite can run without loading application-only modules.
