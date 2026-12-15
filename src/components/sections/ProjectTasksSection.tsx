import { Check, ChevronDown, CirclePlus, Loader2 } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { useAuth } from '../../context/AuthContext'
import { useGroups } from '../../context/GroupsContext'
import { useIdeas } from '../../context/IdeasContext'
import { usePermissions } from '../../context/PermissionsContext'
import { useUsers } from '../../context/UsersContext'
import {
  formatIdeaDate,
  getProjectProgressUnits,
  getTaskSubProgressUnits,
  WORKFLOW_LABELS,
} from '../../lib/ideaUtils'
import { canCreateSubIdeaWithRules } from '../../lib/permissionMatrix'
import { cn } from '../../lib/cn'
import type { Idea, IdeaWorkflowStatus } from '../../types/idea'
import { WorkflowStatusBadge } from '../ui/WorkflowStatusBadge'
import { DateInput } from '../ui/DateInput'
import { Input } from '../ui/Input'

export interface ProjectTasksSectionProps {
  parent: Idea
  tasks: Idea[]
  canAdd: boolean
  canEdit: boolean
  onCloseProject: () => void
}

const STATUS_OPTIONS: IdeaWorkflowStatus[] = [
  'pending',
  'in_progress',
  'completed',
]

function statusPatch(status: IdeaWorkflowStatus): Partial<Idea> {
  if (status === 'completed') {
    return {
      workflowStatus: status,
      progress: 100,
      progressStep: WORKFLOW_LABELS.completed,
      cancelReason: '',
      cancelledAt: null,
    }
  }
  if (status === 'in_progress') {
    return {
      workflowStatus: status,
      progressStep: WORKFLOW_LABELS.in_progress,
      cancelReason: '',
      cancelledAt: null,
    }
  }
  return {
    workflowStatus: status,
    progress: status === 'pending' ? 0 : undefined,
    progressStep: WORKFLOW_LABELS.pending,
    cancelReason: '',
    cancelledAt: null,
  }
}

type InlineFormTarget =
  | { kind: 'task' }
  | { kind: 'sub'; taskId: string }

export function ProjectTasksSection({
  parent,
  tasks,
  canAdd,
  canEdit,
  onCloseProject,
}: ProjectTasksSectionProps) {
  const { user } = useAuth()
  const { myGroupIds } = useGroups()
  const { addIdea, updateIdea, getSubIdeas, ideas } = useIdeas()
  const { rulesByKey } = usePermissions()
  const { listManageableUsers, usersById } = useUsers()
  const ideasById = useMemo(() => new Map(ideas.map((i) => [i.id, i])), [ideas])
  const stats = useMemo(
    () => getProjectProgressUnits(parent.id, ideasById),
    [parent.id, ideasById],
  )
  const [formTarget, setFormTarget] = useState<InlineFormTarget | null>(null)
  const [saving, setSaving] = useState(false)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [title, setTitle] = useState('')
  const [assigneeId, setAssigneeId] = useState('')
  const [targetStartDate, setTargetStartDate] = useState('')
  const [status, setStatus] = useState<IdeaWorkflowStatus>('pending')

  const users = listManageableUsers().filter(
    (u) => u.active && u.accessLevel !== 'guest',
  )

  const resetForm = () => {
    setTitle('')
    setAssigneeId('')
    setTargetStartDate('')
    setStatus('pending')
    setFormTarget(null)
  }

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault()
    if (!formTarget) return
    if (!title.trim()) {
      toast.error('יש להזין כותרת')
      return
    }
    if (!targetStartDate) {
      toast.error('יש לבחור תאריך יעד')
      return
    }
    if (!user) return

    const parentId = formTarget.kind === 'task' ? parent.id : formTarget.taskId

    setSaving(true)
    try {
      await addIdea({
        title: title.trim(),
        description: '',
        category: parent.category,
        ideaSource: parent.ideaSource,
        priority: 'medium',
        targetStartDate,
        sendToMaybeInbox: false,
        parentId,
        visibility: parent.visibility ?? 'team',
        assigneeUserIds: assigneeId ? [assigneeId] : [],
        workflowStatus: status,
      })
      toast.success(formTarget.kind === 'task' ? 'המשימה נוספה' : 'תת המשימה נוספה')
      resetForm()
    } catch {
      toast.error('היצירה נכשלה')
    } finally {
      setSaving(false)
    }
  }

  const handleTaskPatch = async (taskId: string, patch: Partial<Idea>) => {
    const result = await updateIdea(taskId, patch)
    if (!result.ok) {
      toast.error('העדכון נכשל')
      return
    }
    toast.success('עודכן')
  }

  const showCloseCta =
    stats.allCompleted && parent.workflowStatus !== 'completed'

  const renderForm = () =>
    formTarget && (
      <form
        onSubmit={(e) => void handleCreate(e)}
        className="mb-3 space-y-3 border border-border-light/80 p-3"
      >
        <Input
          label="כותרת"
          name="taskTitle"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder={formTarget.kind === 'task' ? 'שם המשימה' : 'שם תת המשימה'}
          autoFocus
        />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="space-y-2">
            <label className="block font-label-md text-secondary" htmlFor="task-assignee">
              אחראי
            </label>
            <select
              id="task-assignee"
              className="boutique-input"
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
            >
              <option value="">ללא</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
            </select>
          </div>
          <DateInput
            label="תאריך יעד"
            name="taskDue"
            value={targetStartDate}
            onChange={(e) => setTargetStartDate(e.target.value)}
            required
          />
          <div className="space-y-2">
            <label className="block font-label-md text-secondary" htmlFor="task-status">
              סטטוס
            </label>
            <select
              id="task-status"
              className="boutique-input"
              value={status}
              onChange={(e) => setStatus(e.target.value as IdeaWorkflowStatus)}
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {WORKFLOW_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={saving}
            className="btn-boutique inline-flex items-center gap-2"
          >
            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            שמור
          </button>
          <button
            type="button"
            onClick={resetForm}
            className="px-4 py-2 font-label-md text-secondary hover:bg-surface-container-low"
          >
            ביטול
          </button>
        </div>
      </form>
    )

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-headline-md text-on-surface">משימות</h2>
        {canAdd && (
          <button
            type="button"
            onClick={() =>
              setFormTarget((t) => (t?.kind === 'task' ? null : { kind: 'task' }))
            }
            className="btn-boutique inline-flex items-center gap-2"
          >
            <CirclePlus className="h-4 w-4" />
            + משימה
          </button>
        )}
      </div>

      {showCloseCta && canEdit && (
        <div className="flex flex-col gap-2 border border-primary/20 px-3 py-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="font-body-sm text-on-surface">
            כל משימות הפרויקט הושלמו
          </p>
          <button
            type="button"
            onClick={onCloseProject}
            className="btn-boutique inline-flex items-center justify-center gap-2"
          >
            <Check className="h-4 w-4" />
            סגור פרויקט
          </button>
        </div>
      )}

      {formTarget?.kind === 'task' && renderForm()}

      {tasks.length === 0 ? (
        <p className="border border-dashed border-border-light px-4 py-8 text-center font-body-md text-secondary">
          הוסיפו משימות כדי לפרק את הפרויקט לשלבים ברורים.
        </p>
      ) : (
        <ul className="divide-y divide-border-light border-y border-border-light">
          {tasks.map((task) => {
            const expanded = expandedId === task.id
            const subs = getSubIdeas(task.id)
            const subStats = getTaskSubProgressUnits(task.id, ideasById)
            const canAddSub = canCreateSubIdeaWithRules(
              user,
              task,
              myGroupIds,
              rulesByKey,
              ideasById,
              usersById,
            )
            const assigneeName =
              users.find((u) => u.id === task.assigneeUserId)?.name ??
              users.find((u) => task.assigneeUserIds?.includes(u.id))?.name
            const showTaskCloseCta =
              subs.length > 0 &&
              subStats.allCompleted &&
              task.workflowStatus !== 'completed' &&
              canEdit

            return (
              <li key={task.id}>
                <button
                  type="button"
                  onClick={() =>
                    setExpandedId((id) => (id === task.id ? null : task.id))
                  }
                  aria-expanded={expanded}
                  className="flex w-full items-center gap-2 py-3 text-right transition-colors hover:bg-surface-container-low/40 sm:gap-3"
                >
                  <span
                    className={cn(
                      'flex h-5 w-5 shrink-0 items-center justify-center border',
                      task.workflowStatus === 'completed'
                        ? 'border-success-vibrant bg-success-vibrant/15 text-success-vibrant'
                        : 'border-outline-variant text-transparent',
                    )}
                    aria-hidden
                  >
                    <Check className="h-3.5 w-3.5" />
                  </span>
                  <span
                    className={cn(
                      'min-w-0 flex-1 truncate font-label-md text-on-surface',
                      task.workflowStatus === 'completed' &&
                        'text-secondary line-through decoration-outline-variant',
                    )}
                  >
                    {task.title}
                  </span>
                  {subs.length > 0 && (
                    <span className="shrink-0 font-label-sm tabular-nums text-secondary">
                      {subStats.completed}/{subStats.total}
                    </span>
                  )}
                  {assigneeName && (
                    <span className="hidden shrink-0 font-label-sm text-secondary sm:inline">
                      {assigneeName}
                    </span>
                  )}
                  {task.targetStartDate && (
                    <span className="hidden shrink-0 font-label-sm text-secondary md:inline">
                      {formatIdeaDate(task.targetStartDate)}
                    </span>
                  )}
                  <WorkflowStatusBadge status={task.workflowStatus} compact />
                  <ChevronDown
                    className={cn(
                      'h-4 w-4 shrink-0 text-secondary transition-transform',
                      expanded && 'rotate-180',
                    )}
                  />
                </button>

                {expanded && (
                  <div className="space-y-4 pb-4 ps-7">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="space-y-1.5">
                        <label className="block font-label-sm text-secondary">
                          סטטוס
                        </label>
                        <select
                          className="boutique-input"
                          disabled={!canEdit}
                          value={task.workflowStatus}
                          onChange={(e) =>
                            void handleTaskPatch(
                              task.id,
                              statusPatch(e.target.value as IdeaWorkflowStatus),
                            )
                          }
                        >
                          {STATUS_OPTIONS.map((s) => (
                            <option key={s} value={s}>
                              {WORKFLOW_LABELS[s]}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="space-y-1.5">
                        <label className="block font-label-sm text-secondary">
                          אחראי
                        </label>
                        <select
                          className="boutique-input"
                          disabled={!canEdit}
                          value={task.assigneeUserIds?.[0] ?? task.assigneeUserId ?? ''}
                          onChange={(e) => {
                            const id = e.target.value
                            void handleTaskPatch(task.id, {
                              assigneeUserIds: id ? [id] : [],
                              assigneeUserId: id || undefined,
                            })
                          }}
                        >
                          <option value="">ללא</option>
                          {users.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <DateInput
                        label="תאריך יעד"
                        value={task.targetStartDate}
                        disabled={!canEdit}
                        onChange={(e) =>
                          void handleTaskPatch(task.id, {
                            targetStartDate: e.target.value,
                          })
                        }
                      />
                    </div>

                    {showTaskCloseCta && (
                      <div className="flex flex-col gap-2 border border-primary/20 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
                        <p className="font-body-sm text-on-surface">
                          כל תתי המשימות הושלמו
                        </p>
                        <button
                          type="button"
                          className="btn-boutique inline-flex items-center gap-2"
                          onClick={() =>
                            void handleTaskPatch(task.id, statusPatch('completed'))
                          }
                        >
                          <Check className="h-4 w-4" />
                          סגור משימה
                        </button>
                      </div>
                    )}

                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-label-sm text-secondary">תתי משימות</p>
                        {canAddSub && (
                          <button
                            type="button"
                            className="inline-flex items-center gap-1 font-label-md text-primary hover:underline"
                            onClick={() =>
                              setFormTarget((t) =>
                                t?.kind === 'sub' && t.taskId === task.id
                                  ? null
                                  : { kind: 'sub', taskId: task.id },
                              )
                            }
                          >
                            <CirclePlus className="h-4 w-4" />
                            + תת משימה
                          </button>
                        )}
                      </div>

                      {formTarget?.kind === 'sub' &&
                        formTarget.taskId === task.id &&
                        renderForm()}

                      {subs.length > 0 && (
                        <ul className="relative space-y-0 border-s border-outline-variant/70 ps-3">
                          {subs.map((sub) => {
                            const subAssignee =
                              users.find((u) => u.id === sub.assigneeUserId)?.name ??
                              users.find((u) => sub.assigneeUserIds?.includes(u.id))
                                ?.name
                            const done = sub.workflowStatus === 'completed'
                            return (
                              <li
                                key={sub.id}
                                className="flex flex-wrap items-center gap-2 py-2"
                              >
                                <span
                                  className={cn(
                                    'flex h-4 w-4 shrink-0 items-center justify-center border',
                                    done
                                      ? 'border-success-vibrant bg-success-vibrant/15 text-success-vibrant'
                                      : 'border-outline-variant text-transparent',
                                  )}
                                  aria-hidden
                                >
                                  <Check className="h-3 w-3" />
                                </span>
                                <span
                                  className={cn(
                                    'min-w-0 flex-1 font-label-sm text-on-surface',
                                    done &&
                                      'text-secondary line-through decoration-outline-variant',
                                  )}
                                >
                                  {sub.title}
                                </span>
                                {subAssignee && (
                                  <span className="hidden font-label-sm text-secondary sm:inline">
                                    {subAssignee}
                                  </span>
                                )}
                                {sub.targetStartDate && (
                                  <span className="hidden font-label-sm text-secondary md:inline">
                                    {formatIdeaDate(sub.targetStartDate)}
                                  </span>
                                )}
                                <WorkflowStatusBadge status={sub.workflowStatus} compact />
                                {canEdit && (
                                  <select
                                    className="boutique-input max-w-36 py-1 text-xs"
                                    value={sub.workflowStatus}
                                    aria-label={`סטטוס ${sub.title}`}
                                    onChange={(e) =>
                                      void handleTaskPatch(
                                        sub.id,
                                        statusPatch(
                                          e.target.value as IdeaWorkflowStatus,
                                        ),
                                      )
                                    }
                                  >
                                    {STATUS_OPTIONS.map((s) => (
                                      <option key={s} value={s}>
                                        {WORKFLOW_LABELS[s]}
                                      </option>
                                    ))}
                                  </select>
                                )}
                              </li>
                            )
                          })}
                        </ul>
                      )}
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
