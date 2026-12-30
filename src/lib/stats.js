function counter() {
  return { done: 0, correct: 0, wrong: 0, vague: 0 }
}

function add(count, status) {
  if (!status || status === 'skipped') return
  count.done++
  if (status === 'correct' || status === 'mastered') count.correct++
  else if (status === 'wrong') count.wrong++
  else if (status === 'vague') count.vague++
}

// Every question in scope counts, including unanswered and self-rated vague.
function finish(count, total) {
  return { ...count, total, judged: count.correct + count.wrong,
    accuracy: total ? Math.round(count.correct * 100 / total) : 0 }
}

export function accuracyOf(rows) {
  const totals = counter()
  for (const r of rows) add(totals, r?.status)
  return finish(totals,rows.length)
}

export function dateKey(d = new Date()) {
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].join('-')
}

export function studySummary(questions, records, today = new Date()) {
  const totals = counter()
  let weekCorrect = 0
  const types = Object.fromEntries(['single','multi','judge','fill','short','calc'].map(key => [key, {...counter(),total:0}]))
  const date = offset => new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset)
  const week = Array.from({ length: 7 }, (_, i) => date(i - 6))
  const days = new Set()
  const recent = new Map(week.map(d => [dateKey(d), counter()]))
  for (const q of questions) {
    const r = records[q.id]
    const type = q.typeLabel === '判断题' ? 'judge' : q.type
    if (Object.hasOwn(types,type)) {
      types[type].total++
      add(types[type],r?.status)
    }
    if (!r) continue
    add(totals,r.status)
    for (const day in r.days) {
      days.add(day)
      const daily = recent.get(day)
      if (daily) {
        add(daily, r.days[day])
        if (['correct','mastered'].includes(r.days[day])) weekCorrect++
      }
    }
  }
  const stats = Array.from(recent.values(), row=>finish(row,questions.length))
  let streak = 0
  const start = days.has(dateKey(today)) ? 0 : -1
  while (days.has(dateKey(date(start - streak)))) streak++
  return {
    ...finish(totals,questions.length), streak,
    completion: questions.length ? Math.round(totals.done * 100 / questions.length) : 0,
    labels: week.map(d => '日一二三四五六'[d.getDay()]),
    week: stats.map(s => s.done),
    weekAcc: stats.map(s => s.accuracy),
    weekMean: questions.length ? Math.round(100*weekCorrect/(questions.length*week.length)) : 0,
    byType: Object.fromEntries(Object.entries(types).map(([k,v]) => [k,finish(v,v.total).accuracy]))
  }
}

// Reports count each submitted paper independently, including repeated questions.
export function testSummary(reports,scope='all',today=new Date()){
  const week=Array.from({length:7},(_,i)=>new Date(today.getFullYear(),today.getMonth(),today.getDate()-6+i))
  const bucket=()=>({...counter(),total:0})
  const totals=bucket(),byType={},daily=new Map(week.map(d=>[dateKey(d),bucket()]))
  let papers=0,completion=0
  for(const report of reports){
    if(report.normal)continue
    const rows=report.rows.filter(q=>scope==='all'||(q.deckId||report.deckId)===scope)
    if(!rows.length)continue
    const day=daily.get(dateKey(new Date(report.date)))
    let answered=0
    for(const q of rows){
      const type=byType[q.type]??=bucket()
      const status=report.answers[q.id]?.status
      if(status&&status!=='skipped')answered++
      for(const b of [totals,type,day])if(b){b.total++;add(b,status)}
    }
    papers++
    completion+=answered/rows.length
  }
  const days=[...daily.values()],percent=b=>finish(b,b.total).accuracy
  const weekTotal=days.reduce((n,d)=>n+d.total,0)
  return {...finish(totals,totals.total),completion:papers?Math.round(100*completion/papers):0,
    labels:week.map(d=>'日一二三四五六'[d.getDay()]),week:days.map(d=>d.done),weekAcc:days.map(percent),
    weekMean:weekTotal?Math.round(100*days.reduce((n,d)=>n+d.correct,0)/weekTotal):0,
    byType:Object.fromEntries(Object.entries(byType).map(([k,b])=>[k,percent(b)]))}
}
