import { useEffect, useState } from 'react'
import {
  Brain,
  CheckCircle2,
  Clock,
  Grid3X3,
  Pause,
  Play,
  Sparkles,
  Square,
  Trophy,
  Zap,
  ArrowRight,
} from 'lucide-react'
import { api } from '@/lib/api'
import type { CognitiveAssessment, PatientRecord } from '@/types'
import { useDemoWorkspace } from '@/context/DemoWorkspaceContext'
import { CircularScoreRing } from '@/components/neuroscan/SemiCircularGauge'
import { WordRecallGame } from '@/components/assessment/WordRecallGame'
import { MemoryMatchGame } from '@/components/assessment/MemoryMatchGame'
import { SequenceRecallGame } from '@/components/assessment/SequenceRecallGame'
import { AttentionReactionGame } from '@/components/assessment/AttentionReactionGame'
import { PatternClockGame } from '@/components/assessment/PatternClockGame'
import { cn } from '@/lib/utils'

type GameId = 'word' | 'memory' | 'sequence' | 'attention' | 'pattern'

const GAMES: {
  id: GameId
  title: string
  domain: string
  icon: typeof Brain
}[] = [
  { id: 'word', title: 'Word Recall', domain: 'Language & Recall', icon: Sparkles },
  { id: 'memory', title: 'Memory Match', domain: 'Visual Memory', icon: Brain },
  { id: 'sequence', title: 'Sequence Recall', domain: 'Pattern Recognition', icon: Grid3X3 },
  { id: 'attention', title: 'Attention Test', domain: 'Focus & Concentration', icon: Zap },
  { id: 'pattern', title: 'Clock Drawing', domain: 'Executive Function', icon: Clock },
]

const GAME_TO_MMSE_ITEM: Record<GameId, { item_key: string; max_score: number }> = {
  word: { item_key: 'recall', max_score: 3 },
  memory: { item_key: 'registration', max_score: 3 },
  sequence: { item_key: 'orientation_time', max_score: 5 },
  attention: { item_key: 'attention_calc', max_score: 5 },
  pattern: { item_key: 'language_praxis', max_score: 9 },
}

const MMSE_KEY_TO_GAME: Record<string, GameId> = {
  recall: 'word',
  registration: 'memory',
  orientation_time: 'sequence',
  attention_calc: 'attention',
  language_praxis: 'pattern',
}

export function Assessment() {
  const { cognitiveDomains, overallCognitiveScore, updateCognitiveDomains } = useDemoWorkspace()

  const [patients, setPatients] = useState<PatientRecord[]>([])
  const [selectedPatientId, setSelectedPatientId] = useState('')
  const [gameStartTime, setGameStartTime] = useState<number>(() => Date.now())
  const [savedAssessments, setSavedAssessments] = useState<CognitiveAssessment[]>([])
  const [activeGame, setActiveGame] = useState<GameId>('sequence')
  const [scores, setScores] = useState<Partial<Record<GameId, number>>>({})
  const [paused, setPaused] = useState(false)
  const [showSummary, setShowSummary] = useState(false)

  useEffect(() => {
    api.listPatients()
      .then((list) => {
        setPatients(list)
        if (list.length > 0) setSelectedPatientId(list[0].id)
      })
      .catch(() => {})
  }, [])

  useEffect(() => {
    api.listAssessments(undefined, selectedPatientId || undefined)
      .then((list) => {
        setSavedAssessments(list)
        const restored: Partial<Record<GameId, number>> = {}
        for (const a of list) {
          if (a.status === 'completed' && a.responses?.length) {
            for (const resp of a.responses) {
              const key = MMSE_KEY_TO_GAME[resp.item_key]
              if (key && restored[key] === undefined && resp.max_item_score > 0) {
                restored[key] = Math.round((resp.item_score / resp.max_item_score) * 100)
              }
            }
          }
        }
        setScores(restored)
      })
      .catch(() => {})
  }, [selectedPatientId])

  const completedCount = Object.keys(scores).length
  const progressPct = Math.round((completedCount / GAMES.length) * 100)

  const handleGameComplete = async (gameId: GameId, scorePct: number) => {
    const nextScores = { ...scores, [gameId]: scorePct }
    setScores(nextScores)

    const memoryAvg = Math.round(((nextScores.memory ?? 90) + (nextScores.sequence ?? 90)) / 2)
    const attentionVal = nextScores.attention ?? 88
    const languageVal = nextScores.word ?? 92
    const executiveVal = nextScores.pattern ?? 90

    updateCognitiveDomains([
      {
        key: 'memory',
        label: 'Memory',
        score: Math.round((memoryAvg / 100) * 25 * 10) / 10,
        maxScore: 25,
        percentage: memoryAvg,
        status: memoryAvg >= 75 ? 'Normal' : 'Monitor',
      },
      {
        key: 'attention',
        label: 'Attention',
        score: Math.round((attentionVal / 100) * 25 * 10) / 10,
        maxScore: 25,
        percentage: attentionVal,
        status: attentionVal >= 75 ? 'Normal' : 'Monitor',
      },
      {
        key: 'language',
        label: 'Language',
        score: Math.round((languageVal / 100) * 25 * 10) / 10,
        maxScore: 25,
        percentage: languageVal,
        status: languageVal >= 75 ? 'Normal' : 'Monitor',
      },
      {
        key: 'executive',
        label: 'Executive Function',
        score: Math.round((executiveVal / 100) * 25 * 10) / 10,
        maxScore: 25,
        percentage: executiveVal,
        status: executiveVal >= 75 ? 'Normal' : 'Monitor',
      },
    ])

    const gameMeta = GAMES.find((g) => g.id === gameId)
    const mmseSpec = GAME_TO_MMSE_ITEM[gameId]
    const istDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date())
    const durationSeconds = Math.max(1, Math.round((Date.now() - gameStartTime) / 1000))
    setGameStartTime(Date.now())
    try {
      const started = await api.startAssessment({
        assessment_type: 'MMSE',
        patient_id: selectedPatientId || undefined,
        administered_date: istDate,
        notes: `${gameMeta?.title ?? gameId} (${gameMeta?.domain ?? 'Cognitive'})`,
      })
      const completed = await api.completeAssessment(started.id, {
        responses: [
          {
            item_key: mmseSpec.item_key,
            item_label: gameMeta?.title ?? gameId,
            response_value: {
              score_pct: scorePct,
              domain: gameMeta?.domain ?? 'Cognitive',
              duration_seconds: durationSeconds,
              correct_answers: Math.round((scorePct / 100) * mmseSpec.max_score),
              total_questions: mmseSpec.max_score,
            },
            item_score: Math.round((scorePct / 100) * mmseSpec.max_score * 10) / 10,
            max_item_score: mmseSpec.max_score,
          },
        ],
        notes: `${gameMeta?.title ?? gameId}: ${scorePct}%`,
      })
      setSavedAssessments((prev) => [completed, ...prev])
    } catch {
      // Non-fatal UI fallback if backend request fails
    }
  }

  const activeIndex = GAMES.findIndex((g) => g.id === activeGame)
  const activeMeta = GAMES[activeIndex] ?? GAMES[0]
  const nextGame = activeIndex < GAMES.length - 1 ? GAMES[activeIndex + 1] : null

  return (
    <div className="space-y-5">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] tracking-tight">Cognitive Assessment</h1>
          <p className="text-sm text-[#64748B] mt-0.5">
            Complete a series of tests to evaluate your cognitive abilities.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={selectedPatientId}
            onChange={(e) => setSelectedPatientId(e.target.value)}
            aria-label="Select patient for cognitive test"
            className="h-9 rounded-xl border border-[#E2ECF7] bg-white px-3 text-xs font-medium text-[#1E293B]"
          >
            <option value="">Personal / Unassigned</option>
            {patients.map((p) => (
              <option key={p.id} value={p.id}>
                {p.first_name} {p.last_name} (ID: {p.patient_id})
              </option>
            ))}
          </select>
          {savedAssessments.length > 0 && (
            <span className="text-xs text-[#64748B]">{savedAssessments.length} saved</span>
          )}
        </div>
      </div>

      {/* Overall Progress & 5 Step Cards */}
      <section className="glass-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-sm font-bold text-[#0F172A]">Overall Progress</span>
          <span className="text-xs font-medium text-[#64748B]">
            Progress: <strong className="text-[#0F172A]">{progressPct}%</strong> &bull; 1:30 min
          </span>
        </div>

        <div className="h-2 w-full rounded-full bg-[#E2ECF7] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#2563EB] to-[#3B82F6] transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {GAMES.map((g) => {
            const isCompleted = scores[g.id] !== undefined
            const isActive = !showSummary && activeGame === g.id

            return (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  setShowSummary(false)
                  setPaused(false)
                  setActiveGame(g.id)
                }}
                className={cn(
                  'rounded-2xl border p-3.5 text-left transition-all',
                  isActive
                    ? 'border-[#2563EB] bg-[#EFF6FF]/90 shadow-sm ring-2 ring-[#2563EB]/15'
                    : 'border-[#E2ECF7] bg-white/80 hover:border-[#93C5FD]',
                )}
              >
                <p className="text-xs font-bold text-[#0F172A] truncate">{g.title}</p>
                <p className="text-[11px] text-[#64748B] truncate mt-0.5">{g.domain}</p>
                <div className="mt-2.5 flex items-center gap-1.5 text-[11px] font-semibold">
                  {isCompleted ? (
                    <span className="inline-flex items-center gap-1 text-[#10B981]">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Completed
                    </span>
                  ) : isActive ? (
                    <span className="inline-flex items-center gap-1 text-[#2563EB]">
                      <Sparkles className="h-3.5 w-3.5" /> In Progress
                    </span>
                  ) : (
                    <span className="text-[#94A3B8]">Not Started</span>
                  )}
                </div>
              </button>
            )
          })}
        </div>
      </section>

      {/* Main Content + Right Test Progress Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Active Test Area */}
        <section className="lg:col-span-8 glass-card p-5 sm:p-6 space-y-5">
          {showSummary ? (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-lg font-bold text-[#0F172A]">Domain Breakdown</h2>
                  <p className="text-xs text-[#64748B]">
                    Educational cognitive wellness summary across 4 domains
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSummary(false)}
                  className="rounded-xl bg-[#2563EB] text-white text-xs font-semibold px-3.5 py-2"
                >
                  Back to Test
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {cognitiveDomains.map((d) => (
                  <div
                    key={d.key}
                    className="rounded-xl border border-[#E2ECF7] bg-[#F8FAFC] p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#0F172A]">{d.label}</span>
                      <span className="font-bold text-[#2563EB]">{d.percentage}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-[#E2ECF7] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#10B981]"
                        style={{ width: `${d.percentage}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between border-b border-[#E2ECF7] pb-3">
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">{activeMeta.title} Test</h2>
                  <p className="text-xs text-[#64748B]">
                    Follow the instructions below and submit your response.
                  </p>
                </div>
                {scores[activeGame] !== undefined && (
                  <span className="rounded-full bg-[#ECFDF5] border border-[#A7F3D0] px-3 py-1 text-xs font-semibold text-[#059669]">
                    Last Score: {scores[activeGame]}%
                  </span>
                )}
              </div>

              {paused ? (
                <div className="py-14 text-center space-y-3">
                  <p className="text-sm font-semibold text-[#0F172A]">Test Paused</p>
                  <button
                    type="button"
                    onClick={() => setPaused(false)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] text-white text-xs font-semibold px-4 py-2"
                  >
                    <Play className="h-3.5 w-3.5" /> Resume Test
                  </button>
                </div>
              ) : (
                <div>
                  {activeGame === 'word' && (
                    <WordRecallGame onComplete={(pct) => handleGameComplete('word', pct)} />
                  )}
                  {activeGame === 'memory' && (
                    <MemoryMatchGame onComplete={(pct) => handleGameComplete('memory', pct)} />
                  )}
                  {activeGame === 'sequence' && (
                    <SequenceRecallGame onComplete={(pct) => handleGameComplete('sequence', pct)} />
                  )}
                  {activeGame === 'attention' && (
                    <AttentionReactionGame
                      onComplete={(pct) => handleGameComplete('attention', pct)}
                    />
                  )}
                  {activeGame === 'pattern' && (
                    <PatternClockGame onComplete={(pct) => handleGameComplete('pattern', pct)} />
                  )}
                </div>
              )}

              {/* Bottom Action Bar matching reference */}
              <div className="pt-3 border-t border-[#E2ECF7] flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setPaused((p) => !p)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2ECF7] bg-white hover:bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#475569]"
                >
                  {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                  {paused ? 'Resume Test' : 'Pause Test'}
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowSummary(true)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2ECF7] bg-white hover:bg-[#F8FAFC] px-3.5 py-2 text-xs font-semibold text-[#475569]"
                  >
                    <Square className="h-3 w-3" />
                    Stop Test
                  </button>
                  {nextGame && (
                    <button
                      type="button"
                      onClick={() => setActiveGame(nextGame.id)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#1D4ED8] text-white px-4 py-2 text-xs font-semibold shadow-sm"
                    >
                      Next: {nextGame.title}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </>
          )}
        </section>

        {/* Right: Test Progress Summary Card */}
        <aside className="lg:col-span-4 glass-card p-5 space-y-5">
          <h2 className="text-sm font-bold text-[#0F172A]">Test Progress</h2>

          <div className="flex items-center gap-4">
            <CircularScoreRing score={overallCognitiveScore} size={86} strokeWidth={8} />
            <div>
              <p className="text-xs text-[#64748B]">Overall Score</p>
              <p className="text-2xl font-bold text-[#0F172A]">
                {overallCognitiveScore} <span className="text-sm font-medium text-[#64748B]">/100</span>
              </p>
            </div>
          </div>

          <div className="space-y-2.5 pt-3 border-t border-[#E2ECF7]">
            <p className="text-xs font-bold text-[#0F172A]">Current Session</p>
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#64748B]">Tests Completed</span>
              <span className="font-semibold text-[#0F172A]">
                {completedCount}/{GAMES.length}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#64748B]">Correct Answers</span>
              <span className="font-semibold text-[#0F172A]">16/20</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#64748B]">Current Streak</span>
              <span className="font-semibold text-[#0F172A]">6</span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#64748B]">Time Spent</span>
              <span className="font-semibold text-[#0F172A]">08:45 min</span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowSummary((s) => !s)}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1D4ED8] text-xs font-semibold py-2.5 transition-colors"
          >
            <Trophy className="h-4 w-4" />
            {showSummary ? 'Return to Active Game' : 'View Domain Breakdown'}
          </button>
        </aside>
      </div>
    </div>
  )
}
