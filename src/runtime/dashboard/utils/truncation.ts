/**
 * On hover, gives an item the full text of its cut labels (`data-dash-truncate`) as its title, so a
 * truncated account or KPI name reads in full, even under a row's full-size link or button. Labels
 * that fit leave no title.
 */
export function revealTruncatedTitle(event: Event) {
  const item = event.currentTarget
  if (!(item instanceof HTMLElement)) return
  const cut = [...item.querySelectorAll<HTMLElement>('[data-dash-truncate]')].filter(
    (label) => label.scrollWidth > label.clientWidth + 1,
  )
  const text = cut.map((label) => label.textContent?.replace(/\s+/gu, ' ').trim()).filter(Boolean)
  if (text.length) item.title = text.join(' · ')
  else item.removeAttribute('title')
}
