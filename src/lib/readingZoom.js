export function normalizeZoom(value) {
  return Number.isFinite(value) ? Math.max(-200, Math.min(200, Math.round(value))) : 0
}

// Keep the whole negative half of the dial usable without collapsing the card.
export function zoomScale(value) {
  const percent = normalizeZoom(value)
  return 1 + percent / (percent < 0 ? 400 : 100)
}

export function zoomPercent(scale) {
  return normalizeZoom((scale - 1) * (scale < 1 ? 400 : 100))
}

export function zoomPrefs(prefs) {
  const value = prefs?.readingZoom
  // Signed percentages overlap legacy values, so never infer the version from size.
  const readingZoom = prefs?.readingZoomVersion === 2
    ? normalizeZoom(value)
    : Number.isFinite(value) && value >= 50 && value <= 300 ? zoomPercent(value / 100) : 0
  return { readingZoom, readingZoomVersion: 2 }
}

export const zoomLabel = value => (value > 0 ? '+' : '') + value + '%'

// WebView 70 reports client rects in the zoomed element's local coordinates.
// Modern Chromium already returns viewport pixels. Compare the explicit card
// width with both possibilities before converting the card or its ink layer.
export function readingBounds(el) {
  const card = el.closest('.reading-card')
  const rect = el.getBoundingClientRect()
  if (!card) return rect
  const zoom = Number(card.style.zoom)
  const width = parseFloat(card.style.width)
  if (!zoom || zoom === 1 || !width) return rect
  const measured = card === el ? rect.width : card.getBoundingClientRect().width
  if (Math.abs(measured - width * zoom) <= Math.abs(measured - width)) return rect
  return { left:rect.left*zoom, top:rect.top*zoom, width:rect.width*zoom, height:rect.height*zoom }
}
