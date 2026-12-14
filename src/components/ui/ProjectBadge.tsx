import { FolderKanban } from 'lucide-react'
import { cn } from '../../lib/cn'

export interface ProjectBadgeProps {
  completed?: number
  total?: number
  compact?: boolean
  className?: string
}

export function ProjectBadge({
  completed,
  total,
  compact,
  className,
}: ProjectBadgeProps) {
  const showCount =
    typeof completed === 'number' && typeof total === 'number' && total > 0

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary/8 font-label-sm text-primary',
        compact ? 'px-2 py-0.5' : 'px-3 py-1',
        className,
      )}
    >
      <FolderKanban className={cn(compact ? 'h-3 w-3' : 'h-3.5 w-3.5')} aria-hidden />
      {showCount ? `פרויקט · ${completed}/${total}` : 'פרויקט'}
    </span>
  )
}
