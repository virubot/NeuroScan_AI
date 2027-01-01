import { useEffect, useState } from 'react'
import { Play, RotateCcw, CheckCircle2 } from 'lucide-react'
import { cn } from '@/lib/utils'

const MAX_LEVEL = 4

export function SequenceRecallGame({ onComplete }: { onComplete: (scorePct: number) => void }) {
  const [level, setLevel] = useState(1)
  const [sequence, setSequence] = useState<number[]>([])
  const [userStep, setUserStep] = useState(0)
  const [litTile, setLitTile] = useState<number | null>(null)
  const [phase, setPhase] = useState<'idle' | 'showing' | 'input' | 'done'>('idle')
  const [score, setScore] = useState(0)

  const startRound = (targetLevel: number) => {
    const seqLen = targetLevel + 2 // 3, 4, 5, 6 tiles
    const nextSeq = Array.from({ length: seqLen }, () => Math.floor(Math.random() * 9))
    setSequence(nextSeq)
    setUserStep(0)
    setPhase('showing')
  }

  useEffect(() => {
    if (phase !== 'showing') return
    let idx = 0
    setLitTile(null)

    const interval = window.setInterval(() => {
      if (idx < sequence.length) {
        setLitTile(sequence[idx])
        window.setTimeout(() => setLitTile(null), 420)
        idx++
      } else {
        window.clearInterval(interval)
        setPhase('input')
      }
    }, 680)

    return () => window.clearInterval(interval)
  }, [phase, sequence])

  const handleTileClick = (tileIdx: number) => {
    if (phase !== 'input') return

    setLitTile(tileIdx)
    window.setTimeout(() => setLitTile(null), 180)

    if (tileIdx === sequence[userStep]) {
      const nextStep = userStep + 1
      if (nextStep === sequence.length) {
        const nextScore = Math.round((level / MAX_LEVEL) * 100)
        setScore(nextScore)
        if (level >= MAX_LEVEL) {
          setPhase('done')
          onComplete(100)
        } else {
          const nextLvl = level + 1
          setLevel(nextLvl)
          window.setTimeout(() => startRound(nextLvl), 450)
        }
      } else {
        setUserStep(nextStep)
      }
    } else {
      const finalScore = Math.max(25, Math.round(((level - 1) / MAX_LEVEL) * 100))
      setScore(finalScore)
      setPhase('done')
      onComplete(finalScore)
    }
  }

  const reset = () => {
    setLevel(1)
    setSequence([])
    setUserStep(0)
    setScore(0)
    setPhase('idle')
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-[#14243D]">Sequence Recall</h3>
          <p className="text-xs text-[#718096]">
            Watch the highlighted tiles in order, then tap the exact same sequence back.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="rounded-lg bg-[#F4F7FB] border border-[#E1E7EF] px-2.5 py-1 font-medium text-[#26364B]">
            Level: {level} / {MAX_LEVEL}
          </span>
          <span className="rounded-lg bg-[#F4F7FB] border border-[#E1E7EF] px-2.5 py-1 font-medium text-[#26364B]">
            Status: {phase === 'showing' ? 'Watch...' : phase === 'input' ? 'Your Turn' : phase}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-3 max-w-[260px] mx-auto py-2">
        {Array.from({ length: 9 }, (_, idx) => {
          const isLit = litTile === idx
          return (
            <button
              key={idx}
              type="button"
              disabled={phase !== 'input'}
              onClick={() => handleTileClick(idx)}
              className={cn(
                'aspect-square rounded-xl border transition-all duration-150',
                isLit
                  ? 'bg-[#2463B9] border-[#1E549E] scale-95 shadow-soft'
                  : 'bg-[#F4F7FB] border-[#E1E7EF] hover:border-[#94A3B8]',
              )}
              aria-label={`Sequence tile ${idx + 1}`}
            />
          )
        })}
      </div>

      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={phase === 'showing' || phase === 'input'}
            onClick={() => {
              setLevel(1)
              setScore(0)
              startRound(1)
            }}
            className="inline-flex items-center gap-2 rounded-xl bg-[#2463B9] hover:bg-[#1E549E] disabled:opacity-50 text-white text-xs font-semibold px-4 py-2 transition-colors"
          >
            <Play className="h-3.5 w-3.5" />
            {phase === 'idle' ? 'Start' : 'Play Again'}
          </button>
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E1E7EF] bg-white hover:bg-[#F4F7FB] text-[#26364B] text-xs font-semibold px-4 py-2 transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset
          </button>
        </div>

        {phase === 'done' && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E9F7F4] border border-[#B9E6DC] px-3.5 py-1 text-xs font-semibold text-[#159B83]">
            <CheckCircle2 className="h-4 w-4" />
            Score: {score}%
          </span>
        )}
      </div>
    </div>
  )
}
