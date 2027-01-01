import { ShieldAlert } from 'lucide-react'
import { cn } from '@/lib/utils'

interface ResearchDisclaimerProps {
  text?: string
  compact?: boolean
  className?: string
}

const DEFAULT_TEXT =
  'NeuroScan AI is an educational and research assistance platform, not a clinical diagnostic medical device. All AI classifications, NLP extractions, Grad-CAM maps, classical ML outputs, and cognitive scores are research outputs only and must not be used for medical diagnosis or medication decisions.'

export function ResearchDisclaimer({ text = DEFAULT_TEXT, compact = false, className }: ResearchDisclaimerProps) {
  if (compact) {
    return
  }

  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-2xl border border-amber/30 bg-amber-subtle p-4 sm:p-5 text-sm text-amber-950',
        className,
      )}
    >
      <div className="w-8 h-8 rounded-xl bg-amber/15 text-amber-700 flex items-center justify-center shrink-0 mt-0.5">
        <ShieldAlert className="w-4 h-4" />
      </div>
      <div>
        <p className="font-semibold text-amber-950">Research &amp; Educational Scope Notice</p>
        <p className="text-xs sm:text-sm text-amber-900/90 mt-1 leading-relaxed">{text}</p>
      </div>
    </div>
  )
}
