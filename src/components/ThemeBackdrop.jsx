export default function ThemeBackdrop({theme, enabled}) {
  if (!enabled) return null
  const count = theme==='sakura-card' ? 10 : theme==='bamboo-celadon' ? 7 : 2
  return <div key={theme} className={'pq-atmosphere '+theme} aria-hidden="true">
    {Array.from({length:count},(_,i)=><i key={i} style={{
      left: ((i * 37 + 9) % 98) + '%',
      animationDelay: -(i * 4.7) + 's',
      animationDuration: (14 + (i * 7) % 13) + 's'
    }}/>)}
  </div>
}
