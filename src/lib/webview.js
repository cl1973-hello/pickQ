// Run before React, including on WebViews too old to parse modern library code.
import 'core-js-bundle/minified.js'

// PDF.js reads packed CMaps through Response.bytes(), absent on older WebViews.
if (typeof Response !== 'undefined' && !Response.prototype.bytes) {
  Object.defineProperty(Response.prototype, 'bytes', {
    configurable: true,
    writable: true,
    async value() { return new Uint8Array(await this.arrayBuffer()) },
  })
}

// WebView 70 supports AbortController but lacks the synchronous cancellation check.
if (typeof AbortSignal !== 'undefined' && !AbortSignal.prototype.throwIfAborted) {
  Object.defineProperty(AbortSignal.prototype, 'throwIfAborted', {
    configurable: true,
    writable: true,
    value() {
      if (this.aborted) throw this.reason !== undefined ? this.reason : new DOMException('已取消', 'AbortError')
    },
  })
}

if (!crypto.randomUUID) {
  crypto.randomUUID = () => {
    const bytes = crypto.getRandomValues(new Uint8Array(16))
    bytes[6] = (bytes[6] & 15) | 64
    bytes[8] = (bytes[8] & 63) | 128
    return Array.from(bytes, (b,i) => ([4,6,8,10].includes(i) ? '-' : '') + b.toString(16).padStart(2,'0')).join('')
  }
}
for (const method of ['text','arrayBuffer']) {
  if (!Blob.prototype[method]) Blob.prototype[method] = function () { return new Response(this)[method]() }
}
const flex = document.createElement('div')
flex.style.cssText = 'position:absolute;visibility:hidden;display:flex;flex-direction:column;row-gap:1px'
flex.append(document.createElement('div'),document.createElement('div'))
document.body.append(flex)
document.documentElement.classList.toggle('no-flex-gap',flex.scrollHeight !== 1)
flex.remove()
