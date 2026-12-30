export const themes = {
  violet: '默认紫',
  'bamboo-celadon': '竹韵青瓷',
  paper: '纸墨书卷',
  'sakura-card': '落樱手账',
}
export function themeId(value) {
  return Object.hasOwn(themes, value)
    ? value
    : { teal: 'bamboo-celadon', amber: 'paper', blue: 'violet' }[value] || 'violet'
}
