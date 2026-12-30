// Namespace prefixes vary between Word and alternative DOCX writers.
export const children = (node, tag) => Array.from(node?.children || []).filter(n => n.localName === tag)
export const child = (node, tag) => children(node, tag)[0]
export const attr = (node, key = 'val') =>
  Array.from(node?.attributes || []).find(a => a.localName === key)?.value

function chinese(n) {
  const digits = '零一二三四五六七八九'
  if (!n) return digits[0]
  if (n >= 10000) return chinese(Math.floor(n / 10000)) + '万' +
    (n % 10000 ? (n % 10000 < 1000 ? '零' : '') + chinese(n % 10000) : '')
  let s = '', zero = false
  for (let i = 3; i >= 0; i--) {
    const d = Math.floor(n / 10 ** i) % 10
    if (!d) { zero = !!s; continue }
    if (zero) s += '零'
    if (d !== 1 || i !== 1 || s) s += digits[d]
    s += ['', '十', '百', '千'][i]
    zero = false
  }
  return s
}

export function numberText(n, fmt) {
  if (!Number.isSafeInteger(n) || n < 0) return ''
  if (fmt === 'decimal') return String(n)
  if (/^chineseCounting(Thousand)?$/.test(fmt)) return chinese(n)
  if (fmt === 'decimalEnclosedCircle')
    return n === 0 ? '⓪' : n > 50 ? '(' + n + ')' : String.fromCharCode((n <= 20 ? 0x245f : n <= 35 ? 0x323c : 0x328d) + n)
  if (!n) return ''
  let s = ''
  if (/^(upper|lower)Letter$/.test(fmt)) {
    // Word repeats the letter after Z (AA, BB, ...).
    if (n > 780) return ''
    s = String.fromCharCode(65 + (n - 1) % 26).repeat(Math.ceil(n / 26))
  } else if (/^(upper|lower)Roman$/.test(fmt) && n <= 3999) {
    for (const [v, symbol] of [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']]) {
      while (n >= v) { s += symbol; n -= v }
    }
  }
  return fmt.startsWith('lower') ? s.toLowerCase() : s
}

function alreadyNumbered(text, fmt, label) {
  const s = text.trimStart()
  if (s.startsWith(label) && (!/[\da-z.．]$/i.test(label) || /^\s/.test(s.slice(label.length)))) return true
  if (fmt === 'decimalEnclosedCircle' && /^[⓪①-⑳㉑-㉟㊱-㊿]/.test(s)) return true
  const match = s.match(/^[（(【\[]?\s*(\d+|[a-z]+|[零一二三四五六七八九十百千万]+|[①-⑳㉑-㉟㊱-㊿])\s*(?:[.．](?!\d)|[、:：)）】\]])/i)
  if (!match) return false
  const t = match[1]
  if (fmt === 'decimal') return /^\d+$/.test(t)
  if (fmt.endsWith('Letter')) return /^[a-z]$/i.test(t)
  if (fmt.endsWith('Roman')) return /^[ivxlcdm]+$/i.test(t)
  return fmt === 'decimalEnclosedCircle' ? /^[①-⑳㉑-㉟㊱-㊿]$/.test(t) : /^[零一二三四五六七八九十百千万]+$/.test(t)
}

function level(node, base = {}) {
  return {
    fmt: attr(child(node, 'numFmt')) ?? base.fmt ?? 'decimal',
    template: attr(child(node, 'lvlText')) ?? base.template,
    start: Number(attr(child(node, 'start')) ?? base.start ?? 1),
  }
}

// One independent state per concrete list, even for shared abstract definitions.
export function numbering(xml) {
  const root = xml?.documentElement, definitions = new Map(), lists = new Map()
  for (const def of children(root, 'abstractNum')) {
    const levels = new Map()
    for (const l of children(def, 'lvl')) levels.set(Number(attr(l, 'ilvl')), level(l))
    definitions.set(attr(def, 'abstractNumId'), levels)
  }
  for (const num of children(root, 'num')) {
    const levels = new Map(definitions.get(attr(child(num, 'abstractNumId'))))
    for (const override of children(num, 'lvlOverride')) {
      const i = Number(attr(override, 'ilvl'))
      const l = level(child(override, 'lvl'), levels.get(i))
      l.start = Number(attr(child(override, 'startOverride')) ?? l.start)
      levels.set(i, l)
    }
    lists.set(attr(num, 'numId'), { levels, counters: [] })
  }
  return (p,context) => {
    if (!lists.size) return ''
    const props = child(child(p, 'pPr'), 'numPr')
    const id = attr(child(props, 'numId')), list = lists.get(id)
    const i = Number(attr(child(props, 'ilvl')) ?? 0)
    if(context)context.depth=i
    const l = list?.levels.get(i)
    if (!l || id === '0' || !Number.isInteger(i) || i < 0 || i > 8) return ''
    const counters = list.counters
    counters.length = i + 1
    counters[i] = counters[i] == null ? l.start : counters[i] + 1
    if (l.fmt === 'bullet' || l.fmt === 'none' || !l.template) return ''
    let valid = true
    const label = l.template.replace(/%([1-9])/g, (_, digit) => {
      const j = Number(digit) - 1, ref = list.levels.get(j)
      const value = ref && numberText(counters[j] ?? ref.start, ref.fmt)
      if (!value) valid = false
      return value || ''
    }).trim()
    return valid && label && !alreadyNumbered(p.textContent, l.fmt, label) ? label + ' ' : ''
  }
}
