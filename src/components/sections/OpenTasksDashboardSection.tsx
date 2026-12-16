import {
  AlertTriangle,
  Clock3,
  Layers3,
  UserX,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ROUTES } from '../../constants/app'
import { useAuth } from '../../context/AuthContext'
import { useGroups } from '../../context/GroupsContext'
import { useIdeas } from '../../context/IdeasContext'
import { useLabels } from '../../context/LabelsContext'
import { useUsers } from '../../context/UsersContext'
import {
  AGE_BUCKETS,
  ATTENTION_LABELS,
  buildVisibleIdeasById,
  clearOpenTasksFilters,
  DEFAULT_OPEN_TASKS_FILTER,
  DIMENSION_LABELS,
  hasActiveOpenTasksFilters,
  OPEN_TASKS_PAGE_SIZE,
  runOpenTasksPipeline,
  SCOPE_LABELS,
  UNASSIGNED_KEY,
  UNLABELED_KEY,
  type OpenTasksAgeBucket,
  type OpenTasksAttentionFilter,
  type OpenTasksDimension,
  type OpenTasksFilterState,
  type OpenTasksScope,
} from '../../lib/openTasksAnalytics'
import { IDEA_SOURCE_LABELS } from '../../lib/ideaUtils'
import { cn } from '../../lib/cn'
import { OpenTasksActiveFilters } from '../openTasks/OpenTasksActiveFilters'
import { OpenTasksAgeStrip } from '../openTasks/OpenTasksAgeStrip'
import { OpenTasksBreakdownPanel } from '../openTasks/OpenTasksBreakdownPanel'
import { OpenTasksDimensionSelect } from '../openTasks/OpenTasksDimensionSelect'
import { OpenTasksMetricTile } from '../openTasks/OpenTasksMetricTile'
import { OpenTasksScopeToggle } from '../openTasks/OpenTasksScopeToggle'
import { OpenTasksWorkList } from '../openTasks/OpenTasksWorkList'

export interface OpenTasksDashboardSectionProps {
  variant?: 'full' | 'home'
}

export function OpenTasksDashboardSection({
  variant = 'full',
}: OpenTasksDashboardSectionProps) {
  const { visibleIdeas } = useIdeas()
  const { labels } = useLabels()
  const { usersById } = useUsers()
  const { myGroupIds } = useGroups()
  const { user } = useAuth()
  const [filters, setFilters] = useState<OpenTasksFilterState>(DEFAULT_OPEN_TASKS_FILTER)
  const home = variant === 'home'
  const [visibleCount, setVisibleCount] = useState(OPEN_TASKS_PAGE_SIZE)

  const showTeam = myGroupIds.length > 0

  useEffect(() => {
    if (!showTeam && filters.scope === 'team') {
      setFilters((prev) => ({ ...prev, scope: 'visible' }))
    }
  }, [showTeam, filters.scope])

  useEffect(() => {
    setVisibleCount(OPEN_TASKS_PAGE_SIZE)
  }, [filters])

  const labelNameById = useMemo(
    () => new Map(labels.map((label) => [label.id, label.name])),
    [labels],
  )
  const ownerNameById = useMemo(() => {
    const map = new Map<string, string>()
    for (const stored of usersById.values()) map.set(stored.id, stored.name)
    return map
  }, [usersById])

  const view = useMemo(
    () =>
      runOpenTasksPipeline(
        visibleIdeas,
        filters,
        user?.id ?? '',
        myGroupIds,
        labelNameById,
        ownerNameById,
      ),
    [visibleIdeas, filters, user?.id, myGroupIds, labelNameById, ownerNameById],
  )

  const visibleById = useMemo(
    () => buildVisibleIdeasById(visibleIdeas),
    [visibleIdeas],
  )

  const patch = (next: Partial<OpenTasksFilterState>) => {
    setFilters((prev) => ({ ...prev, ...next }))
  }

  const toggleAttention = (value: OpenTasksAttentionFilter | null) => {
    setFilters((prev) => ({
      ...prev,
      attentionFilter: prev.attentionFilter === value ? null : value,
    }))
  }

  const chips = useMemo(() => {
    const items: Array<{ id: string; label: string; onClear: () => void }> = []
    if (filters.scope !== 'visible') {
      items.push({
        id: 'scope',
        label: SCOPE_LABELS[filters.scope],
        onClear: () => patch({ scope: 'visible' }),
      })
    }
    if (filters.selectedKey) {
      const selected = view.breakdown.find((item) => item.key === filters.selectedKey)
      const fallback =
        filters.selectedKey === UNASSIGNED_KEY
          ? 'ללא אחראי'
          : filters.selectedKey === UNLABELED_KEY
            ? 'ללא לייבל'
            : filters.dimension === 'source'
              ? IDEA_SOURCE_LABELS[filters.selectedKey as keyof typeof IDEA_SOURCE_LABELS] ??
                filters.selectedKey
              : ownerNameById.get(filters.selectedKey) ??
                labelNameById.get(filters.selectedKey) ??
                filters.selectedKey
      items.push({
        id: 'selected',
        label: selected?.label ?? fallback,
        onClear: () => patch({ selectedKey: null }),
      })
    }
    if (filters.ageBucket) {
      items.push({
        id: 'age',
        label: AGE_BUCKETS.find((bucket) => bucket.key === filters.ageBucket)?.label ?? filters.ageBucket,
        onClear: () => patch({ ageBucket: null }),
      })
    }
    if (filters.attentionFilter) {
      items.push({
        id: 'attention',
        label: ATTENTION_LABELS[filters.attentionFilter],
        onClear: () => patch({ attentionFilter: null }),
      })
    }
    return items
  }, [filters, view.breakdown, ownerNameById, labelNameById])

  return (
    <section
      className={cn('open-tasks-dashboard', home && '!mb-5 md:!mb-6')}
      aria-label="דשבורד משימות פתוחות"
    >
      <div
        className={cn(
          'open-tasks-dashboard__shell',
          home && '!rounded-[1.35rem] !p-4 md:!p-5',
        )}
      >
        <header className="open-tasks-dashboard__header !mb-4 !pb-4 md:!mb-5">
          <div className="text-right">
            <span className="section-eyebrow">ניהול תפוקה</span>
            <h2 className={cn('font-display text-label-md text-on-surface md:text-headline-md', !home && 'desktop-density-section-label')}>
              משימות פתוחות
            </h2>
          </div>
          <OpenTasksScopeToggle
            scope={filters.scope}
            showTeam={showTeam}
            onChange={(scope: OpenTasksScope) => patch({ scope })}
          />
        </header>

        <div className={cn('open-tasks-dashboard__kpi-grid', home && '!mb-4 md:!mb-5')}>
          <OpenTasksMetricTile
            compact
            label="פתוחות"
            value={view.kpis.open}
            icon={Layers3}
            selected={filters.attentionFilter == null}
            onClick={() => patch({ attentionFilter: null })}
          />
          <OpenTasksMetricTile
            compact
            label="לטיפול עכשיו"
            value={view.kpis.attention}
            icon={Clock3}
            tone={view.kpis.attention > 0 ? 'attention' : 'neutral'}
            selected={filters.attentionFilter === 'attention'}
            onClick={() => toggleAttention('attention')}
          />
          <OpenTasksMetricTile
            compact
            label="באיחור"
            value={view.kpis.overdue}
            icon={AlertTriangle}
            tone={view.kpis.overdue > 0 ? 'warning' : 'neutral'}
            selected={filters.attentionFilter === 'overdue'}
            onClick={() => toggleAttention('overdue')}
          />
          <OpenTasksMetricTile
            compact
            label="ללא אחראי"
            value={view.kpis.unassigned}
            icon={UserX}
            tone={view.kpis.unassigned > 0 ? 'attention' : 'neutral'}
            selected={filters.attentionFilter === 'unassigned'}
            onClick={() => toggleAttention('unassigned')}
          />
        </div>

        <div className="mb-4 flex flex-col gap-3">
          <OpenTasksDimensionSelect
            dimension={filters.dimension}
            onChange={(dimension: OpenTasksDimension) =>
              patch({ dimension, selectedKey: null })
            }
          />
          {filters.dimension !== 'age' && (
            <OpenTasksBreakdownPanel
              title={`לפי ${DIMENSION_LABELS[filters.dimension]}`}
              items={view.breakdown}
              emptyLabel="אין משימות פתוחות בפילוח זה"
              compact={home}
              selectedKey={filters.selectedKey}
              onSelect={(key) =>
                patch({ selectedKey: filters.selectedKey === key ? null : key })
              }
            />
          )}
        </div>

        <div className="mb-4">
          <OpenTasksAgeStrip
            items={view.ageStrip}
            selectedKey={filters.ageBucket}
            onSelect={(key: OpenTasksAgeBucket) =>
              patch({ ageBucket: filters.ageBucket === key ? null : key })
            }
          />
        </div>

        {home ? (
          <>
            {chips.length > 0 && (
              <div className="mb-4">
                <OpenTasksActiveFilters
                  chips={chips}
                  onClearAll={() => setFilters((prev) => clearOpenTasksFilters(prev))}
                />
              </div>
            )}
            <div className="text-center">
              <Link
                to={ROUTES.openTasksDashboard}
                className="font-label-md text-primary hover:underline"
              >
                לכל המשימות הפתוחות
              </Link>
            </div>
          </>
        ) : (
          <>
            <div className="mb-4">
              <OpenTasksActiveFilters
                chips={chips}
                onClearAll={() => setFilters((prev) => clearOpenTasksFilters(prev))}
              />
            </div>

            <OpenTasksWorkList
              ideas={view.list}
              visibleById={visibleById}
              ownerNameById={ownerNameById}
              labelNameById={labelNameById}
              visibleCount={visibleCount}
              onShowMore={() => setVisibleCount((count) => count + OPEN_TASKS_PAGE_SIZE)}
              filteredEmpty={hasActiveOpenTasksFilters(filters) && view.operational.length > 0}
              onClearFilters={() => setFilters((prev) => clearOpenTasksFilters(prev))}
            />
          </>
        )}
      </div>
    </section>
  )
}
