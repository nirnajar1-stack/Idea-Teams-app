import { useMemo } from 'react'
import { useProjectContent } from '../../hooks/useProjectContent'
import { groupProjectContentByType } from '../../lib/projectContentUtils'
import { ProjectContentSection } from './ProjectContentSection'

export interface ProjectContentBlocksProps {
  projectId: string
  canEdit: boolean
}

export function ProjectContentBlocks({ projectId, canEdit }: ProjectContentBlocksProps) {
  const { items, loading, error, create, update, remove } = useProjectContent(projectId)
  const grouped = useMemo(() => groupProjectContentByType(items), [items])
  const countsLabel = useMemo(() => {
    const d = grouped.decision.length
    const l = grouped.link.length
    const n = grouped.note.length
    return `${d} החלטות · ${l} קישורים · ${n} הערות`
  }, [grouped])

  return (
    <section className="space-y-4">
      <div>
        <h2 className="font-display text-headline-md text-on-surface">
          מידע ותיעוד בפרויקט
        </h2>
        <p className="mt-1 font-label-sm text-secondary">{countsLabel}</p>
      </div>
      {error && (
        <p className="border border-error/30 bg-error/5 px-4 py-3 font-body-md text-error">
          {error}
        </p>
      )}
      <div className="space-y-3">
        <ProjectContentSection
          type="decision"
          items={grouped.decision}
          loading={loading}
          canEdit={canEdit}
          initialOpen={!loading && grouped.decision.length > 0}
          defaultOpenDesktop={false}
          onCreate={create}
          onUpdate={update}
          onRemove={remove}
        />
        <ProjectContentSection
          type="link"
          items={grouped.link}
          loading={loading}
          canEdit={canEdit}
          initialOpen={false}
          defaultOpenDesktop={false}
          onCreate={create}
          onUpdate={update}
          onRemove={remove}
        />
        <ProjectContentSection
          type="note"
          items={grouped.note}
          loading={loading}
          canEdit={canEdit}
          initialOpen={false}
          defaultOpenDesktop={false}
          onCreate={create}
          onUpdate={update}
          onRemove={remove}
        />
      </div>
    </section>
  )
}
