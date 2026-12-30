import { examReport } from './exam.js'

export const types = { single:'单选题', multi:'多选题', judge:'判断题', short:'简答题', fill:'填空题', calc:'计算题' }
export function randomize(rows) {
  const result = rows.slice()
  for (let i=result.length-1;i>0;i--) {
    const j=Math.floor(Math.random()*(i+1))
    ;[result[i],result[j]]=[result[j],result[i]]
  }
  return result
}
export function mastery(r,threshold=3) {
  if(!r?.status)return '未学习'
  if(r.streak>=threshold)return '已掌握'
  const errors=r.wrongCount??Object.keys(r.wrongDays||{}).length
  if(r.status==='correct'&&errors)return '待巩固'
  if(r.isVulnerable)return '易错'
  return '学习中'
}
export function rangeOf(files,records,config,threshold,preview=false) {
  let rows=files.filter(d=>config.ids.includes(d.id)).flatMap(d=>d.importedQuestions).filter(q=>{
    if (!config.types.includes(q.type)) return false
    const r=records[q.id]
    switch(config.filter) {
      case '仅未做':return !r?.status
      case '仅错题':return r?.book==='wrong'
      case '未掌握':return (r?.streak||0)<threshold
      case '易错':case '学习中':case '待巩固':case '已掌握':return mastery(r,threshold)===config.filter
      default:return true
    }
  })
  if (!preview && config.random) rows=randomize(rows)
  if (config.filter==='未做优先') rows.sort((a,b)=>Number(!!records[a.id]?.status)-Number(!!records[b.id]?.status))
  return rows.slice(0,config.limit==='全部'?rows.length:Math.max(0,Math.floor(+config.limit||0)))
}
// Store answers by original option ID even when displayed letters change.
export function mixOptions(q, order) {
  if (!['single','multi'].includes(q.type)||!q.options?.length) return q
  if (!order && /以上|上述|前[两三四]|下列各项|(?:^|[^a-z])[A-H](?![a-z])/i.test([q.stem,...q.options.map(o=>o.text)].join(' '))) return q
  const options=Array.isArray(order)?order.map(k=>q.options.find(o=>o.key===k)):randomize(q.options)
  if (!options.every(Boolean)||options.length!==q.options.length) return q
  return {...q,options,order:options.map(o=>o.key)}
}
export function displayKey(q,key) {
  const i=Array.isArray(q.order)?q.order.indexOf(key):-1
  return i>=0?String.fromCharCode(65+i):key
}
export function assemble(rows,plan) {
  if (!plan) return rows
  const left={...plan.counts}
  return rows.filter(q=>left[q.type]-- > 0)
}
const round=n=>Math.round(n*100)/100
export function resultOf(session,answers,base,times={},written={}) {
  const {questions,plan}=session
  if(!base.normal)answers=Object.fromEntries(questions.filter(q=>answers[q.id]).map(q=>[q.id,{...answers[q.id],score:answers[q.id].status==='correct'?plan?.points[q.type]??100/questions.length:0}]))
  const report={...examReport(questions,answers),...base}
  const value=q=>plan?.points[q.type]??100/questions.length
  const sum=rows=>round(rows.reduce((n,q)=>n+value(q),0))
  const correct=q=>answers[q.id]?.status==='correct'
  const score=sum(questions.filter(correct)),totalPoints=sum(questions)
  const groups=report.groups.map(g=>{
    const rows=questions.filter(q=>types[q.type]===g.label)
    return {...g,earned:sum(rows.filter(correct)),points:sum(rows)}
  })
  return {...report,groups,score,totalPoints,grading:'local',passed:score>=(plan?.pass??60),pass:plan?.pass??60,plan,title:session.title,deckId:session.deckId,
    date:Date.now(),self:questions.some(q=>q.type==='short'), answers,
    rows:questions.map(q=>({id:q.id,deckId:q.deckId,order:q.order,
      ...(base.normal?{}:{seconds:Math.round((times[q.id]||0)/1000)}),
      ...(!answers[q.id]&&written[q.id]?{response:Object.values(written[q.id]).join('、')}:{}),
      // Keep an immutable, image-free version for historical review.
      group_context:q.group_context,stem:q.stem,type:q.type,options:q.options,answer:q.answer,explanation:q.explanation,originalNo:q.originalNo,deckIndex:q.deckIndex,chapter:q.chapter}))}
}
export function overview(rows,records,threshold) {
  let unseen=0,mastered=0,repeat=0,ms=0,attempts=0
  const mistakes=[],chapters=new Map(),recent=[],levels={}
  for(const q of rows){
    const r=records[q.id]
    const level=mastery(r,threshold)
    levels[level]=(levels[level]||0)+1
    if(!r?.status) unseen++
    if(r?.streak>=threshold) mastered++
    const wrong=r?.wrongCount??Object.keys(r?.wrongDays||{}).length
    if(wrong>1) repeat++
    if(r?.isVulnerable) mistakes.push({q,wrong:r.consecutiveWrongCount})
    if(r?.status==='wrong'){
      const key=q.chapter||q.deckName
      chapters.set(key,(chapters.get(key)||0)+1)
    }
    ms+=r?.timeMs||0
    attempts+=r?.count||Number(!!r?.status)
    if(r?.elapsed) recent.push(r)
  }
  const sample=recent.sort((a,b)=>b.answeredAt-a.answeredAt).slice(0,50)
  const avg=sample.length?sample.reduce((n,r)=>n+r.elapsed,0)/sample.length/1000:45
  return {unseen,levels,mastered,repeat,ms,attempts,estimated:!sample.length,avg,
    weak:[...chapters.entries()].sort((a,b)=>b[1]-a[1]).slice(0,3),top:mistakes.sort((a,b)=>b.wrong-a.wrong).slice(0,5)}
}
export function sprint(rows,records,plan,today,stats) {
  const days=Math.max(1,Math.ceil((Date.parse(plan.date)-Date.parse(today))/86400000)||1)
  const perDay=Math.ceil(stats.unseen/days)
  const rank=q=>{
    const r=records[q.id]
    if(r?.streak>=plan.threshold) return 5
    if(r?.wrongCount>1) return 0
    if(r?.status==='vague') return 1
    if(!r?.status) return 2
    return r.status==='wrong'?3:4
  }
  const count=Math.min(rows.length,Math.max(1,Math.floor(plan.limit||plan.minutes*60/stats.avg)))
  return {days,perDay,count,minutes:Math.ceil(perDay*stats.avg/60),list:rows.slice().sort((a,b)=>rank(a)-rank(b)).slice(0,count)}
}
