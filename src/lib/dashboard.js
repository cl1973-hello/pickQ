import { dateKey } from './stats.js'
import { mastery } from './study.js'

const bucket = () => ({ done: 0, total: 0, points: 0, earned: 0, correct: 0 })
export const percent = (n, d) => (d ? Math.round((100 * n) / d) : 0)
const answered = (s) => !!s && s !== 'skipped'
function add(b, status, weight = 1, fraction) {
  b.total++
  b.points += weight
  if (answered(status)) b.done++
  if (status === 'correct' || status === 'mastered') {
    b.correct++
  }
  b.earned += weight*(fraction??Number(status==='correct'||status==='mastered'))
}

export function dashboard({ files, records, reports, scope, mode, threshold, today = new Date() }) {
  const test = mode === 'test',
    combined = mode === 'all',
    all = scope === 'all',
    types = {},
    groups = new Map(),
    papers = []
  const total = bucket(),
    days = new Map()
  let seconds = 0,
    attempts = 0
  const offset = (n) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + n)
  function daily(key) {
    if (!days.has(key)) days.set(key, bucket())
    return days.get(key)
  }
  function tally(q, status, weight, fraction) {
    const type = q.typeLabel === '判断题' ? 'judge' : q.type
    add((types[type] ??= bucket()), status, 1, fraction)
    add(total, status, weight, fraction)
  }
  if (test || combined) {
    for (const report of reports) {
      if (report.normal) continue
      const p = bucket(),
        day = daily(dateKey(new Date(report.date)))
      let time = 0
      for (const q of report.rows) {
        if (!all && (q.deckId || report.deckId) !== scope) continue
        const a = report.answers[q.id],
          weight = report.plan?.points?.[q.type] ?? (report.totalPoints ?? 100) / report.rows.length
        const fraction=weight>0&&Number.isFinite(a?.score)?Math.min(1,Math.max(0,a.score/weight)):undefined
        tally(q, a?.status, combined ? 1 : weight, fraction)
        add(day, a?.status, combined ? 1 : weight, fraction)
        add(p, a?.status, weight, fraction)
        time += q.seconds ?? (a?.elapsed || 0) / 1000
      }
      if (!p.total) continue
      if (p.total === report.rows.length) time = report.elapsed ?? time
      seconds += time
      attempts += p.done
      const pass = report.pass == null ? 0.6 : report.pass / (report.totalPoints || 100)
      papers.push({
        report,
        ...p,
        time: Math.round(time),
        rate: percent(p.earned, p.points),
        pass: Math.round(pass * 100),
        passed: p.earned + 1e-7 >= p.points * pass,
      })
    }
    papers.sort((a, b) => a.report.date - b.report.date)
  }
  if (!test)
    for (const d of files) {
      if (!all && scope !== d.id) continue
      for (const q of d.importedQuestions) {
        const r = records[q.id]
        if (!combined || answered(r?.status)) tally(q, r?.status, 1)
        seconds += (r?.timeMs ?? r?.elapsed ?? 0) / 1000
        attempts += r?.count ?? Number(answered(r?.status))
        for (const [key, status] of Object.entries(r?.days || {}))
          if (answered(status)) add(daily(key), status)
        const key = all ? d.id : q.chapter || '未分章'
        if (!groups.has(key)) groups.set(key, { name: all ? d.name : key, counts: [0, 0, 0, 0] })
        const level = mastery(r, threshold)
        groups.get(key).counts[
          !answered(r?.status)
            ? 3
            : level === '已掌握'
              ? 0
              : level === '学习中' && r.status !== 'wrong' && r.status !== 'vague'
                ? 1
                : 2
        ]++
      }
    }
  const history = Array.from({ length: 30 }, (_, i) => {
    const date = offset(i - 29),
      key = dateKey(date),
      b = days.get(key) || bucket()
    return { ...b, key, label: date.getMonth() + 1 + '/' + date.getDate(), rate: percent(b.earned, b.points) }
  })
  const week = (rows) => {
    const n = rows.reduce((s, b) => s + b.points, 0)
    return n ? (100 * rows.reduce((s, b) => s + b.earned, 0)) / n : null
  }
  const last = week(history.slice(-14, -7)),
    now = week(history.slice(-7))
  let streak = 0,
    start = history.at(-1).done ? 0 : -1
  while (days.get(dateKey(offset(start - streak)))?.done) streak++
  return {
    total,
    attempts,
    rate: percent(total.earned, total.points),
    avg: attempts ? Math.round(seconds / attempts) : 0,
    completion: percent(total.done, total.total),
    streak,
    history,
    papers,
    types,
    groups: [...groups.values()],
    delta: last == null || now == null ? null : Math.round((now - last) * 10) / 10,
  }
}
