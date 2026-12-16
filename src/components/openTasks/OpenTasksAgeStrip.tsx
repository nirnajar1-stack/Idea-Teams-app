import type { BreakdownItem, OpenTasksAgeBucket } from '../../lib/openTasksAnalytics'
import { cn } from '../../lib/cn'

export function OpenTasksAgeStrip({
  items,
  selectedKey,
  onSelect,
}: {
  items: BreakdownItem[]
  selectedKey: OpenTasksAgeBucket | null
  onSelect: (key: OpenTasksAgeBucket) => void
}) {
  return (
    <section className="desktop-density-age" aria-label="גיל המשימות">
      <h3 className="mb-3 font-display text-headline-sm text-on-surface">גיל המשימות</h3>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {items.map((item) => {
          const selected = selectedKey === item.key
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onSelect(item.key as OpenTasksAgeBucket)}
              aria-pressed={selected}
              className={cn(
                'flex min-h-12 min-w-[4.5rem] shrink-0 flex-col items-center justify-center rounded-xl border px-3 py-2 transition-colors',
                selected
                  ? 'border-primary/30 bg-primary/10 text-primary'
                  : 'border-border-light bg-surface-container-lowest text-on-surface hover:bg-surface-subtle',
              )}
            >
              <span className="font-label-sm text-secondary">{item.label}</span>
              <span className="font-mono text-base font-semibold">{item.count}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
