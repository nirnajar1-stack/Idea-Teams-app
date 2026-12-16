import {
  DIMENSION_LABELS,
  type OpenTasksDimension,
} from '../../lib/openTasksAnalytics'
import { cn } from '../../lib/cn'

const DIMENSIONS: OpenTasksDimension[] = ['source', 'owner', 'label', 'age']

export function OpenTasksDimensionSelect({
  dimension,
  onChange,
}: {
  dimension: OpenTasksDimension
  onChange: (dimension: OpenTasksDimension) => void
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="shrink-0 font-label-sm text-secondary">פילוח לפי</span>
      <div
        className="flex max-w-full gap-1 overflow-x-auto"
        role="group"
        aria-label="ממד פילוח"
      >
        {DIMENSIONS.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => onChange(option)}
            aria-pressed={dimension === option}
            className={cn(
              'min-h-10 shrink-0 rounded-full border px-3 py-1.5 font-label-md transition-colors',
              dimension === option
                ? 'border-primary/30 bg-primary/10 text-primary'
                : 'border-border-light text-secondary hover:text-on-surface',
            )}
          >
            {DIMENSION_LABELS[option]}
          </button>
        ))}
      </div>
    </div>
  )
}
