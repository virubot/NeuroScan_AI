import { useEffect, useRef, useState } from 'react'
import { Play, RotateCcw, CheckCircle2 } from 'lucide-react'
import { cn } from '@/lib/utils'

const WORD_BANK = [
  ['APPLE', 'RIVER', 'WATCH', 'TABLE', 'CLOUD'],
  ['OCEAN', 'BREAD', 'STONE', 'PIANO', 'LIGHT'],
  ['FOREST', 'BRIDGE', 'CANDLE', 'GARDEN', 'SILVER'],
]

interface WordRecallGameProps {
  onComplete: (scorePct: number) => void
}

export function WordRecallGame({ onComplete }: WordRecallGameProps) {
  const [phase, setPhase] = useState<'idle' | 'showing' | 'recall' | 'done'>('idle')
  const [words, setWords] = useState<string[]>(WORD_BANK[0])
  const [wordIndex, setWordIndex] = useState(0)
  const [inputValue, setInputValue] = useState('')
  const [recallSeconds, setRecallSeconds] = useState(0)
  const [matchedWords, setMatchedWords] = useState<string[]>([])
  const timerRef = useRef<number | null>(null)

  useEffect(() => {
    if (phase !== 'showing') return
    if (wordIndex >= words.length) {
      setPhase('recall')
      return
    }
    const id = window.setTimeout(() => {
      setWordIndex((i) => i + 1)
    }, 1200)
    return () => window.clearTimeout(id)
  }, [phase, wordIndex, words.length])

  useEffect(() => {
    if (phase !== 'recall') {
      if (timerRef.current) window.clearInterval(timerRef.current)
      return
    }
    timerRef.current = window.setInterval(() => {
      setRecallSeconds((s) => s + 1)
    }, 1000)
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current)
    }
  }, [phase])

  const startGame = () => {
    const pick = WORD_BANK[Math.floor(Math.random() * WORD_BANK.length)]
    setWords(pick)
    setWordIndex(0)
    setInputValue('')
    setRecallSeconds(0)
    setMatchedWords([])
    setPhase('showing')
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const entered = inputValue
      .toUpperCase()
      .split(/[\s,]+/)
      .map((w) => w.trim())
      .filter(Boolean)
    const uniqueEntered = Array.from(new Set(entered))
    const matched = words.filter((w) => uniqueEntered.includes(w))
    setMatchedWords(matched)
    setPhase('done')
    const scorePct = Math.round((matched.length / words.length) * 100)
    onComplete(scorePct)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-[#14243D]">Word Recall Test</h3>
          <p className="text-xs text-[#718096]">
            Memorize 5 words shown one by one (1.2s each), then type them back in any order.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="rounded-lg bg-[#F4F7FB] border border-[#E1E7EF] px-2.5 py-1 font-medium text-[#26364B]">
            Words: 5
          </span>
          <span className="rounded-lg bg-[#F4F7FB] border border-[#E1E7EF] px-2.5 py-1 font-medium text-[#26364B]">
            Recall: {phase === 'recall' || phase === 'done' ? `${recallSeconds}s` : '—'}
          </span>
        </div>
      </div>

      {/* Main Stage */}
      <div className="rounded-2xl border border-[#E1E7EF] bg-[#F8FAFD] p-8 text-center space-y-5">
        {phase === 'idle' && (
          <div className="space-y-3 py-4">
            <p className="text-2xl font-bold tracking-tight text-[#14243D]">READY TO BEGIN</p>
            <p className="text-xs text-[#718096]">Press Start to view 5 words sequentially.</p>
          </div>
        )}

        {phase === 'showing' && (
          <div className="space-y-4 py-4">
            <p className="text-4xl font-extrabold tracking-wide text-[#14243D] animate-pulse">
              {words[wordIndex] ?? ''}
            </p>
            <p className="text-xs text-[#718096]">Remember this word</p>
            <div className="flex items-center justify-center gap-2 pt-1">
              {words.map((w, idx) => (
                <span
                  key={w}
                  className={cn(
                    'h-2.5 w-2.5 rounded-full transition-colors',
                    idx === wordIndex
                      ? 'bg-[#2463B9]'
                      : idx < wordIndex
                        ? 'bg-[#159B83]'
                        : 'bg-[#CBD5E1]',
                  )}
                />
              ))}
            </div>
          </div>
        )}

        {(phase === 'recall' || phase === 'done') && (
          <div className="space-y-4">
            <p className="text-2xl font-extrabold tracking-tight text-[#14243D]">
              {phase === 'done'
                ? `RECALLED ${matchedWords.length} OF ${words.length}`
                : 'TYPE THEM BACK'}
            </p>
            <p className="text-xs text-[#718096]">
              {phase === 'done'
                ? `Target words: ${words.join(', ')}`
                : 'Separate by spaces or commas. Order does not matter.'}
            </p>

            {phase === 'recall' && (
              <form onSubmit={handleSubmit} className="max-w-lg mx-auto flex gap-2">
                <input
                  type="text"
                  autoFocus
                  value={inputValue}
                  onChange={(e) => setInputValue(e.target.value)}
                  placeholder="e.g., apple, river, watch..."
                  className="flex-1 h-10 rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-sm text-[#26364B] focus:outline-none focus:border-[#2463B9]"
                />
                <button
                  type="submit"
                  className="rounded-xl bg-[#14243D] hover:bg-[#1E3456] text-white text-xs font-semibold px-5 transition-colors"
                >
                  Submit
                </button>
              </form>
            )}

            {phase === 'done' && (
              <div className="inline-flex items-center gap-2 rounded-full bg-[#E9F7F4] border border-[#B9E6DC] px-4 py-1.5 text-xs font-semibold text-[#159B83]">
                <CheckCircle2 className="h-4 w-4" />
                Score: {Math.round((matchedWords.length / words.length) * 100)}%
              </div>
            )}
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={startGame}
          disabled={phase === 'showing'}
          className="inline-flex items-center gap-2 rounded-xl bg-[#2463B9] hover:bg-[#1E549E] disabled:opacity-50 text-white text-xs font-semibold px-4 py-2.5 transition-colors"
        >
          <Play className="h-3.5 w-3.5" />
          {phase === 'idle' ? 'Start' : 'Play Again'}
        </button>
        <button
          type="button"
          onClick={() => {
            setPhase('idle')
            setInputValue('')
            setRecallSeconds(0)
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E1E7EF] bg-white hover:bg-[#F4F7FB] text-[#26364B] text-xs font-semibold px-4 py-2.5 transition-colors"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Restart
        </button>
      </div>
    </div>
  )
}
