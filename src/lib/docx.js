/* ------------------------------------------------------------------
 * 极简 ZIP 读取器：只支持 store(0) 与 deflate(8)
 * 用途：从 .docx（本质是 zip）里取出 word/media/* 内嵌图片
 * 只用浏览器原生 API（DecompressionStream），不引入任何依赖
 * ------------------------------------------------------------------ */

const EOCD_SIG = 0x06054b50
const CEN_SIG = 0x02014b50
const LOC_SIG = 0x04034b50

function mimeOf(name) {
  const ext = name.split('.').pop()?.toLowerCase() ?? ''
  const map = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    bmp: 'image/bmp',
    webp: 'image/webp',
    svg: 'image/svg+xml',
    emf: '',
    wmf: ''
  }
  return map[ext] ?? ''
}

function toBase64(bytes) {
  let bin = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk))
  }
  return btoa(bin)
}

/* 读取 zip 中央目录 */
function readCentralDirectory(view, bytes) {
  let eocd = -1
  const min = Math.max(0, bytes.length - 66000)
  for (let i = bytes.length - 22; i >= min; i--) {
    if (view.getUint32(i, true) === EOCD_SIG) {
      eocd = i
      break
    }
  }
  if (eocd < 0) return []

  const count = view.getUint16(eocd + 10, true)
  let off = view.getUint32(eocd + 16, true)
  const entries = []
  const dec = new TextDecoder()

  for (let n = 0; n < count; n++) {
    if (off + 46 > bytes.length) break
    if (view.getUint32(off, true) !== CEN_SIG) break
    const method = view.getUint16(off + 10, true)
    const compSize = view.getUint32(off + 20, true)
    const nameLen = view.getUint16(off + 28, true)
    const extraLen = view.getUint16(off + 30, true)
    const commentLen = view.getUint16(off + 32, true)
    const localOff = view.getUint32(off + 42, true)
    const name = dec.decode(bytes.subarray(off + 46, off + 46 + nameLen))
    entries.push({ name, method, compSize, localOff })
    off += 46 + nameLen + extraLen + commentLen
  }
  return entries
}

async function inflateRaw(bytes) {
  const ds = new DecompressionStream('deflate-raw')
  const stream = new Blob([bytes]).stream().pipeThrough(ds)
  const buf = await new Response(stream).arrayBuffer()
  return new Uint8Array(buf)
}

/**
 * 提取 docx 内嵌图片
 * @param {File} file .docx 文件
 * @returns {Promise<{name:string, mime:string, dataUrl:string}[]>}
 */
export async function extractDocxImages(file) {
  try {
    const buf = await file.arrayBuffer()
    const bytes = new Uint8Array(buf)
    const view = new DataView(buf)
    const entries = readCentralDirectory(view, bytes)
    const media = entries.filter((e) => /^word\/media\//i.test(e.name))

    const out = []
    for (const e of media) {
      const mime = mimeOf(e.name)
      if (!mime) continue
      const lo = e.localOff
      if (lo + 30 > bytes.length) continue
      if (view.getUint32(lo, true) !== LOC_SIG) continue
      const lNameLen = view.getUint16(lo + 26, true)
      const lExtraLen = view.getUint16(lo + 28, true)
      const start = lo + 30 + lNameLen + lExtraLen
      const raw = bytes.subarray(start, start + e.compSize)

      let outBytes
      if (e.method === 0) {
        outBytes = raw
      } else if (e.method === 8) {
        try {
          outBytes = await inflateRaw(raw)
        } catch {
          continue
        }
      } else {
        continue
      }

      out.push({
        name: e.name.split('/').pop() ?? e.name,
        mime,
        dataUrl: `data:${mime};base64,${toBase64(outBytes)}`
      })
    }
    return out
  } catch {
    return []
  }
}

/**
 * 判断是不是图片文件
 */
export function isImageFile(file) {
  if (!file) return false
  const type = file.type ?? ''
  if (type.startsWith('image/')) return true
  return /\.(jpe?g|png|gif|bmp|webp|heic)$/i.test(file.name ?? '')
}
