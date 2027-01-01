import { cn } from '@/lib/utils'

interface SemiCircularGaugeProps {
  value: number
  label: string
  size?: 'sm' | 'md' | 'lg'
  color?: string
  className?: string
}

export function SemiCircularGauge({
  value,
  label,
  size = 'md',
  color = '#159B83',
  className,
}: SemiCircularGaugeProps) {
  const clamped = Math.max(0, Math.min(100, value))
  const radius = size === 'lg' ? 76 : size === 'sm' ? 48 : 62
  const strokeWidth = size === 'lg' ? 14 : size === 'sm' ? 9 : 12
  const circumference = 2 * Math.PI * radius
  // 255-degree open bottom arc (matching reference image)
  const arcFraction = 255 / 360
  const arcLength = circumference * arcFraction
  const filledLength = (clamped / 100) * arcLength
  const svgSize = (radius + strokeWidth) * 2

  return (
    <div className={cn('relative inline-flex items-center justify-center', className)}>
      <svg
        width={svgSize}
        height={svgSize}
        viewBox={`0 0 ${svgSize} ${svgSize}`}
        className="overflow-visible"
        aria-label={`${clamped.toFixed(1)}% ${label}`}
      >
        {/* Background track */}
        <circle
          cx={svgSize / 2}
          cy={svgSize / 2}
          r={radius}
          fill="none"
          stroke="#E8EEF6"
          strokeWidth={strokeWidth}
          strokeDasharray={`${arcLength} ${circumference}`}
          strokeLinecap="round"
          transform={`rotate(142.5 ${svgSize / 2} ${svgSize / 2})`}
        />
        {/* Active progress arc */}
        <circle
          cx={svgSize / 2}
          cy={svgSize / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={`${filledLength} ${circumference}`}
          strokeLinecap="round"
          transform={`rotate(142.5 ${svgSize / 2} ${svgSize / 2})`}
          className="transition-all duration-500 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center pt-1 text-center">
        <span
          className={cn(
            'font-bold tracking-tight text-[#26364B] leading-none',
            size === 'lg' ? 'text-3xl' : size === 'sm' ? 'text-lg' : 'text-2xl',
          )}
        >
          {clamped.toFixed(1)}%
        </span>
        <span
          className={cn(
            'font-medium text-[#718096] mt-1',
            size === 'lg' ? 'text-sm' : 'text-xs',
          )}
        >
          {label}
        </span>
      </div>
    </div>
  )
}

interface CircularScoreRingProps {
  score: number
  max?: number
  size?: number
  strokeWidth?: number
  color?: string
  className?: string
}

export function CircularScoreRing({
  score,
  max = 100,
  size = 112,
  strokeWidth = 10,
  color = '#159B83',
  className,
}: CircularScoreRingProps) {
  const pct = Math.max(0, Math.min(100, (score / max) * 100))
  const radius = (size - strokeWidth) / 2
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference - (pct / 100) * circumference

  return (
    <div className={cn('relative inline-flex items-center justify-center', className)}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#E8EEF6"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={strokeWidth}
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          className="transition-all duration-500 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-xl font-bold text-[#26364B] tracking-tight">
          {score}
          <span className="text-sm font-semibold text-[#718096]">/{max}</span>
        </span>
      </div>
    </div>
  )
}
