import { attr, child, children } from './docxXml.js'

const symbols = {
  '−':'-', '＋':'+', '＝':'=', '×':'\\times', '÷':'\\div', '·':'\\cdot', '±':'\\pm',
  '≤':'\\le', '≥':'\\ge', '≠':'\\ne', '≈':'\\approx', '∞':'\\infty', '∈':'\\in',
  '→':'\\to', '∂':'\\partial', '∑':'\\sum', '∫':'\\int', '∏':'\\prod', '√':'\\surd',
  '…':'\\ldots', '⋯':'\\cdots', '∇':'\\nabla', '∧':'\\land', '∨':'\\lor',
  '⁡':'', '⁢':'', '​':'', '\\':'\\backslash', '$':'\\text{\\char36}', '^':'\\wedge',
  '~':'\\sim', 'ϕ':'\\phi', 'ς':'\\varsigma', 'ϵ':'\\epsilon',
}
const greek = 'alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi o pi rho sigma tau upsilon phi chi psi omega'.split(' ')
Array.from('αβγδεζηθικλμνξοπρστυφχψω').forEach((c,i) => {
  symbols[c] = i === 14 ? 'o' : '\\' + greek[i]
})
for (const name of ['Gamma','Delta','Theta','Lambda','Xi','Pi','Sigma','Upsilon','Phi','Psi','Omega'])
  symbols['αβγδεζηθικλμνξοπρστυφχψω'[greek.indexOf(name.toLowerCase())].toUpperCase()] = '\\' + name

function literal(text) {
  return Array.from(text, c => {
    if (/[{}%#&_]/.test(c)) return '\\' + c
    if (/\s/.test(c)) return ' '
    const v = symbols[c] ?? c
    return /^\\[a-z]+$/i.test(v) ? v + ' ' : v
  }).join('')
}

function convert(node, depth = 0) {
  if (!node) return ''
  const tag = node.localName
  if (tag === 't' || depth > 100) return literal(node.textContent)
  const render = n => convert(n, depth + 1)
  const part = name => render(child(node, name)).trim()
  const prop = (name, fallback) => attr(child(child(node, tag + 'Pr'), name)) ?? fallback
  switch (tag) {
    case 'f': return '\\frac{' + part('num') + '}{' + part('den') + '}'
    case 'sSup':
    case 'sSub':
    case 'sSubSup':
    case 'nary': {
      const sub = part('sub'), sup = part('sup')
      const op = tag === 'nary' ? literal(prop('chr', '∫')).trim() : '{' + part('e') + '}'
      return op + (sub ? '_{' + sub + '}' : '') + (sup ? '^{' + sup + '}' : '') +
        (tag === 'nary' ? ' ' + part('e') : '')
    }
    case 'rad': {
      const degree = part('deg')
      return '\\sqrt' + (degree ? '[' + degree + ']' : '') + '{' + part('e') + '}'
    }
    case 'd':
      return literal(prop('begChr','(')) +
        children(node,'e').map(render).join(literal(prop('sepChr','|'))) + literal(prop('endChr',')'))
    case 'm':
      return '\\begin{matrix}' + children(node,'mr').map(row =>
        children(row,'e').map(e => render(e).trim()).join(' & ')).join(' \\\\ ') + '\\end{matrix}'
    default:
      return Array.from(node.childNodes, n => n.nodeType === 1 ? render(n) :
        n.nodeType === 3 && n.nodeValue.trim() ? literal(n.nodeValue) : '').join('')
  }
}

export function ommlToLatex(node) {
  try { return convert(node).trim() }
  catch { return literal(node?.textContent || '').trim() }
}

// Stop at the math boundary so nested m:r and m:oMath are never read twice.
export function* paragraphRuns(p) {
  const stack = Array.from(p.children).reverse()
  while (stack.length) {
    const n = stack.pop()
    if (n.localName === 'oMath' || n.localName === 'oMathPara') {
      const tex = ommlToLatex(n), mark = n.localName === 'oMath' ? '$' : '$$'
      if (tex) yield mark + tex + mark
    } else if (n.localName === 'r') yield n
    else for (let i = n.children.length - 1; i >= 0; i--) stack.push(n.children[i])
  }
}
