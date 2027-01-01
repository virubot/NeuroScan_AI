import { useEffect, useState } from 'react'
import { Brain, Heart, Sun, Moon, RotateCcw, CheckCircle2 } from 'lucide-react'
import { cn } from '@/lib/utils'

interface CardItem {
  id: number
  pairKey: string
  label: string
  flipped: boolean
  matched: boolean
}

const PAIRS = [
  { key: 'brain', label: 'Brain', icon: Brain },
  { key: 'heart', label: 'Heart', icon: Heart },
  { key: 'sun', label: 'Sun', icon: Sun },
  { key: 'moon', label: 'Moon', icon: Moon },
]

function buildDeck(): CardItem[] {
  const doubled = [...PAIRS, ...PAIRS].map((p, idx) => ({
    id: idx,
    pairKey: p.key,
    label: p.label,
    flipped: false,
    matched: false,
  }))
  for (let i = doubled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[doubled[i], doubled[j]] = [doubled[j], doubled[i]]
  }
  return doubled
}

export function MemoryMatchGame({ onComplete }: { onComplete: (scorePct: number) => void }) {
  const [cards, setCards] = useState<CardItem[]>(buildDeck)
  const [selectedIds, setSelectedIds] = useState<number[]>([])
  const [moves, setMoves] = useState(0)
  const [seconds, setSeconds] = useState(0)
  const [completed, setCompleted] = useState(false)
  const [locked, setLocked] = useState(false)

  useEffect(() => {
    if (completed) return
    const timer = window.setInterval(() => setSeconds((s) => s + 1), 1000)
    return () => window.clearInterval(timer)
  }, [completed])

  const handleFlip = (cardId: number) => {
    if (locked || completed) return
    const target = cards.find((c) => c.id === cardId)
    if (!target || target.flipped || target.matched) return

    const nextCards = cards.map((c) => (c.id === cardId ? { ...c, flipped: true } : c))
    setCards(nextCards)

    const nextSelected = [...selectedIds, cardId]
    setSelectedIds(nextSelected)

    if (nextSelected.length === 2) {
      setMoves((m) => m + 1)
      setLocked(true)
      const [firstId, secondId] = nextSelected
      const first = nextCards.find((c) => c.id === firstId)!
      const second = nextCards.find((c) => c.id === secondId)!

      if (first.pairKey === second.pairKey) {
        const matchedDeck = nextCards.map((c) =>
          c.id === firstId || c.id === secondId ? { ...c, matched: true } : c,
        )
        setCards(matchedDeck)
        setSelectedIds([])
        setLocked(false)

        if (matchedDeck.every((c) => c.matched)) {
          setCompleted(true)
          const efficiency = Math.max(60, Math.min(100, 100 - (moves + 1 - 4) * 6))
          onComplete(efficiency)
        }
      } else {
        window.setTimeout(() => {
          setCards((prev) =>
            prev.map((c) =>
              c.id === firstId || c.id === secondId ? { ...c, flipped: false } : c,
            ),
          )
          setSelectedIds([])
          setLocked(false)
        }, 650)
      }
    }
  }

  const reset = () => {
    setCards(buildDeck())
    setSelectedIds([])
    setMoves(0)
    setSeconds(0)
    setCompleted(false)
    setLocked(false)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-[#14243D]">Memory Matching</h3>
          <p className="text-xs text-[#718096]">
            Flip cards to match all 4 visual pairs in as few moves as possible.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="rounded-lg bg-[#F4F7FB] border border-[#E1E7EF] px-2.5 py-1 font-medium text-[#26364B]">
            Moves: {moves}
          </span>
          <span className="rounded-lg bg-[#F4F7FB] border border-[#E1E7EF] px-2.5 py-1 font-medium text-[#26364B]">
            Time: {seconds}s
          </span>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-3 max-w-md mx-auto py-2">
        {cards.map((card) => {
          const Icon = PAIRS.find((p) => p.key === card.pairKey)?.icon ?? Brain
          const revealed = card.flipped || card.matched
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => handleFlip(card.id)}
              className={cn(
                'aspect-square rounded-xl border flex flex-col items-center justify-center gap-1 transition-all duration-200',
                card.matched
                  ? 'border-[#159B83] bg-[#E9F7F4] text-[#159B83] scale-[0.98]'
                  : revealed
                    ? 'border-[#2463B9] bg-[#EBF2FC] text-[#2463B9]'
                    : 'border-[#E1E7EF] bg-[#14243D] text-white hover:bg-[#1D3557]',
              )}
              aria-label={revealed ? card.label : 'Hidden memory card'}
            >
              {revealed ? (
                <>
                  <Icon className="h-6 w-6" />
                  <span className="text-[10px] font-semibold">{card.label}</span>
                </>
              ) : (
                <span className="text-sm font-bold opacity-60">?</span>
              )}
            </button>
          )
        })}
      </div>

      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={reset}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E1E7EF] bg-white hover:bg-[#F4F7FB] text-[#26364B] text-xs font-semibold px-4 py-2 transition-colors"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Restart
        </button>

        {completed && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E9F7F4] border border-[#B9E6DC] px-3.5 py-1 text-xs font-semibold text-[#159B83]">
            <CheckCircle2 className="h-4 w-4" />
            All pairs matched in {moves} moves!
          </span>
        )}
      </div>
    </div>
  )
}
