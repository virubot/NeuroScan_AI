import React from 'react'
import { Link } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'

interface EmptyStateProps {
  icon: React.ComponentType<{ className?: string }>
  title: string
  description: string
  actionLabel?: string
  actionTo?: string
  onAction?: () => void
}

export function EmptyState({ icon: Icon, title, description, actionLabel, actionTo, onAction }: EmptyStateProps) {
  return (
    <Card className="border-dashed border-border bg-card/60 rounded-2xl">
      <CardContent className="py-14 px-6 flex flex-col items-center text-center max-w-md mx-auto">
        <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-4">
          <Icon className="w-7 h-7" />
        </div>
        <h3 className="text-base font-semibold text-foreground">{title}</h3>
        <p className="text-sm text-muted-foreground mt-1.5 leading-relaxed">{description}</p>
        {actionLabel && actionTo && (
          <Button asChild size="sm" className="mt-5">
            <Link to={actionTo}>{actionLabel}</Link>
          </Button>
        )}
        {actionLabel && !actionTo && onAction && (
          <Button size="sm" className="mt-5" onClick={onAction}>
            {actionLabel}
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
