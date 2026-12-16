import { Link } from 'react-router-dom'
import { useAppRoutes } from '../../context/EmbedModeContext'
import {
  assigneeUserIdsOf,
  daysOpen,
  operationalContextLabel,
  OPEN_TASKS_PAGE_SIZE,
} from '../../lib/openTasksAnalytics'
import { IDEA_SOURCE_LABELS, type IdeasById } from '../../lib/ideaUtils'
import { extractLabelIds } from '../../lib/labelTags'
import type { Idea } from '../../types/idea'
import { EmptyState } from '../ui/EmptyState'
import { TargetDateBadge } from '../ui/TargetDateBadge'
import { WorkflowStatusBadge } from '../ui/WorkflowStatusBadge'

function ownerLabel(idea: Idea, ownerNameById: Map<string, string>): string {
  const ids = assigneeUserIdsOf(idea)
  if (ids.length === 0) return 'ללא אחראי'
  return ids.map((id) => ownerNameById.get(id) ?? id).join(', ')
}

function labelsText(idea: Idea, labelNameById: Map<string, string>): string {
  const ids = extractLabelIds(idea.tags)
  if (ids.length === 0) return 'ללא לייבל'
  return ids.map((id) => labelNameById.get(id) ?? id).join(', ')
}

export function OpenTasksWorkList({
  ideas,
  visibleById,
  ownerNameById,
  labelNameById,
  visibleCount,
  onShowMore,
  filteredEmpty,
  onClearFilters,
}: {
  ideas: Idea[]
  visibleById: IdeasById
  ownerNameById: Map<string, string>
  labelNameById: Map<string, string>
  visibleCount: number
  onShowMore: () => void
  filteredEmpty: boolean
  onClearFilters: () => void
}) {
  const routes = useAppRoutes()
  const shown = ideas.slice(0, visibleCount)
  const remaining = ideas.length - shown.length

  if (ideas.length === 0) {
    return (
      <EmptyState
        title={
          filteredEmpty
            ? 'לא נמצאו משימות התואמות לסינון'
            : 'אין משימות פתוחות'
        }
        action={
          filteredEmpty ? (
            <button
              type="button"
              onClick={onClearFilters}
              className="font-label-md text-primary hover:underline"
            >
              נקה סינון
            </button>
          ) : undefined
        }
      />
    )
  }

  return (
    <section aria-label="רשימת משימות פתוחות">
      <ul className="space-y-2 md:hidden">
        {shown.map((idea) => {
          const context = operationalContextLabel(idea, visibleById)
          return (
            <li key={idea.id}>
              <Link
                to={routes.ideaDetail(idea.id)}
                className="block min-h-12 rounded-[1.25rem] bg-surface-container-lowest p-3 shadow-soft"
              >
                <p className="line-clamp-2 font-label-md leading-snug text-on-surface">
                  {idea.title}
                </p>
                {context && (
                  <p className="mt-0.5 truncate text-micro text-secondary">{context}</p>
                )}
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                  <WorkflowStatusBadge status={idea.workflowStatus} compact />
                  <span className="text-micro text-secondary">
                    {ownerLabel(idea, ownerNameById)}
                  </span>
                  <span className="text-micro text-secondary">{daysOpen(idea)} ימים</span>
                  <TargetDateBadge
                    targetStartDate={idea.targetStartDate}
                    workflowStatus={idea.workflowStatus}
                    compact
                  />
                </div>
              </Link>
            </li>
          )
        })}
      </ul>

      <div className="hidden overflow-x-auto rounded-[1.35rem] border border-border-light bg-surface-container-lowest md:block">
        <table className="w-full min-w-[720px] text-right">
          <thead className="border-b border-border-light bg-surface-subtle">
            <tr>
              <th className="px-3 py-3 font-label-sm text-secondary">משימה</th>
              <th className="px-3 py-3 font-label-sm text-secondary">מקור</th>
              <th className="px-3 py-3 font-label-sm text-secondary">אחראי</th>
              <th className="px-3 py-3 font-label-sm text-secondary">לייבל</th>
              <th className="px-3 py-3 font-label-sm text-secondary">סטטוס</th>
              <th className="px-3 py-3 font-label-sm text-secondary">גיל</th>
              <th className="px-3 py-3 font-label-sm text-secondary">יעד</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((idea) => {
              const context = operationalContextLabel(idea, visibleById)
              return (
                <tr
                  key={idea.id}
                  className="border-b border-border-light/80 last:border-0 hover:bg-surface-subtle"
                >
                  <td className="px-3 py-2.5">
                    <Link
                      to={routes.ideaDetail(idea.id)}
                      className="block min-h-10 font-label-md text-on-surface hover:text-primary"
                    >
                      <span className="line-clamp-1">{idea.title}</span>
                      {context && (
                        <span className="mt-0.5 block truncate text-micro text-secondary">
                          {context}
                        </span>
                      )}
                    </Link>
                  </td>
                  <td className="px-3 py-2.5 text-body-sm text-secondary">
                    {IDEA_SOURCE_LABELS[idea.ideaSource]}
                  </td>
                  <td className="px-3 py-2.5 text-body-sm text-secondary">
                    {ownerLabel(idea, ownerNameById)}
                  </td>
                  <td className="px-3 py-2.5 text-body-sm text-secondary">
                    {labelsText(idea, labelNameById)}
                  </td>
                  <td className="px-3 py-2.5">
                    <WorkflowStatusBadge status={idea.workflowStatus} compact />
                  </td>
                  <td className="px-3 py-2.5 font-mono text-sm text-on-surface">
                    {daysOpen(idea)}
                  </td>
                  <td className="px-3 py-2.5">
                    <TargetDateBadge
                      targetStartDate={idea.targetStartDate}
                      workflowStatus={idea.workflowStatus}
                      compact
                    />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {remaining > 0 && (
        <div className="mt-3 text-center">
          <button
            type="button"
            onClick={onShowMore}
            className="btn-secondary-light inline-flex min-h-10 items-center px-4 py-2 text-sm"
          >
            הצג עוד ({Math.min(OPEN_TASKS_PAGE_SIZE, remaining)})
          </button>
        </div>
      )}
    </section>
  )
}
