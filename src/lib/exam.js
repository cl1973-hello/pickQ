import { accuracyOf, dateKey } from './stats.js'

export const clockText = seconds => [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
  .map(v => String(v).padStart(2, '0')).join('：')

// Only compare the submitted result. Never run expressions supplied in a deck.
export function matchesCalculation(input,expected){
  const normalize=value=>{
    const text=String(value??'').normalize('NFKC').trim().replace(/−/g,'-')
    const match=text.match(/^([+-]?)(\d*\.?\d+|\d+\.)([eE][+-]?\d+)?\s*([^\d\s.].*)?$/)
    if(!match)return text
    const [,sign,number,exp,unit]=match
    const [whole,fraction='']=number.split('.')
    const digits=(whole+fraction).replace(/^0+/,'')
    if(!digits)return '0 '+(unit||'')
    const significant=digits.replace(/0+$/,'')
    const power=Number(exp?.slice(1)||0)-fraction.length+digits.length-significant.length
    if(!Number.isSafeInteger(power))return text
    return (sign==='-'?'-':'')+significant+'e'+power+' '+(unit||'')
  }
  // Generated solutions include steps. Preserve them for review but grade the final value.
  const result = String(expected??'').match(/(?:^|\n|；)\s*最终结果[：:]\s*([^\n]+)$/)?.[1] ?? expected
  return !!String(input??'').trim()&&normalize(input)===normalize(result)
}

// Progress must not compare responses to the correct answer.
export function isAnswered(q, attempt, text) {
  if ((!attempt && !text) || q.ungradable) return false
  if (q.type === 'short') return !!attempt?.status
  if (q.type === 'calc') return !!(text?.[0] ?? attempt?.selected?.[0])?.trim()
  if (attempt?.status) return true
  if (q.type === 'fill') return !!q.accept?.length && q.accept.every((_,i) => !!text?.[i]?.trim())
  return !!attempt?.selected?.length
}

export function gradeExam(questions, attempts, fillText={}) {
  const answers = {}
  for (const q of questions) {
    const a = attempts[q.id]
    if (!isAnswered(q, a, fillText[q.id])) continue
    if(q.type==='short'){
      answers[q.id]={...a,selected:[fillText[q.id]?.[0]??a.selected?.[0]??'']}
    }else if(q.type==='calc'){
      const value=fillText[q.id]?.[0]?.trim()??a?.selected?.[0]
      answers[q.id]={selected:[value],status:matchesCalculation(value,q.answer[0])?'correct':'wrong'}
    }else if (a?.status) answers[q.id] = a
    else if (q.type === 'fill' && q.accept?.length) {
      const selected = q.accept.map((_,i) => fillText[q.id]?.[i]?.trim())
      const clean = s => s.toLowerCase().replace(/\s/g,'')
      const ok = q.accept.every((alts,i) => alts.some(x => clean(x) === clean(selected[i])))
      answers[q.id] = { selected, status: ok ? 'correct' : 'wrong' }
    } else {
      const ok = q.answer.length === a.selected.length && q.answer.every(k => a.selected.includes(k))
      answers[q.id] = { ...a, status: ok ? 'correct' : 'wrong' }
    }
  }
  return answers
}

// Legacy records predate the separate normal-mode progress indicator.
export const normalStatus = r => r && (Object.hasOwn(r,'normalStatus') ? r.normalStatus : r.status)

export function resetPractice(records, positions, questions, scopeId) {
  const next = {...records}
  const cursor = {...positions}
  const ids = new Set()
  for (const q of questions) {
    ids.add(q.id)
    const r=next[q.id]
    if (r) next[q.id]={...r,normalStatus:null,draft:undefined,written:undefined}
  }
  for (const [key,id] of Object.entries(cursor)) {
    if (!key.startsWith('read:') && (key===scopeId || ids.has(id))) delete cursor[key]
  }
  return {records:next,positions:cursor}
}

const normalMetrics=['status','days','wrongDays','count','wrongCount','timeMs','elapsed','answeredAt','streak','isVulnerable','consecutiveWrongCount','book']
function withAnswer(prev,change,day){
  const { status } = change
  const book = status === 'correct' ? prev.book : status
  // Legacy totals don't tell us whether earlier mistakes were consecutive.
  const priorWrong = prev.consecutiveWrongCount ?? Number(prev.status === 'wrong')
  const consecutiveWrongCount = status === 'wrong' ? priorWrong + 1 : 0
  return { ...prev, ...change, book,
    consecutiveWrongCount, isVulnerable: consecutiveWrongCount > 3,
    streak:status==='correct'?(prev.streak||0)+1:0, count:(prev.count??Number(!!prev.status))+1,
    wrongCount:(prev.wrongCount??Object.keys(prev.wrongDays||{}).length)+Number(status==='wrong'),
    answeredAt:Date.now(),timeMs:(prev.timeMs||0)+(change.elapsed||0), 
    days: { ...prev.days, [day]: status },
    wrongDays: status === 'wrong' ? { ...prev.wrongDays, [day]: true } : prev.wrongDays }
}

export function recordAnswers(previous, answers, day = dateKey(), test = false) {
  const result = { ...previous }
  for (const [id, change] of Object.entries(answers)) {
    const prev = previous[id] || {}
    const normal=prev.normalStudy??prev
    const updated=withAnswer(prev,change,day)
    result[id]={...updated,draft:test?prev.draft:undefined,normalStatus:test?normalStatus(prev)??null:change.status}
    if(test||prev.normalStudy){
      // Keep the aggregate fields used by the dashboard, without duplicating drafts or notes.
      const source=test?normal:withAnswer(normal,change,day)
      result[id].normalStudy=Object.fromEntries(normalMetrics.filter(k=>source[k]!==undefined).map(k=>[k,source[k]]))
    }
  }
  return result
}

export function examReport(questions, answers) {
  const groups = [['single','单选题'],['multi','多选题'],['judge','判断题'],['short','简答题'],['fill','填空题'],['calc','计算题']]
    .map(([type,label]) => {
      const rows = questions.filter(q => q.type === type)
      return { label, color:'var(--type-'+type+')', ...accuracyOf(rows.map(q => answers[q.id])) }
    })
  const worst = groups.filter(g => g.wrong).sort((a,b) => b.wrong/b.total - a.wrong/a.total)[0]
  return { ...accuracyOf(questions.map(q=>answers[q.id])), groups, worst }
}

const maximum=(report,q)=>report.plan?.points[q.type]??100/report.rows.length
const roundScore=n=>Math.round(n*100)/100
export function gradingInput(report){
  return report.rows.flatMap((q,index)=>{
    if(!['short','calc'].includes(q.type))return []
    const response=report.answers[q.id]?.selected?.[0]||q.response||''
    if(!response.trim())return []
    return [{index,stem:q.stem,context:q.group_context,reference:q.answer,response,max:maximum(report,q)}]
  })
}
export function mergeGrades(report,grades){
  const answers={...report.answers}
  for(const {index,max,response} of gradingInput(report)){
    const grade=grades?.find(g=>g.index===index)
    if(!Number.isFinite(grade?.score))throw Error('评分不完整')
    const score=Math.min(max,Math.max(0,grade.score))
    const id=report.rows[index].id
    answers[id]={...answers[id],selected:[response],status:score>=max?'correct':'wrong',score,comment:String(grade.comment||'').slice(0,160)}
  }
  for(const q of report.rows){
    if(['short','calc'].includes(q.type)&&!answers[q.id]?.selected?.[0]?.trim())delete answers[q.id]
  }
  const stats=examReport(report.rows,answers)
  const sum=rows=>roundScore(rows.reduce((n,q)=>n+(answers[q.id]?.score??(answers[q.id]?.status==='correct'?maximum(report,q):0)),0))
  const labels=['single','multi','judge','short','fill','calc']
  const groups=stats.groups.map((g,i)=>({...g,points:report.groups.find(v=>v.label===g.label)?.points,earned:sum(report.rows.filter(q=>q.type===labels[i]))}))
  const score=sum(report.rows)
  return {...report,...stats,answers,groups,score,passed:score>=report.pass,self:false,grading:'ai'}
}
