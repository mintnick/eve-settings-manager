// Preset group colors, in the order they are handed out to new groups.
// Blue comes late because it is the profile color.
export const GROUP_COLORS = [
  '#3fae3f', '#e0912f', '#9b5de5', '#14a3a8', '#e05299', '#d4b020',
  '#e5533d', '#8bc34a', '#a1714f', '#7c83db', '#4f8ff7', '#8c8a8c',
]

/** First color not in use yet; once all are taken, the least used one. */
export function nextGroupColor(used: string[]): string {
  const count = (c: string) => used.filter(u => u === c).length
  return GROUP_COLORS.reduce((best, c) => count(c) < count(best) ? c : best)
}
