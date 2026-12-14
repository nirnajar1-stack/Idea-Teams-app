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

  return (
    <div className="space-y-6">
      {error && (
        <p className="border border-error/30 bg-error/5 px-4 py-3 font-body-md text-error">
          {error}
        </p>
      )}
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
  )
}
