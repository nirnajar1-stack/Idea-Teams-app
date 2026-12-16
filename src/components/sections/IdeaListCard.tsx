import { Archive, ArrowLeft, Code, ListTodo, Rocket, Verified, Wrench } from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { useAppRoutes } from '../../context/EmbedModeContext'
import { useIdeas } from '../../context/IdeasContext'
import { useFlashOnChange } from '../../hooks/useFlashOnChange'
import {
  CATEGORY_LABELS,
  formatIdeaDate,
  getProjectProgressUnits,
  isContainerIdea,
  isProjectIdea,
  PRIORITY_LABELS,
} from '../../lib/ideaUtils'
import { cn } from '../../lib/cn'
import type { Idea, IdeaPriority } from '../../types/idea'
import { Badge } from '../ui/Badge'
import { ContainerBadge } from '../ui/ContainerBadge'
import { ProjectBadge } from '../ui/ProjectBadge'
import { ProgressBar } from '../ui/ProgressBar'
import { ExecutionBadge } from '../ui/ExecutionBadge'
import { InboxBadge } from '../ui/InboxBadge'
import { IdeaSourceBadge } from '../ui/IdeaSourceBadge'
import { MetaBadgeRow } from '../ui/MetaBadgeRow'
import { TargetDateBadge } from '../ui/TargetDateBadge'
import { WorkflowStatusBadge } from '../ui/WorkflowStatusBadge'

export interface IdeaListCardProps {
  idea: Idea
  compact?: boolean
  completed?: boolean
  showInboxActions?: boolean
  onRestoreFromInbox?: (ideaId: string) => void
  showMasterExecutionToggle?: boolean
  onExecutionToggle?: (ideaId: string, send: boolean) => void
}

const priorityVariant: Record<
  IdeaPriority,
  'priority-high' | 'priority-medium' | 'priority-low'
> = {
  high: 'priority-high',
  medium: 'priority-medium',
  low: 'priority-low',
}

export function IdeaListCard({
  idea,
  compact = false,
  completed = false,
  showInboxActions = false,
  onRestoreFromInbox,
  showMasterExecutionToggle = false,
  onExecutionToggle,
}: IdeaListCardProps) {
  const routes = useAppRoutes()
  const { getSubIdeas, ideas } = useIdeas()
  const executionFlash = useFlashOnChange(idea.sentToExecution)
  const priorityFlash = useFlashOnChange(idea.priority)
  const CategoryIcon =
    idea.category === 'development'
      ? Code
      : idea.category === 'technical'
        ? Wrench
        : Verified
  const subIdeas = isContainerIdea(idea) || isProjectIdea(idea) ? getSubIdeas(idea.id) : []
  const subCount = isContainerIdea(idea) ? subIdeas.length : 0
  const ideasById = useMemo(() => new Map(ideas.map((i) => [i.id, i])), [ideas])
  const projectStats = isProjectIdea(idea)
    ? getProjectProgressUnits(idea.id, ideasById)
    : null

  const executionToggleButton = showMasterExecutionToggle && onExecutionToggle && (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault()
        const send = !idea.sentToExecution
        onExecutionToggle(idea.id, send)
        toast.success(send ? 'סומן לביצוע' : 'הוסר תיוג לביצוע')
      }}
      className={cn(
        'inline-flex shrink-0 items-center gap-1 border border-primary/20 bg-primary/5 px-2.5 py-1.5 font-label-sm text-primary transition-all duration-300 hover:bg-primary/10',
        executionFlash,
      )}
    >
      <ListTodo className="h-3.5 w-3.5" />
      {idea.sentToExecution ? 'הסר לביצוע' : 'תייג לביצוע'}
    </button>
  )

  const restoreButton = showInboxActions && onRestoreFromInbox && (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault()
        onRestoreFromInbox(idea.id)
        toast.success('הוחזר לבקשות/רעיונות פעילים')
      }}
      className="inline-flex shrink-0 items-center gap-1 border border-primary/20 bg-primary/5 px-2.5 py-1.5 font-label-sm text-primary transition-colors hover:bg-primary/10"
    >
      <Rocket className="h-3.5 w-3.5" />
      החזר לפעילים
    </button>
  )

  if (compact) {
    return (
      <article
        className={cn(
          'group flex items-center gap-3 border border-border-light bg-surface-container-lowest/90 px-3 py-2.5 transition-colors hover:border-primary/30 hover:bg-primary/5',
          (completed || idea.workflowStatus === 'completed') &&
            'border-success-vibrant/20 bg-success-vibrant/5',
          idea.workflowStatus === 'cancelled' && 'border-error/20 bg-error/5',
          showInboxActions && 'border-inbox/20',
        )}
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-container-low text-[9px] font-semibold text-secondary">
          {idea.authorInitials}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="truncate font-label-md text-on-surface group-hover:text-primary">
              {idea.title}
            </h3>
            <Badge
              variant={priorityVariant[idea.priority]}
              className={cn('!py-0 text-[10px]', priorityFlash)}
            >
              {PRIORITY_LABELS[idea.priority]}
            </Badge>
            <WorkflowStatusBadge
              status={completed ? 'completed' : idea.workflowStatus}
              compact
            />
            <TargetDateBadge
              targetStartDate={idea.targetStartDate}
              workflowStatus={completed ? 'completed' : idea.workflowStatus}
              compact
            />
            {projectStats && (
              <ProjectBadge
                completed={projectStats.completed}
                total={projectStats.total}
                compact
              />
            )}
          </div>
          <p className="truncate font-label-sm text-secondary">
            {idea.authorName} · {formatIdeaDate(idea.createdAt)}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          {executionToggleButton}
          {restoreButton}
          <Link
            to={routes.ideaDetail(idea.id)}
            className="p-2 text-primary transition-colors hover:bg-primary/10"
            aria-label={`פרטים — ${idea.title}`}
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
        </div>
      </article>
    )
  }

  const primaryBadges = (
    <>
      <Badge
        variant={priorityVariant[idea.priority]}
        className={priorityFlash}
      >
        {PRIORITY_LABELS[idea.priority]}
      </Badge>
      <WorkflowStatusBadge
        status={completed ? 'completed' : idea.workflowStatus}
      />
      <Badge variant="surface" icon={<CategoryIcon className="h-3.5 w-3.5" />}>
        {CATEGORY_LABELS[idea.category]}
      </Badge>
      <TargetDateBadge
        targetStartDate={idea.targetStartDate}
        workflowStatus={completed ? 'completed' : idea.workflowStatus}
        compact
      />
    </>
  )

  const secondaryBadges = (
    <>
      {showInboxActions && (
        <Badge variant="surface" icon={<Archive className="h-3.5 w-3.5" />} className="text-inbox">
          Inbox
        </Badge>
      )}
      {isContainerIdea(idea) && <ContainerBadge subCount={subCount} compact />}
      {projectStats && (
        <ProjectBadge
          completed={projectStats.completed}
          total={projectStats.total}
          compact
        />
      )}
      {!showInboxActions && idea.sendToMaybeInbox && <InboxBadge />}
      {idea.sentToExecution && <ExecutionBadge />}
      <IdeaSourceBadge source={idea.ideaSource} />
      <span className="font-label-sm text-secondary">
        {formatIdeaDate(idea.createdAt)}
      </span>
    </>
  )

  return (
    <article
      className={cn(
        'desktop-density-list-card glass-card-hover group p-6 md:p-7',
        (completed || idea.workflowStatus === 'completed') &&
          'border-success-vibrant/25 bg-success-vibrant/5',
        idea.workflowStatus === 'cancelled' && 'border-error/25 bg-error/5',
        showInboxActions && 'border-inbox/20',
      )}
    >
      <div className="flex flex-col justify-between gap-4">
        <div className="flex-1">
          <MetaBadgeRow
            className="mb-3"
            primary={primaryBadges}
            secondary={secondaryBadges}
          />
          <h3 className="mb-2 font-display text-headline-md text-on-surface transition-colors group-hover:text-primary">
            {idea.title}
          </h3>
          <p className="mb-6 line-clamp-2 font-body-md text-on-surface-variant">
            {idea.description}
          </p>
          {projectStats && projectStats.total > 0 && (
            <div className="mb-6 max-w-xs">
              <ProgressBar
                percent={projectStats.percent}
                label={`${projectStats.completed}/${projectStats.total}`}
              />
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-surface-container-low text-[10px] font-semibold text-secondary">
                {idea.authorInitials}
              </div>
              <span className="font-label-sm text-secondary">
                נפתח על ידי <span className="text-on-surface">{idea.authorName}</span>
              </span>
            </div>
            <div className="flex items-center gap-2">
              {executionToggleButton}
              {restoreButton}
              <Link
                to={routes.ideaDetail(idea.id)}
                className="flex items-center gap-1 font-label-md text-primary hover:underline decoration-2 underline-offset-4"
              >
                פרטים נוספים
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </article>
  )
}
