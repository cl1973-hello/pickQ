export const tablePattern=/^[ \t]*\|[^\n]*\|[ \t]*\n[ \t]*\|(?:[ \t]*:?-{3,}:?[ \t]*\|){2,}[ \t]*(?:\n[ \t]*\|[^\n]*\|[ \t]*)+/gm
export const cells=line=>line.trim().slice(1,-1).split('|').map(s=>s.trim())
export function dataTable(rows){
  if(rows.length<2||rows[0].length<2||rows.some(r=>r.length!==rows[0].length)||
    /^(题号|序号|答案|题干|题型)$/.test(rows[0][0])||
    rows.flat().some(v=>/^(?:[A-H][.．、:：)）]|[（(][A-H][）)]|\d+[.、．]\D)/.test(v)))return ''
  const format=r=>'| '+r.map(v=>v.replaceAll('|','｜').replace(/\n/g,' ')).join(' | ')+' |'
  return [format(rows[0]),format(rows[0].map(()=> '---')),...rows.slice(1).map(format)].join('\n')
}
