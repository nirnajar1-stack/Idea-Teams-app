import {
  SCOPE_LABELS,
  type OpenTasksScope,
} from '../../lib/openTasksAnalytics'
import { cn } from '../../lib/cn'

export function OpenTasksScopeToggle({
  scope,
  showTeam,
  onChange,
}: {
  scope: OpenTasksScope
  showTeam: boolean
  onChange: (scope: OpenTasksScope) => void
}) {
  const options: OpenTasksScope[] = showTeam
    ? ['visible', 'mine', 'team']
    : ['visible', 'mine']

  return (
    <div
      className="flex max-w-full gap-1 overflow-x-auto rounded-full bg-surface-container p-1"
      role="group"
      aria-label="היקף משימות"
    >
      {options.map((option) => (
        <button
          key={option}
          type="button"
          onClick={() => onChange(option)}
          aria-pressed={scope === option}
          className={cn(
            'min-h-10 shrink-0 rounded-full px-3 py-1.5 font-label-md transition-colors',
            scope === option
              ? 'bg-surface-container-lowest text-on-surface shadow-soft'
              : 'text-secondary hover:text-on-surface',
          )}
        >
          {SCOPE_LABELS[option]}
        </button>
      ))}
    </div>
  )
}
