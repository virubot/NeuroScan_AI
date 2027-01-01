import { Info } from 'lucide-react'
import { cn } from '@/lib/utils'

export function DemoBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border border-[#C5D8F5] bg-[#EBF2FC] px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-[#2463B9]',
        className,
      )}
    >
      <Info className="h-3 w-3" />
      DEMO / SAMPLE DATA
    </span>
  )
}
