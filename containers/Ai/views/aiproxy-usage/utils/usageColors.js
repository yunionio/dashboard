// Align with the platform theme primary color and standard Ant Design palette.
export const USAGE_COLORS = [
  '#1890FF',
  '#13C2C2',
  '#52C41A',
  '#FAAD14',
  '#FF7A45',
  '#9254DE',
  '#F759AB',
  '#597EF7',
  '#FF4D4F',
  '#36CFC9',
  '#FFA940',
  '#A0D911',
]

export const OTHER_COLOR = '#D9D9D9'

export function colorForIndex (index) {
  if (index < USAGE_COLORS.length) return USAGE_COLORS[index]
  return OTHER_COLOR
}

export function buildApiKeyColorMap (keys) {
  const ids = Array.from(new Set((keys || []).map(key => String(key || '').trim()).filter(Boolean))).sort()
  const map = {}
  ids.forEach((id, index) => {
    map[id] = colorForIndex(index)
  })
  return map
}

export function buildCategoryColorMap (totals = {}) {
  const ids = Object.keys(totals || {}).sort((a, b) => (Number(totals[b]) || 0) - (Number(totals[a]) || 0) || a.localeCompare(b))
  const map = {}
  ids.forEach((id, index) => {
    map[id] = colorForIndex(index)
  })
  return map
}
