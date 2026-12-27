# Table Selection

Selection is configured through `selection` and related table behavior.

## Example

```ts
selection: {
  mode: 'auto',
  scope: 'all',
}
```

## What `mode` Means

- `false`: disable selection
- `true`: always enable selection
- `'auto'`: enable selection when the current schema and actions make it useful

## What `scope` Means

`scope` controls what the header "select all" checkbox targets in client tables:

- `'page'`: only the current paginated page
- `'all'`: all filtered rows across the current client dataset

Example:

```ts
selection: {
  mode: 'auto',
  scope: 'all',
}
```

Important rule:

- `scope` is only meaningful for client tables
- remote tables stay page-scoped
- if `scope` is omitted, client tables default to `'all'`

## Typical Usage With Bulk Actions

```ts
const schema = defineTableSchema({
  tableKey: 'employees',
  rowKey: 'id',
  source: tableSource({
    mode: 'client',
    query: () => ({
      queryKey: ['employees'],
      queryFn: async () => rows,
    }),
  }),
  selection: {
    mode: 'auto',
    scope: 'all',
  },
  actions: [
    {
      key: 'archive',
      label: 'Archive selected',
      requiresSelection: true,
      action: async ({ selectedRows }) => {
        await archiveEmployees(selectedRows.map((row) => row.id))
      },
    },
  ],
  table: {
    columns: (column) => [column.field('fullName', { label: 'Employee' })],
  },
})
```

Selection is most useful when your table supports:

- row selection
- bulk workflows
- action toolbars

With the default `'auto'` mode, the selection column is omitted when the schema has
no bulk actions. Toolbar and row actions do not imply row selection. Set
`selection.mode` to `true` when an application needs selection for a custom workflow
that is not represented by bulk actions.

## Selection On The Board

A board whose cards can move is selectable by default, so several cards travel together: dragging one of the selected cards takes the others along, and the selection bar offers « Move to ». The checkbox replaces the card's `leading` tile on hover. `selection: { mode: false }` turns it off.

## Selection In The Grid

When selection is on, every grid card carries a checkbox in its top-right corner (a 44px touch target) and a « select all » row sits above the cards. The checkbox belongs to the library's card shell, so it appears around any `renderItem`, including a custom card, and takes no room in the card's layout. They edit the same selection as the table, so the selection bar and bulk actions appear the same way. Cards without selection stay unchanged. Style the select-all row with `ui.grid.ui.selectAll`; a selected card carries `data-selected="true"`.

To place the checkbox yourself, turn the corner one off and use `selection` from the `renderItem` params:

```ts
grid: {
  selectControl: false,
  renderItem: ({ row, selection }) => h(ContactCard, { row }, () => selection.renderControl()),
},
```

`selection` holds `enabled`, `selected`, `toggle()` and `renderControl()`, which draws the library's checkbox named after the row (it renders nothing when selection is off).

## Accessible Names

Row controls read the record they act on. Set `rowLabel` on the schema so a screen reader hears "Select Fleury SCS" and "Actions for Fleury SCS" instead of a bare checkbox:

```ts
rowLabel: (row) => row.name,
```

Return `null`, `undefined`, or a blank string for a record that has no name, and the controls fall back to its position on the page ("Select row 3"). The names follow the locale. The header checkbox is named "Select all rows" and the mobile actions sheet takes the record's name as its title.
