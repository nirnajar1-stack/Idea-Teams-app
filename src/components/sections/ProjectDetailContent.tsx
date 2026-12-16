import { Calendar, Download, FileText, Image, Ban } from 'lucide-react'
import { useMemo } from 'react'
import {
  formatIdeaDateLong,
  PRIORITY_LABELS,
} from '../../lib/ideaUtils'
import { useIdeas } from '../../context/IdeasContext'
import { IdeaBreadcrumbs } from '../ui/IdeaBreadcrumbs'
import type { Idea, IdeaPriority } from '../../types/idea'
import { Badge } from '../ui/Badge'
import { WorkflowStatusBadge } from '../ui/WorkflowStatusBadge'
import { CollapsibleBlock } from '../ui/CollapsibleBlock'
import { ExecutionBadge } from '../ui/ExecutionBadge'
import { InboxBadge } from '../ui/InboxBadge'
import { IdeaVisibilityBadge } from '../ui/IdeaVisibilityBadge'
import { IdeaSourceBadge } from '../ui/IdeaSourceBadge'
import { TargetDateBadge } from '../ui/TargetDateBadge'
import { IdeaChatSection } from '../chat/IdeaChatSection'
import { ProjectTasksSection } from './ProjectTasksSection'
import { ProjectContentBlocks } from './ProjectContentBlocks'
import { ProjectOverview } from './ProjectOverview'
import { AuditLogSection } from './AuditLogSection'
import { AttachmentUpload } from './AttachmentUpload'
import { GoalsTagsEditor } from './GoalsTagsEditor'
import { TaskLabelSelect } from './TaskLabelSelect'
import { mergeLabelIdsIntoTags, extractLabelIds } from '../../lib/labelTags'
import { chatApiAvailable } from '../../api/chatApi'
import { isSupabaseEnabled } from '../../lib/supabaseClient'

const priorityVariant: Record<
  IdeaPriority,
  'priority-high' | 'priority-medium' | 'priority-low'
> = {
  high: 'priority-high',
  medium: 'priority-medium',
  low: 'priority-low',
}

export interface ProjectDetailContentProps {
  idea: Idea
  tasks?: Idea[]
  canAddSub?: boolean
  canEdit?: boolean
  onUpdate?: (patch: Partial<Idea>) => void
  onCloseProject?: () => void
}

export function ProjectDetailContent({
  idea,
  tasks = [],
  canAddSub = false,
  canEdit = false,
  onUpdate,
  onCloseProject,
}: ProjectDetailContentProps) {
  const { ideas } = useIdeas()
  const ideasById = useMemo(() => new Map(ideas.map((i) => [i.id, i])), [ideas])

  return (
    <div className="desktop-density-project space-y-8 lg:col-span-8">
      {/* 1–2 Header */}
      <header className="desktop-density-project-head space-y-3">
        <IdeaBreadcrumbs idea={idea} ideasById={ideasById} />
        <p className="font-label-sm uppercase tracking-wider text-secondary">
          פרויקט
        </p>
        <h1 className="desktop-density-title font-display text-headline-lg-mobile text-on-surface md:text-headline-lg">
          {idea.title}
        </h1>
        {idea.description ? (
          <p className="max-w-3xl font-body-md leading-relaxed text-on-surface-variant">
            {idea.description}
          </p>
        ) : null}
        {idea.workflowStatus === 'cancelled' && idea.cancelReason ? (
          <div className="flex gap-3 rounded-xl border border-error/20 bg-error/5 p-3">
            <Ban className="mt-0.5 h-5 w-5 shrink-0 text-error" aria-hidden />
            <div>
              <p className="font-label-md text-error">סיבת ביטול</p>
              <p className="mt-1 font-body-md text-on-surface">{idea.cancelReason}</p>
            </div>
          </div>
        ) : null}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <WorkflowStatusBadge status={idea.workflowStatus} />
          <Badge
            variant={priorityVariant[idea.priority]}
          >
            עדיפות {PRIORITY_LABELS[idea.priority]}
          </Badge>
          <TargetDateBadge
            targetStartDate={idea.targetStartDate}
            workflowStatus={idea.workflowStatus}
          />
          <IdeaVisibilityBadge visibility={idea.visibility ?? 'team'} />
        </div>
      </header>

      {/* 3 Overview */}
      <ProjectOverview project={idea} />

      {/* 4 Tasks */}
      <ProjectTasksSection
        parent={idea}
        tasks={tasks}
        canAdd={canAddSub}
        canEdit={canEdit}
        onCloseProject={() => onCloseProject?.()}
      />

      {/* 5 Knowledge */}
      <ProjectContentBlocks projectId={idea.id} canEdit={canEdit} />

      {/* 6 Details */}
      <CollapsibleBlock title="פרטי הפרויקט" defaultOpenDesktop={false} initialOpen={false}>
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <h3 className="mb-2 font-label-md uppercase tracking-wider text-secondary">
                יוצר הפרויקט
              </h3>
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary-container font-bold text-primary">
                  {idea.authorInitials}
                </div>
                <div>
                  <div className="font-label-md text-on-surface">{idea.authorName}</div>
                  <div className="text-[12px] text-secondary">{idea.authorRole}</div>
                </div>
              </div>
            </div>
            <div>
              <h3 className="mb-2 font-label-md uppercase tracking-wider text-secondary">
                מקור הפרויקט
              </h3>
              <IdeaSourceBadge source={idea.ideaSource} />
            </div>
            <div>
              <h3 className="mb-2 font-label-md uppercase tracking-wider text-secondary">
                תאריך יצירה
              </h3>
              <div className="flex items-center gap-2">
                <Calendar className="h-4 w-4 text-secondary" aria-hidden />
                <span className="font-label-md text-on-surface">
                  {formatIdeaDateLong(idea.createdAt)}
                </span>
              </div>
            </div>
            <div>
              <h3 className="mb-2 font-label-md uppercase tracking-wider text-secondary">
                מזהה
              </h3>
              <span className="font-label-sm text-secondary">#{idea.externalId}</span>
            </div>
          </div>

          {(idea.sendToMaybeInbox || idea.sentToExecution) && (
            <div className="flex flex-wrap gap-2">
              {idea.sendToMaybeInbox && <InboxBadge />}
              {idea.sentToExecution && <ExecutionBadge />}
            </div>
          )}

          <TaskLabelSelect
            value={extractLabelIds(idea.tags)}
            onChange={(labelIds) =>
              onUpdate?.({ tags: mergeLabelIdsIntoTags(idea.tags, labelIds) })
            }
            disabled={!canEdit}
          />

          <GoalsTagsEditor
            goals={idea.goals}
            tags={[]}
            disabled={!canEdit}
            onChange={(patch) => {
              if (patch.goals) onUpdate?.({ goals: patch.goals })
            }}
            hideTags
          />

          <div>
            <div className="mb-3 flex items-center gap-2 text-primary">
              <FileText className="h-5 w-5" aria-hidden />
              <h3 className="font-label-md text-on-surface">קבצים מצורפים</h3>
            </div>
            <div className="space-y-2">
              {idea.attachments.length > 0 ? (
                idea.attachments.map((file) =>
                  file.url ? (
                    <a
                      key={file.id}
                      href={file.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex w-full items-center justify-between border-b border-border-light py-2 transition-colors hover:bg-surface-container-low/40"
                    >
                      <div className="flex items-center gap-3">
                        {file.type === 'pdf' ? (
                          <FileText className="h-4 w-4 text-primary" />
                        ) : (
                          <Image className="h-4 w-4 text-primary" />
                        )}
                        <span className="font-label-md text-on-surface">{file.name}</span>
                      </div>
                      <Download className="h-4 w-4 text-secondary transition-colors group-hover:text-primary" />
                    </a>
                  ) : (
                    <div
                      key={file.id}
                      className="flex w-full items-center gap-3 border-b border-border-light py-2"
                    >
                      {file.type === 'pdf' ? (
                        <FileText className="h-4 w-4 text-primary" />
                      ) : (
                        <Image className="h-4 w-4 text-primary" />
                      )}
                      <span className="font-label-md text-on-surface">{file.name}</span>
                    </div>
                  ),
                )
              ) : (
                <p className="font-body-md text-secondary">אין קבצים מצורפים</p>
              )}
              {canEdit && onUpdate && (
                <AttachmentUpload
                  ideaId={idea.id}
                  disabled={!canEdit}
                  onUploaded={(att) =>
                    onUpdate({ attachments: [...idea.attachments, att] })
                  }
                />
              )}
            </div>
          </div>
        </div>
      </CollapsibleBlock>

      {/* 7 Discussion */}
      {chatApiAvailable() && (
        <CollapsibleBlock title="דיון בפרויקט">
          <IdeaChatSection idea={idea} embedded />
        </CollapsibleBlock>
      )}

      {/* 8 Audit */}
      {isSupabaseEnabled() && (
        <CollapsibleBlock title="היסטוריית שינויים" defaultOpenDesktop={false}>
          <AuditLogSection entityType="idea" entityId={idea.id} embedded />
        </CollapsibleBlock>
      )}
    </div>
  )
}
