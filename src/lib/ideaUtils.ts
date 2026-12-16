import type {
  Idea,
  IdeaCategory,
  IdeaCheckCadence,
  IdeaFilters,
  IdeaKind,
  IdeasStats,
  IdeaSortOption,
  IdeaSource,
} from '../types/idea'
import { DEFAULT_IDEA_SOURCE, IDEA_SOURCES } from '../types/idea'

function addDays(isoDate: string, days: number): string {
  const d = new Date(isoDate)
  d.setDate(d.getDate() + days)
  return d.toISOString().slice(0, 10)
}

export function normalizeIdea(idea: Idea): Idea {
  const legacyNir = ['ניר', 'רותם', 'אלון']
  const isNir = legacyNir.some((n) => idea.authorName?.includes(n))
  const userId = idea.createdByUserId ?? (isNir ? 'nir' : 'golan')

  return {
    ...idea,
    createdByUserId: userId,
    guestSessionId: idea.guestSessionId,
    authorName: idea.authorName || (userId === 'nir' ? 'ניר' : 'גולן'),
    authorInitials: idea.authorInitials || (userId === 'nir' ? 'ניר' : 'גול'),
    targetStartDate: idea.targetStartDate ?? addDays(idea.createdAt, 14),
    sendToMaybeInbox: idea.sendToMaybeInbox ?? false,
    sentToExecution: idea.sentToExecution ?? false,
    checkCadence: idea.checkCadence ?? undefined,
    ideaKind: idea.ideaKind ?? (idea.parentId ? 'standard' : 'standard'),
    parentId: idea.parentId,
    visibility: idea.visibility ?? 'team',
    assigneeUserIds:
      idea.assigneeUserIds && idea.assigneeUserIds.length > 0
        ? idea.assigneeUserIds
        : idea.assigneeUserId
          ? [idea.assigneeUserId]
          : [],
    assigneeGroupIds: idea.assigneeGroupIds ?? [],
    assigneeUserId:
      idea.assigneeUserId ??
      (idea.assigneeUserIds && idea.assigneeUserIds.length > 0
        ? idea.assigneeUserIds[0]
        : undefined),
    ideaSource:
      idea.ideaSource && IDEA_SOURCES.includes(idea.ideaSource)
        ? idea.ideaSource
        : DEFAULT_IDEA_SOURCE,
  }
}

export function isContainerIdea(idea: Idea): boolean {
  return idea.ideaKind === 'container'
}

export function isProjectIdea(idea: Idea): boolean {
  return idea.ideaKind === 'project'
}

/** מארז או פרויקט — הורה למשימות/תת-בקשות (לא כולל Task עם Sub Tasks) */
export function isTaskParentIdea(idea: Idea): boolean {
  return isContainerIdea(idea) || isProjectIdea(idea)
}

export function isSubIdea(idea: Idea): boolean {
  return !!idea.parentId
}

export function isRootIdea(idea: Idea): boolean {
  return !idea.parentId
}

export type IdeasById = Map<string, Idea>

/** Walk toward root. Returns [] on missing parent or cycle (fail closed). */
export function getIdeaAncestors(
  idea: Idea,
  ideasById: IdeasById,
): Idea[] | null {
  const chain: Idea[] = []
  const seen = new Set<string>([idea.id])
  let current: Idea | undefined = idea
  while (current?.parentId) {
    const parent = ideasById.get(current.parentId)
    if (!parent) return null
    if (seen.has(parent.id)) return null
    seen.add(parent.id)
    chain.push(parent)
    current = parent
  }
  return chain
}

export function getIdeaRoot(idea: Idea, ideasById: IdeasById): Idea | null {
  const ancestors = getIdeaAncestors(idea, ideasById)
  if (ancestors === null) return null
  return ancestors.length === 0 ? idea : ancestors[ancestors.length - 1]
}

/**
 * Project = 0, Task under project = 1, Sub Task = 2.
 * Root standard / container = 0. Child under container = 1.
 * Malformed hierarchy → null.
 */
export function getIdeaDepth(idea: Idea, ideasById: IdeasById): number | null {
  const ancestors = getIdeaAncestors(idea, ideasById)
  if (ancestors === null) return null
  return ancestors.length
}

export function wouldCreateParentCycle(
  ideaId: string,
  newParentId: string | null | undefined,
  ideasById: IdeasById,
): boolean {
  if (!newParentId) return false
  if (newParentId === ideaId) return true
  let currentId: string | undefined = newParentId
  const seen = new Set<string>()
  while (currentId) {
    if (currentId === ideaId) return true
    if (seen.has(currentId)) return true
    seen.add(currentId)
    currentId = ideasById.get(currentId)?.parentId
  }
  return false
}

/** Project, container, or Task (depth 1 under project) may have children. */
export function canHaveChildren(idea: Idea, ideasById: IdeasById): boolean {
  if (isProjectIdea(idea) || isContainerIdea(idea)) return true
  if (idea.ideaKind !== 'standard' && idea.ideaKind !== undefined) return false
  const depth = getIdeaDepth(idea, ideasById)
  if (depth !== 1) return false
  const root = getIdeaRoot(idea, ideasById)
  return !!root && isProjectIdea(root)
}

/**
 * Mirrors DB validate_idea_parent + validate_idea_subtree for a proposed
 * parent_id / idea_kind change (no mutation). Used by unit tests.
 */
export function isValidIdeaHierarchyChange(
  ideaId: string,
  newParentId: string | null | undefined,
  newKind: Idea['ideaKind'] | undefined,
  ideasById: IdeasById,
): boolean {
  const kind = newKind || 'standard'
  if ((kind === 'project' || kind === 'container') && newParentId) return false
  if (newParentId && kind !== 'standard') return false
  if (wouldCreateParentCycle(ideaId, newParentId, ideasById)) return false

  let newDepth = 0
  let rootKind: NonNullable<Idea['ideaKind']> | 'standard' = kind

  if (newParentId) {
    const parent = ideasById.get(newParentId)
    if (!parent) return false
    const parentDepth = getIdeaDepth(parent, ideasById)
    if (parentDepth === null) return false
    newDepth = parentDepth + 1
    const root = getIdeaRoot(parent, ideasById)
    if (!root) return false
    rootKind = root.ideaKind || 'standard'

    if (rootKind === 'project') {
      if (newDepth > 2) return false
    } else if (rootKind === 'container') {
      if (newDepth > 1) return false
      if ((parent.ideaKind || 'standard') !== 'container') return false
    } else {
      return false
    }
  }

  const descendants: { id: string; relDepth: number }[] = []
  const queue: { id: string; relDepth: number }[] = [{ id: ideaId, relDepth: 0 }]
  const seen = new Set<string>([ideaId])
  while (queue.length > 0) {
    const node = queue.pop()!
    for (const child of ideasById.values()) {
      if (child.parentId !== node.id || seen.has(child.id)) continue
      seen.add(child.id)
      const relDepth = node.relDepth + 1
      descendants.push({ id: child.id, relDepth })
      queue.push({ id: child.id, relDepth })
    }
  }

  if (descendants.length === 0) return true

  if (!newParentId && rootKind === 'standard') return false

  for (const d of descendants) {
    const abs = newDepth + d.relDepth
    if (rootKind === 'project' && abs > 2) return false
    if (rootKind === 'container' && abs > 1) return false
    if (rootKind === 'standard') return false
  }
  return true
}

export interface BreadcrumbCrumb {
  id: string
  title: string
  label: string
}

/** Clickable crumbs from root → current (inclusive). null if hierarchy broken. */
export function getIdeaBreadcrumb(
  idea: Idea,
  ideasById: IdeasById,
): BreadcrumbCrumb[] | null {
  const ancestors = getIdeaAncestors(idea, ideasById)
  if (ancestors === null) return null
  const ordered = [...ancestors].reverse()
  const nodes = [...ordered, idea]
  const root = nodes[0]
  return nodes.map((node, index) => {
    let labelPrefix = 'בקשה'
    if (isProjectIdea(node)) labelPrefix = 'פרויקט'
    else if (isContainerIdea(node)) labelPrefix = 'מארז'
    else if (root && isProjectIdea(root)) {
      labelPrefix = index === 1 ? 'משימה' : index >= 2 ? 'תת משימה' : 'בקשה'
    } else if (root && isContainerIdea(root) && index > 0) {
      labelPrefix = 'תת-בקשה'
    }
    return {
      id: node.id,
      title: node.title,
      label: `${labelPrefix} ${node.title}`,
    }
  })
}

export function getIdeaBreadcrumbLabel(
  idea: Idea,
  ideasById: IdeasById,
): string | null {
  const crumbs = getIdeaBreadcrumb(idea, ideasById)
  if (!crumbs) return null
  return crumbs.map((c) => c.label).join(' > ')
}

export function countIdeaDescendants(
  ideaId: string,
  ideasById: IdeasById,
): number {
  let count = 0
  const queue = [ideaId]
  const seen = new Set<string>([ideaId])
  while (queue.length > 0) {
    const id = queue.pop()!
    for (const child of ideasById.values()) {
      if (child.parentId === id && !seen.has(child.id)) {
        seen.add(child.id)
        count += 1
        queue.push(child.id)
      }
    }
  }
  return count
}

export function collectIdeaDescendantIds(
  ideaId: string,
  ideas: Idea[],
): Set<string> {
  const byParent = new Map<string, string[]>()
  for (const i of ideas) {
    if (!i.parentId) continue
    const list = byParent.get(i.parentId)
    if (list) list.push(i.id)
    else byParent.set(i.parentId, [i.id])
  }
  const out = new Set<string>()
  const queue = [ideaId]
  while (queue.length > 0) {
    const id = queue.pop()!
    for (const childId of byParent.get(id) ?? []) {
      if (out.has(childId)) continue
      out.add(childId)
      queue.push(childId)
    }
  }
  return out
}

function isClosedWorkflow(
  status: Idea['workflowStatus'] | undefined,
): boolean {
  return status === 'completed' || status === 'cancelled'
}

/** האם הסטטוס סוגר את המשימה (הושלם / בוטל) */
export function isClosedIdeaStatus(
  status: Idea['workflowStatus'] | undefined,
): boolean {
  return isClosedWorkflow(status)
}

export function isActiveIdea(idea: Idea): boolean {
  return !idea.sendToMaybeInbox
}

export function isRoutineCheckIdea(idea: Idea): boolean {
  return !!idea.checkCadence
}

export const CHECK_CADENCE_LABELS: Record<IdeaCheckCadence, string> = {
  daily: 'יומי',
  every_3_days: 'כל 3 ימים',
  weekly: 'שבועי',
}

const CHECK_CADENCE_DAYS: Record<IdeaCheckCadence, number> = {
  daily: 1,
  every_3_days: 3,
  weekly: 7,
}

function daysBetweenIso(startIso: string, endIso: string): number {
  const start = new Date(startIso.slice(0, 10))
  const end = new Date(endIso.slice(0, 10))
  return Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24))
}

export function todayDateKey(): string {
  return new Date().toISOString().slice(0, 10)
}

/** האם הגיע זמן לבדיקה שוטפת חוזרת */
export function isRoutineCheckDue(idea: Idea, today = todayDateKey()): boolean {
  if (!idea.checkCadence || isClosedWorkflow(idea.workflowStatus)) return false
  const anchor = idea.lastCheckedAt ?? idea.createdAt
  return daysBetweenIso(anchor, today) >= CHECK_CADENCE_DAYS[idea.checkCadence]
}

export function computeStats(ideas: Idea[]): IdeasStats {
  const active = ideas.filter(isActiveIdea)
  const inbox = ideas.filter((i) => i.sendToMaybeInbox)
  const developmentCount = active.filter((i) => i.category === 'development').length
  const monitoringCount = active.filter((i) => i.category === 'monitoring').length
  const technicalCount = active.filter((i) => i.category === 'technical').length
  const activeTotal = active.length

  return {
    total: ideas.length,
    activeCount: activeTotal,
    inboxCount: inbox.length,
    developmentCount,
    monitoringCount,
    technicalCount,
    developmentPercent: activeTotal
      ? Math.round((developmentCount / activeTotal) * 100)
      : 0,
    monitoringPercent: activeTotal
      ? Math.round((monitoringCount / activeTotal) * 100)
      : 0,
    technicalPercent: activeTotal
      ? Math.round((technicalCount / activeTotal) * 100)
      : 0,
    monthGrowthPercent: 12,
  }
}

const PRIORITY_RANK = { high: 3, medium: 2, low: 1 } as const

/** זמן פתיחה משוער — מזהה if-* או תאריך createdAt */
export function getIdeaOpenedAt(idea: Idea): number {
  const match = /^if-([a-z0-9]+)$/i.exec(idea.id)
  if (match) {
    const parsed = parseInt(match[1], 36)
    if (!Number.isNaN(parsed)) return parsed
  }
  const d = new Date(idea.createdAt)
  if (!Number.isNaN(d.getTime())) return d.getTime()
  return 0
}

export function sortIdeas(ideas: Idea[], sort: IdeaSortOption): Idea[] {
  const list = [...ideas]
  switch (sort) {
    case 'priority_desc':
      return list.sort((a, b) => {
        const diff = PRIORITY_RANK[b.priority] - PRIORITY_RANK[a.priority]
        if (diff !== 0) return diff
        return getIdeaOpenedAt(b) - getIdeaOpenedAt(a)
      })
    case 'author_asc':
      return list.sort((a, b) => {
        const byName = a.authorName.localeCompare(b.authorName, 'he')
        if (byName !== 0) return byName
        return getIdeaOpenedAt(b) - getIdeaOpenedAt(a)
      })
    case 'date_desc':
    default:
      return list.sort((a, b) => getIdeaOpenedAt(b) - getIdeaOpenedAt(a))
  }
}

export const IDEA_SORT_LABELS: Record<IdeaSortOption, string> = {
  date_desc: 'תאריך פתיחה (חדש למעלה)',
  priority_desc: 'חשיבות (גבוהה למעלה)',
  author_asc: 'פותח הבקשה/רעיון (א–ת)',
}

export function filterIdeas(ideas: Idea[], filters: IdeaFilters): Idea[] {
  const query = filters.search.trim().toLowerCase()
  const pipeline = filters.pipeline ?? 'active'
  const workflow = filters.workflow ?? 'active'
  const sources = filters.sources ?? IDEA_SOURCES

  return ideas.filter((idea) => {
    if (idea.parentId) return false

    if (pipeline === 'active' && idea.sendToMaybeInbox) return false
    if (pipeline === 'inbox' && !idea.sendToMaybeInbox) return false
    if (filters.onlySentToExecution && !idea.sentToExecution) return false

    if (
      workflow === 'active' &&
      (idea.workflowStatus === 'completed' || idea.workflowStatus === 'cancelled')
    ) {
      return false
    }
    if (workflow === 'completed' && idea.workflowStatus !== 'completed') return false
    if (workflow === 'cancelled' && idea.workflowStatus !== 'cancelled') return false

    if (
      filters.categories.length > 0 &&
      filters.categories.length < 2 &&
      !filters.categories.includes(idea.category)
    ) {
      return false
    }
    if (
      sources.length > 0 &&
      sources.length < IDEA_SOURCES.length &&
      !sources.includes(idea.ideaSource)
    ) {
      return false
    }
    if (filters.priority && idea.priority !== filters.priority) {
      return false
    }
    if (
      filters.onlyMine &&
      filters.currentUserId &&
      idea.createdByUserId !== filters.currentUserId
    ) {
      return false
    }
    if (!query) return true

    return (
      idea.title.toLowerCase().includes(query) ||
      idea.description.toLowerCase().includes(query) ||
      idea.department.toLowerCase().includes(query) ||
      idea.authorName.toLowerCase().includes(query) ||
      IDEA_SOURCE_LABELS[idea.ideaSource].toLowerCase().includes(query) ||
      idea.externalId.toLowerCase().includes(query)
    )
  })
}

export function formatIdeaDate(isoDate: string): string {
  const date = new Date(isoDate)
  return date.toLocaleDateString('he-IL', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

export function formatIdeaDateLong(isoDate: string): string {
  const date = new Date(isoDate)
  return date.toLocaleDateString('he-IL', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export type TargetDateStatus = 'overdue' | 'soon' | 'scheduled' | 'done'

export function getTargetDateStatus(
  targetStartDate: string,
  options?: { workflowStatus?: Idea['workflowStatus'] },
): TargetDateStatus {
  if (
    options?.workflowStatus === 'completed' ||
    options?.workflowStatus === 'cancelled'
  ) {
    return 'done'
  }

  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const target = new Date(targetStartDate)
  target.setHours(0, 0, 0, 0)
  const diffDays = Math.ceil(
    (target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24),
  )
  if (diffDays < 0) return 'overdue'
  if (diffDays <= 7) return 'soon'
  return 'scheduled'
}

export function getDaysUntilTarget(targetStartDate: string): number {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const target = new Date(targetStartDate)
  target.setHours(0, 0, 0, 0)
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
}

/** איחור פעיל — רק משימות שלא הושלמו/בוטלו עם יעד שעבר */
export function isActivelyOverdue(idea: Pick<Idea, 'targetStartDate' | 'workflowStatus'>): boolean {
  if (isClosedWorkflow(idea.workflowStatus) || !idea.targetStartDate) return false
  return getTargetDateStatus(idea.targetStartDate) === 'overdue'
}

/** דורש תשומת לב היום: באיחור או יעד היום */
export function needsAttentionToday(
  idea: Pick<Idea, 'targetStartDate' | 'workflowStatus'>,
): boolean {
  if (isClosedWorkflow(idea.workflowStatus) || !idea.targetStartDate) return false
  const days = getDaysUntilTarget(idea.targetStartDate)
  return days <= 0
}

export function generateIdeaId(): string {
  return `if-${Date.now().toString(36)}`
}

export function generateExternalId(): string {
  return `IF-${Date.now().toString(36).toUpperCase()}`
}

export const PRIORITY_LABELS = {
  low: 'נמוכה',
  medium: 'בינונית',
  high: 'גבוהה',
} as const

export const CATEGORY_LABELS = {
  development: 'פיתוח',
  monitoring: 'בקרה',
  technical: 'טכני',
} as const satisfies Record<IdeaCategory, string>

export function categoryDepartment(category: IdeaCategory): string {
  return CATEGORY_LABELS[category]
}

export const IDEA_SOURCE_LABELS: Record<IdeaSource, string> = {
  mitamim: 'מתמים',
  families_division: 'אגף משפחות',
  headquarters: 'מטה',
  services: 'מענים',
  government_offices: 'משרדי ממשלה',
}

export const IDEA_KIND_LABELS: Record<IdeaKind, string> = {
  standard: 'בקשה/רעיון',
  container: 'בקשה/רעיון עם תת-בקשות/רעיונות',
  project: 'פרויקט',
}

export function containerProgress(subIdeas: Idea[]): {
  percent: number
  stepLabel: string
} {
  if (subIdeas.length === 0) {
    return { percent: 0, stepLabel: 'אין תת-בקשות/רעיונות עדיין' }
  }
  const avg = Math.round(
    subIdeas.reduce((s, i) => s + i.progress, 0) / subIdeas.length,
  )
  const done = subIdeas.filter((i) => i.workflowStatus === 'completed').length
  return {
    percent: avg,
    stepLabel: `${done} מתוך ${subIdeas.length} תת-בקשות/רעיונות הושלמו`,
  }
}

function workflowStats(items: Idea[]): {
  total: number
  completed: number
  inProgress: number
  pending: number
  percent: number
  allCompleted: boolean
} {
  const total = items.length
  const completed = items.filter((t) => t.workflowStatus === 'completed').length
  const inProgress = items.filter((t) => t.workflowStatus === 'in_progress').length
  const pending = items.filter((t) => t.workflowStatus === 'pending').length
  const percent = total === 0 ? 0 : Math.round((completed / total) * 100)
  return {
    total,
    completed,
    inProgress,
    pending,
    percent,
    allCompleted: total > 0 && completed === total,
  }
}

/** Direct-child stats (container / legacy). Prefer getProjectProgressUnits for projects. */
export function projectTaskStats(tasks: Idea[]) {
  return workflowStats(tasks)
}

/**
 * Leaf-based project progress:
 * Task without Sub Tasks = 1 leaf; Task with Sub Tasks = only the Sub Tasks count.
 */
export function getProjectProgressUnits(
  projectId: string,
  ideasById: IdeasById,
): ReturnType<typeof workflowStats> & { leaves: Idea[] } {
  const tasks = [...ideasById.values()].filter((i) => i.parentId === projectId)
  const leaves: Idea[] = []
  for (const task of tasks) {
    const subs = [...ideasById.values()].filter((i) => i.parentId === task.id)
    if (subs.length > 0) leaves.push(...subs)
    else leaves.push(task)
  }
  return { ...workflowStats(leaves), leaves }
}

export function getTaskSubProgressUnits(
  taskId: string,
  ideasById: IdeasById,
): ReturnType<typeof workflowStats> {
  const subs = [...ideasById.values()].filter((i) => i.parentId === taskId)
  return workflowStats(subs)
}

export const WORKFLOW_LABELS = {
  in_progress: 'בביצוע',
  completed: 'הושלם',
  pending: 'ממתין',
  cancelled: 'בוטל',
} as const

export const TARGET_STATUS_LABELS: Record<TargetDateStatus, string> = {
  overdue: 'עבר מועד',
  soon: 'מתקרב',
  scheduled: 'מתוכנן',
  done: 'הושלם',
}
