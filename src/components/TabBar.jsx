import { useI18n } from '../lib/i18n.js'
import { Home, LayoutGrid, UserRound } from 'lucide-react'

const TABS = [
  { id: 'home', label: '首页', Icon: Home },
  { id: 'manage', label: '管理', Icon: LayoutGrid },
  { id: 'profile', label: '我的', Icon: UserRound }
]

export default function TabBar({ active, onChange }) {
  const tr = useI18n()
  return (
    <nav className="pq-main-nav absolute left-0 right-0 w-full bottom-0 z-30 flex h-14 border-t c-line c-surface">
      <div className="tab-pill" style={{transform:"translate3d("+TABS.findIndex(t=>t.id===active)*100+"%,0,0)"}}><div key={active} className="c-accent-bg"/></div>
      {TABS.map((t) => {
        const on = active === t.id
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onChange(t.id)}
            aria-label={tr(t.label)}
            aria-current={on ? 'page' : undefined}
            className="relative flex flex-1 flex-col items-center justify-center gap-[3px] transition-colors"
          >
            <t.Icon
              size={19}
              strokeWidth={on ? 2.3 : 1.9}
              className={on ? 'c-accent' : 'c-text-3'}
            />
            <span
              className={`t-label ${on ? 'c-accent font-medium' : 'c-text-3'}`}
            >
              {tr(t.label)}
            </span>
          </button>
        )
      })}
    </nav>
  )
}
