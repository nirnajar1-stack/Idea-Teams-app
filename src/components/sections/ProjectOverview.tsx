import { useMemo } from 'react'
import { useIdeas } from '../../context/IdeasContext'
import {
  formatIdeaDate,
  getProjectProgressUnits,
} from '../../lib/ideaUtils'
import type { Idea } from '../../types/idea'
import { ProgressBar } from '../ui/ProgressBar'

export interface ProjectOverviewProps {
  project: Idea
}

export function ProjectOverview({ project }: ProjectOverviewProps) {
  const { ideas } = useIdeas()
  const ideasById = useMemo(() => new Map(ideas.map((i) => [i.id, i])), [ideas])
  const stats = useMemo(
    () => getProjectProgressUnits(project.id, ideasById),
    [project.id, ideasById],
  )

  const targetLabel = project.targetStartDate
    ? formatIdeaDate(project.targetStartDate)
    : '—'

  return (
    <section className="space-y-4 border-b border-border-light pb-6">
      <ProgressBar
        percent={stats.percent}
        label={`${stats.percent}% התקדמות`}
        stepLabel={
          stats.total === 0
            ? 'אין משימות עדיין'
            : `${stats.completed}/${stats.total} הושלמו`
        }
      />
      <div className="grid grid-cols-2 gap-x-4 gap-y-2 font-label-sm text-secondary sm:flex sm:flex-wrap sm:items-center sm:gap-x-0">
        <span className="text-on-surface sm:after:mx-3 sm:after:text-outline-variant sm:after:content-['·']">
          <span className="font-label-md text-on-surface">{stats.percent}%</span>{' '}
          התקדמות
        </span>
        <span className="sm:after:mx-3 sm:after:text-outline-variant sm:after:content-['·']">
          {stats.completed}/{stats.total} הושלמו
        </span>
        <span className="sm:after:mx-3 sm:after:text-outline-variant sm:after:content-['·']">
          {stats.inProgress} בטיפול
        </span>
        <span className="sm:after:mx-3 sm:after:text-outline-variant sm:after:content-['·']">
          {stats.pending} ממתינות
        </span>
        <span>יעד {targetLabel}</span>
      </div>
    </section>
  )
}
