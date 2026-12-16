import { X } from 'lucide-react'

export interface OpenTasksFilterChip {
  id: string
  label: string
  onClear: () => void
}

export function OpenTasksActiveFilters({
  chips,
  onClearAll,
}: {
  chips: OpenTasksFilterChip[]
  onClearAll: () => void
}) {
  if (chips.length === 0) return null

  return (
    <div className="flex flex-wrap items-center gap-2" aria-label="סינון פעיל">
      {chips.map((chip) => (
        <button
          key={chip.id}
          type="button"
          onClick={chip.onClear}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-border-light bg-surface-container-lowest px-3 py-1.5 font-label-sm text-on-surface hover:border-primary/25"
        >
          {chip.label}
          <X className="h-3.5 w-3.5 text-secondary" aria-hidden />
          <span className="sr-only">הסר סינון {chip.label}</span>
        </button>
      ))}
      <button
        type="button"
        onClick={onClearAll}
        className="min-h-10 px-2 font-label-md text-primary hover:underline"
      >
        נקה הכל
      </button>
    </div>
  )
}
