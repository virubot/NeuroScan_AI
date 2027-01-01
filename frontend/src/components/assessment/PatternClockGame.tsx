import { useEffect, useState } from 'react'
import { Play, CheckCircle2, Clock } from 'lucide-react'
import { cn } from '@/lib/utils'

const TARGET_TIMES = [
  { hour: 7, minute: 25, label: '07:25' },
  { hour: 10, minute: 15, label: '10:15' },
  { hour: 3, minute: 40, label: '03:40' },
]

export function PatternClockGame({ onComplete }: { onComplete: (scorePct: number) => void }) {
  const [roundIdx, setRoundIdx] = useState(0)
  const [userHour, setUserHour] = useState(12)
  const [userMinute, setUserMinute] = useState(0)
  const [timeLeft, setTimeLeft] = useState(30)
  const [running, setRunning] = useState(false)
  const [scoreCount, setScoreCount] = useState(0)
  const [done, setDone] = useState(false)

  const target = TARGET_TIMES[roundIdx]

  useEffect(() => {
    if (!running || done) return
    if (timeLeft <= 0) {
      setRunning(false)
      setDone(true)
      onComplete(Math.round((scoreCount / TARGET_TIMES.length) * 100))
      return
    }
    const id = window.setInterval(() => setTimeLeft((t) => t - 1), 1000)
    return () => window.clearInterval(id)
  }, [running, timeLeft, done, scoreCount, onComplete])

  const start = () => {
    setRoundIdx(0)
    setUserHour(12)
    setUserMinute(0)
    setTimeLeft(30)
    setScoreCount(0)
    setDone(false)
    setRunning(true)
  }

  const checkMatch = () => {
    if (!running || done) return
    if (userHour === target.hour && userMinute === target.minute) {
      const nextScore = scoreCount + 1
      setScoreCount(nextScore)
      if (roundIdx + 1 >= TARGET_TIMES.length) {
        setRunning(false)
        setDone(true)
        onComplete(100)
      } else {
        setRoundIdx((r) => r + 1)
      }
    }
  }

  const formattedUser = `${String(userHour).padStart(2, '0')}:${String(userMinute).padStart(2, '0')}`
  const hourAngle = (userHour % 12) * 30 + userMinute * 0.5
  const minuteAngle = userMinute * 6

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-bold text-[#14243D]">
            Clock &amp; Pattern Recognition
          </h3>
          <p className="text-xs text-[#718096]">
            Set the analog clock hands to match each target time within 30 seconds.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="rounded-lg bg-[#F4F7FB] border border-[#E1E7EF] px-2.5 py-1 font-medium text-[#26364B] inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-[#2463B9]" /> {timeLeft}s
          </span>
          <button
            type="button"
            onClick={start}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#2463B9] hover:bg-[#1E549E] text-white font-semibold px-3.5 py-1.5"
          >
            <Play className="h-3.5 w-3.5" /> {running ? 'Restart' : 'Start'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
        {/* SVG Analog Clock */}
        <div className="md:col-span-6 flex justify-center">
          <div className="rounded-2xl border border-[#E1E7EF] bg-[#F8FAFD] p-5">
            <svg width="210" height="210" viewBox="0 0 210 210">
              <circle cx="105" cy="105" r="96" fill="white" stroke="#CBD5E1" strokeWidth="3" />
              {Array.from({ length: 12 }, (_, i) => {
                const angle = ((i + 1) * 30 - 90) * (Math.PI / 180)
                const x = 105 + Math.cos(angle) * 76
                const y = 105 + Math.sin(angle) * 76 + 4
                return (
                  <text
                    key={i}
                    x={x}
                    y={y}
                    textAnchor="middle"
                    fontSize="12"
                    fontWeight="600"
                    fill="#26364B"
                  >
                    {i + 1}
                  </text>
                )
              })}
              {/* Hour Hand */}
              <line
                x1="105"
                y1="105"
                x2="105"
                y2="56"
                stroke="#14243D"
                strokeWidth="5"
                strokeLinecap="round"
                transform={`rotate(${hourAngle} 105 105)`}
              />
              {/* Minute Hand */}
              <line
                x1="105"
                y1="105"
                x2="105"
                y2="34"
                stroke="#2463B9"
                strokeWidth="3.5"
                strokeLinecap="round"
                transform={`rotate(${minuteAngle} 105 105)`}
              />
              <circle cx="105" cy="105" r="5" fill="#14243D" />
            </svg>
          </div>
        </div>

        {/* Target & Hand Controls */}
        <div className="md:col-span-6 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-xl border border-[#E1E7EF] bg-[#F8FAFD] p-3.5">
              <p className="text-[11px] font-semibold uppercase text-[#718096]">Target (HH:MM)</p>
              <p className="text-2xl font-bold text-[#14243D] mt-0.5">{target.label}</p>
            </div>
            <div className="rounded-xl border border-[#E1E7EF] bg-[#F8FAFD] p-3.5">
              <p className="text-[11px] font-semibold uppercase text-[#718096]">Your Clock</p>
              <p className="text-2xl font-bold text-[#2463B9] mt-0.5">{formattedUser}</p>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-[#E1E7EF] bg-white p-4">
            <div>
              <div className="flex justify-between text-xs font-medium text-[#26364B] mb-1">
                <span>Hour Hand</span>
                <span>{userHour}</span>
              </div>
              <input
                type="range"
                min={1}
                max={12}
                value={userHour}
                disabled={!running}
                onChange={(e) => setUserHour(Number(e.target.value))}
                className="w-full accent-[#14243D]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-medium text-[#26364B] mb-1">
                <span>Minute Hand (5-min steps)</span>
                <span>{String(userMinute).padStart(2, '0')}</span>
              </div>
              <input
                type="range"
                min={0}
                max={55}
                step={5}
                value={userMinute}
                disabled={!running}
                onChange={(e) => setUserMinute(Number(e.target.value))}
                className="w-full accent-[#2463B9]"
              />
            </div>

            <button
              type="button"
              disabled={!running}
              onClick={checkMatch}
              className={cn(
                'w-full rounded-xl py-2.5 text-xs font-semibold text-white transition-colors',
                userHour === target.hour && userMinute === target.minute
                  ? 'bg-[#159B83] hover:bg-[#12836F]'
                  : 'bg-[#14243D] hover:bg-[#1E3456] disabled:opacity-45',
              )}
            >
              Confirm Time ({roundIdx + 1}/{TARGET_TIMES.length})
            </button>
          </div>

          {done && (
            <div className="rounded-xl bg-[#E9F7F4] border border-[#B9E6DC] px-3.5 py-2.5 flex items-center gap-2 text-xs font-semibold text-[#159B83]">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                Completed {scoreCount}/{TARGET_TIMES.length} clock targets!
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
