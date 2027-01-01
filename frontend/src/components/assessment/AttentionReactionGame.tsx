import { useEffect, useRef, useState } from 'react'
import { Play, Square, CheckCircle2 } from 'lucide-react'
import { cn } from '@/lib/utils'

const TOTAL_TRIALS = 8

export function AttentionReactionGame({ onComplete }: { onComplete: (scorePct: number) => void }) {
  const [running, setRunning] = useState(false)
  const [trial, setTrial] = useState(0)
  const [activeHole, setActiveHole] = useState<number | null>(null)
  const [hits, setHits] = useState(0)
  const [misses, setMisses] = useState(0)
  const [reactionTimes, setReactionTimes] = useState<number[]>([])
  const [done, setDone] = useState(false)

  const appearAtRef = useRef<number>(0)
  const hitThisTrialRef = useRef<boolean>(false)
  const timeoutRef = useRef<number | null>(null)

  const clearTimers = () => {
    if (timeoutRef.current) window.clearTimeout(timeoutRef.current)
  }

  const runTrial = (currentTrial: number) => {
    if (currentTrial > TOTAL_TRIALS) {
      setRunning(false)
      setActiveHole(null)
      setDone(true)
      return
    }

    setTrial(currentTrial)
    hitThisTrialRef.current = false
    const delay = 450 + Math.floor(Math.random() * 550)

    timeoutRef.current = window.setTimeout(() => {
      const hole = Math.floor(Math.random() * 6)
      setActiveHole(hole)
      appearAtRef.current = performance.now()

      timeoutRef.current = window.setTimeout(() => {
        setActiveHole(null)
        if (!hitThisTrialRef.current) {
          setMisses((m) => m + 1)
        }
        runTrial(currentTrial + 1)
      }, 900)
    }, delay)
  }

  useEffect(() => {
    if (done) {
      const pct = Math.round((hits / TOTAL_TRIALS) * 100)
      onComplete(pct)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done])

  useEffect(() => () => clearTimers(), [])

  const start = () => {
    clearTimers()
    setHits(0)
    setMisses(0)
    setReactionTimes([])
    setDone(false)
    setRunning(true)
    runTrial(1)
  }

  const stop = () => {
    clearTimers()
    setRunning(false)
    setActiveHole(null)
  }

  const handleHoleClick = (idx: number) => {
    if (!running || activeHole !== idx || hitThisTrialRef.current) return
    hitThisTrialRef.current = true
    const rt = Math.round(performance.now() - appearAtRef.current)
    setReactionTimes((prev) => [...prev, rt])
    setHits((h) => h + 1)
    setActiveHole(null)
  }

  const meanRt =
    reactionTimes.length > 0
      ? Math.round(reactionTimes.reduce((a, b) => a + b, 0) / reactionTimes.length)
      : null
  const accuracy = trial > 0 ? Math.round((hits / Math.max(1, hits + misses)) * 100) : 0

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-[#14243D]">Attention &amp; Reaction Test</h3>
          <p className="text-xs text-[#718096]">
            Tap each target as quickly as possible when it appears across {TOTAL_TRIALS} trials.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={start}
            disabled={running}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#159B83] hover:bg-[#12836F] disabled:opacity-50 text-white text-xs font-semibold px-3.5 py-2"
          >
            <Play className="h-3.5 w-3.5" /> Play
          </button>
          <button
            type="button"
            onClick={stop}
            disabled={!running}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#EF4444] hover:bg-[#DC2626] disabled:opacity-40 text-white text-xs font-semibold px-3.5 py-2"
          >
            <Square className="h-3.5 w-3.5" /> Stop
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
        {/* 3x2 Target Board */}
        <div className="md:col-span-7 rounded-2xl border border-[#E1E7EF] bg-[#F8FAFD] p-5">
          <div className="flex items-center justify-between text-xs text-[#718096] mb-3">
            <span>
              Trial <strong className="text-[#26364B]">{trial} / {TOTAL_TRIALS}</strong>
            </span>
            <span>
              Status:{' '}
              <strong className={running ? 'text-[#159B83]' : 'text-[#26364B]'}>
                {running ? 'Running' : done ? 'Completed' : 'Ready'}
              </strong>
            </span>
          </div>

          <div className="grid grid-cols-3 gap-4 py-2">
            {Array.from({ length: 6 }, (_, idx) => {
              const isActive = activeHole === idx
              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleHoleClick(idx)}
                  className={cn(
                    'aspect-square rounded-2xl border-2 flex items-center justify-center transition-all duration-100',
                    isActive
                      ? 'bg-[#2463B9] border-[#14243D] text-white scale-105 shadow-soft'
                      : 'bg-[#14243D]/90 border-[#1E3456] text-transparent',
                  )}
                  aria-label={`Reaction target ${idx + 1}`}
                >
                  {isActive && (
                    <span className="h-6 w-6 rounded-full bg-[#159B83] border-2 border-white animate-ping-once" />
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* Live Metrics */}
        <div className="md:col-span-5 rounded-2xl border border-[#E1E7EF] bg-white p-5 space-y-3 text-xs">
          <p className="font-semibold text-[#26364B] text-sm">Live Metrics</p>
          <div className="flex items-center justify-between py-1 border-b border-[#E1E7EF]">
            <span className="text-[#718096]">Accuracy</span>
            <span className="font-bold text-[#26364B]">{accuracy}%</span>
          </div>
          <div className="flex items-center justify-between py-1 border-b border-[#E1E7EF]">
            <span className="text-[#718096]">Mean Reaction Time</span>
            <span className="font-bold text-[#26364B]">{meanRt ? `${meanRt} ms` : '—'}</span>
          </div>
          <div className="flex items-center justify-between py-1 border-b border-[#E1E7EF]">
            <span className="text-[#718096]">Hits / Misses</span>
            <span className="font-bold text-[#26364B]">
              {hits} / {misses}
            </span>
          </div>

          {done && (
            <div className="rounded-xl bg-[#E9F7F4] border border-[#B9E6DC] px-3 py-2 flex items-center gap-2 text-[#159B83] font-semibold">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>Reaction Score: {Math.round((hits / TOTAL_TRIALS) * 100)}%</span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
