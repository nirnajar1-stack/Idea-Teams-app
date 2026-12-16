import type { BreakdownItem } from '../../lib/openTasksAnalytics'
import { cn } from '../../lib/cn'
import { barColorForItem, relativeBarWidth } from './openTasksChartTheme'

export interface OpenTasksBreakdownPanelProps {
  title: string
  subtitle?: string
  items: BreakdownItem[]
  emptyLabel: string
  palette?: 'default' | 'priority' | 'category' | 'age'
  compact?: boolean
  maxItems?: number
  selectedKey?: string | null
  onSelect?: (key: string) => void
  className?: string
}

export function OpenTasksBreakdownPanel({
  title,
  subtitle,
  items,
  emptyLabel,
  palette = 'default',
  compact = false,
  maxItems,
  selectedKey = null,
  onSelect,
  className,
}: OpenTasksBreakdownPanelProps) {
  const visible = maxItems == null ? items : items.slice(0, maxItems)
  const maxCount = Math.max(0, ...visible.map((item) => item.count))
  const overflow = items.length - visible.length

  return (
    <div
      className={cn(
        'desktop-density-breakdown flex h-full flex-col border border-border-light bg-surface-container-lowest',
        compact ? 'p-4' : 'p-4 md:p-5',
        className,
      )}
    >
      <header className="mb-4 border-b border-border-light/80 pb-3">
        <h3 className="font-display text-headline-sm text-on-surface">{title}</h3>
        {subtitle && (
          <p className="mt-1 text-body-sm leading-relaxed text-secondary">{subtitle}</p>
        )}
      </header>

      {visible.length === 0 ? (
        <p className="flex flex-1 items-center font-body-md text-secondary">{emptyLabel}</p>
      ) : (
        <ul className={cn('space-y-3', compact && 'space-y-2.5')}>
          {visible.map((item, index) => {
            const barClass = barColorForItem(item, index, palette)
            const width = relativeBarWidth(item.count, maxCount)
            const selected = selectedKey === item.key
            const content = (
              <>
                <div className="mb-1.5 flex items-baseline justify-between gap-3">
                  <span className="truncate font-label-md text-on-surface">{item.label}</span>
                  <span className="shrink-0 font-mono text-sm text-on-surface">{item.count}</span>
                </div>
                <div className="h-2.5 w-full overflow-hidden bg-surface-container">
                  <div
                    className={cn('h-full transition-[width] duration-500 ease-out', barClass)}
                    style={{ width: `${width}%` }}
                    role="presentation"
                  />
                </div>
              </>
            )

            return (
              <li key={`${item.key}-${item.label}`}>
                {onSelect ? (
                  <button
                    type="button"
                    onClick={() => onSelect(item.key)}
                    aria-pressed={selected}
                    className={cn(
                      'w-full rounded-xl px-2 py-2 text-right transition-colors',
                      selected
                        ? 'bg-primary/8 ring-1 ring-primary/25'
                        : 'hover:bg-surface-subtle',
                    )}
                  >
                    {content}
                  </button>
                ) : (
                  <div className="px-2 py-1">{content}</div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {overflow > 0 && (
        <p className="mt-4 text-xs text-secondary">+{overflow} קטגוריות נוספות</p>
      )}
    </div>
  )
}
