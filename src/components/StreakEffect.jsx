import { useEffect } from 'react'
import { Check } from 'lucide-react'
import { reduced } from '../lib/motion.js'
import violet from '../assets/streak/violet-spark.svg?raw'
import bamboo from '../assets/streak/bamboo-leaves.svg?raw'
import paper from '../assets/streak/paper-seal.svg?raw'
import sakura from '../assets/streak/sakura-petals.svg?raw'

const art = { violet, 'bamboo-celadon': bamboo, paper, 'sakura-card': sakura }
export function StreakEffect({ theme, close }) {
  useEffect(() => {
    const timer = setTimeout(close, 920)
    return () => clearTimeout(timer)
  }, [])
  return (
    <div role="status" aria-label="连续答对" className="streak-effect">
      {reduced() ? (
        <Check size={28} />
      ) : (
        <span aria-hidden="true" dangerouslySetInnerHTML={{ __html: art[theme] }} />
      )}
    </div>
  )
}
