import type { PredictionClass } from '@/data/demoData'
import { cn } from '@/lib/utils'

export const PREDICTION_STYLE_MAP: Record<
  PredictionClass,
  { dot: string; text: string; bg: string; border: string; hex: string }
> = {
  Normal: {
    dot: 'bg-[#159B83]',
    text: 'text-[#159B83]',
    bg: 'bg-[#E9F7F4]',
    border: 'border-[#B9E6DC]',
    hex: '#159B83',
  },
  'Mild Dementia': {
    dot: 'bg-[#2463B9]',
    text: 'text-[#2463B9]',
    bg: 'bg-[#EBF2FC]',
    border: 'border-[#C5D8F5]',
    hex: '#2463B9',
  },
  'Moderate Dementia': {
    dot: 'bg-[#E68A1E]',
    text: 'text-[#C26D0E]',
    bg: 'bg-[#FEF4E6]',
    border: 'border-[#FADCB6]',
    hex: '#E68A1E',
  },
  'Severe Dementia': {
    dot: 'bg-[#7C3AED]',
    text: 'text-[#6D28D9]',
    bg: 'bg-[#F3EEFE]',
    border: 'border-[#DDD0FB]',
    hex: '#7C3AED',
  },
}

export function PredictionStatusLabel({
  prediction,
  className,
}: {
  prediction: PredictionClass
  className?: string
}) {
  const style = PREDICTION_STYLE_MAP[prediction] ?? PREDICTION_STYLE_MAP.Normal
  return (
    <span className={cn('inline-flex items-center gap-2 font-medium text-sm', style.text, className)}>
      <span className={cn('h-2.5 w-2.5 rounded-full shrink-0', style.dot)} />
      <span>{prediction}</span>
    </span>
  )
}
