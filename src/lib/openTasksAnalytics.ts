import type { Idea } from '../types/idea'
import {
  getDaysUntilTarget,
  getIdeaAncestors,
  getIdeaBreadcrumb,
  getIdeaRoot,
  IDEA_SOURCE_LABELS,
  isActivelyOverdue,
  isClosedIdeaStatus,
  isContainerIdea,
  isProjectIdea,
  needsAttentionToday,
  type IdeasById,
} from './ideaUtils'
import { extractLabelIds } from './labelTags'

export const UNASSIGNED_KEY = '__unassigned__'
export const UNLABELED_KEY = '__none__'
export const OPEN_TASKS_PAGE_SIZE = 30

export type OpenTasksScope = 'visible' | 'mine' | 'team'
export type OpenTasksDimension = 'source' | 'owner' | 'label' | 'age'
export type OpenTasksAgeBucket = '0-7' | '8-30' | '31-60' | '61-90' | '90+'
export type OpenTasksAttentionFilter = 'attention' | 'overdue' | 'unassigned'

export interface OpenTasksFilterState {
  scope: OpenTasksScope
  dimension: OpenTasksDimension
  selectedKey: string | null
  ageBucket: OpenTasksAgeBucket | null
  attentionFilter: OpenTasksAttentionFilter | null
}

export const DEFAULT_OPEN_TASKS_FILTER: OpenTasksFilterState = {
  scope: 'visible',
  dimension: 'source',
  selectedKey: null,
  ageBucket: null,
  attentionFilter: null,
}

export interface BreakdownItem {
  key: string
  label: string
  count: number
}

export interface OpenTasksKpis {
  open: number
  attention: number
  overdue: number
  unassigned: number
}

export interface OpenTasksViewModel {
  operational: Idea[]
  scoped: Idea[]
  kpiBase: Idea[]
  kpis: OpenTasksKpis
  breakdown: BreakdownItem[]
  ageStrip: BreakdownItem[]
  list: Idea[]
}

export const AGE_BUCKETS: Array<{ key: OpenTasksAgeBucket; label: string }> = [
  { key: '0-7', label: '0–7' },
  { key: '8-30', label: '8–30' },
  { key: '31-60', label: '31–60' },
  { key: '61-90', label: '61–90' },
  { key: '90+', label: '90+' },
]

export const DIMENSION_LABELS: Record<OpenTasksDimension, string> = {
  source: 'מקור',
  owner: 'אחראי',
  label: 'לייבל',
  age: 'גיל',
}

export const SCOPE_LABELS: Record<OpenTasksScope, string> = {
  visible: 'כל המשימות',
  mine: 'שלי',
  team: 'הצוות שלי',
}

export const ATTENTION_LABELS: Record<OpenTasksAttentionFilter, string> = {
  attention: 'לטיפול עכשיו',
  overdue: 'באיחור',
  unassigned: 'ללא אחראי',
}

export function todayUtcDateKey(): string {
  return new Date().toISOString().slice(0, 10)
}

export function buildVisibleIdeasById(visibleIdeas: Idea[]): IdeasById {
  return new Map(visibleIdeas.map((idea) => [idea.id, idea]))
}

export function assigneeUserIdsOf(idea: Idea): string[] {
  const ids = [...(idea.assigneeUserIds ?? [])]
  if (idea.assigneeUserId && !ids.includes(idea.assigneeUserId)) {
    ids.push(idea.assigneeUserId)
  }
  return ids
}

/** אין משתמש מוקצה. הקצאת קבוצה לא נחשבת אחראי אישי. */
export function isUnassigned(idea: Idea): boolean {
  return assigneeUserIdsOf(idea).length === 0
}

function hasVisibleChildren(ideaId: string, visibleById: IdeasById): boolean {
  for (const idea of visibleById.values()) {
    if (idea.parentId === ideaId) return true
  }
  return false
}

export function isActionableOpenItem(idea: Idea, visibleById: IdeasById): boolean {
  if (isClosedIdeaStatus(idea.workflowStatus)) return false
  if (idea.sendToMaybeInbox) return false

  if (idea.parentId && !visibleById.has(idea.parentId)) return false

  const ancestors = getIdeaAncestors(idea, visibleById)
  if (ancestors === null) return false

  const kind = idea.ideaKind ?? 'standard'

  if (!idea.parentId) {
    return kind !== 'project' && kind !== 'container'
  }

  const root = getIdeaRoot(idea, visibleById)
  if (!root) return false
  const parent = visibleById.get(idea.parentId)
  if (!parent) return false

  if (isContainerIdea(root)) {
    return isContainerIdea(parent)
  }

  if (isProjectIdea(root)) {
    if (isProjectIdea(parent)) {
      return !hasVisibleChildren(idea.id, visibleById)
    }
    const grandparent = parent.parentId ? visibleById.get(parent.parentId) : undefined
    return !!grandparent && isProjectIdea(grandparent) && grandparent.id === root.id
  }

  return false
}

export function daysOpen(idea: Idea, today = todayUtcDateKey()): number {
  const start = idea.createdAt.slice(0, 10)
  const a = new Date(start)
  const b = new Date(today)
  return Math.max(0, Math.floor((b.getTime() - a.getTime()) / (1000 * 60 * 60 * 24)))
}

export function ageBucket(days: number): { key: OpenTasksAgeBucket; label: string } {
  if (days <= 7) return AGE_BUCKETS[0]
  if (days <= 30) return AGE_BUCKETS[1]
  if (days <= 60) return AGE_BUCKETS[2]
  if (days <= 90) return AGE_BUCKETS[3]
  return AGE_BUCKETS[4]
}

export function matchesScope(
  idea: Idea,
  scope: OpenTasksScope,
  userId: string,
  myGroupIds: string[],
): boolean {
  if (scope === 'visible') return true
  if (scope === 'mine') {
    const assignees = assigneeUserIdsOf(idea)
    if (assignees.includes(userId)) return true
    return assignees.length === 0 && idea.createdByUserId === userId
  }
  const assignedGroups = idea.assigneeGroupIds ?? []
  if (assignedGroups.length === 0 || myGroupIds.length === 0) return false
  return myGroupIds.some((id) => assignedGroups.includes(id))
}

export function matchesAttention(
  idea: Idea,
  attentionFilter: OpenTasksAttentionFilter | null,
): boolean {
  if (!attentionFilter) return true
  if (attentionFilter === 'attention') return needsAttentionToday(idea)
  if (attentionFilter === 'overdue') return isActivelyOverdue(idea)
  return isUnassigned(idea)
}

export function matchesDimension(
  idea: Idea,
  dimension: OpenTasksDimension,
  selectedKey: string | null,
): boolean {
  if (!selectedKey || dimension === 'age') return true
  if (dimension === 'source') return idea.ideaSource === selectedKey
  if (dimension === 'owner') {
    if (selectedKey === UNASSIGNED_KEY) return isUnassigned(idea)
    return assigneeUserIdsOf(idea).includes(selectedKey)
  }
  const labelIds = extractLabelIds(idea.tags)
  if (selectedKey === UNLABELED_KEY) return labelIds.length === 0
  return labelIds.includes(selectedKey)
}

export function matchesAgeBucket(
  idea: Idea,
  bucket: OpenTasksAgeBucket | null,
  today = todayUtcDateKey(),
): boolean {
  if (!bucket) return true
  return ageBucket(daysOpen(idea, today)).key === bucket
}

function sortBreakdown(items: BreakdownItem[]): BreakdownItem[] {
  return [...items].sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count
    return a.label.localeCompare(b.label, 'he')
  })
}

function countBy(
  ideas: Idea[],
  entriesFor: (idea: Idea) => Array<{ key: string; label: string }>,
): BreakdownItem[] {
  const counts = new Map<string, BreakdownItem>()
  for (const idea of ideas) {
    for (const entry of entriesFor(idea)) {
      const prev = counts.get(entry.key)
      counts.set(entry.key, {
        key: entry.key,
        label: entry.label,
        count: (prev?.count ?? 0) + 1,
      })
    }
  }
  return sortBreakdown([...counts.values()])
}

export function buildSourceBreakdown(ideas: Idea[]): BreakdownItem[] {
  return countBy(ideas, (idea) => [
    { key: idea.ideaSource, label: IDEA_SOURCE_LABELS[idea.ideaSource] },
  ])
}

export function buildOwnerBreakdown(
  ideas: Idea[],
  ownerNameById: Map<string, string>,
): BreakdownItem[] {
  return countBy(ideas, (idea) => {
    const ids = assigneeUserIdsOf(idea)
    if (ids.length === 0) return [{ key: UNASSIGNED_KEY, label: 'ללא אחראי' }]
    return ids.map((id) => ({ key: id, label: ownerNameById.get(id) ?? id }))
  })
}

export function buildLabelBreakdown(
  ideas: Idea[],
  labelNameById: Map<string, string>,
): BreakdownItem[] {
  return countBy(ideas, (idea) => {
    const ids = extractLabelIds(idea.tags)
    if (ids.length === 0) return [{ key: UNLABELED_KEY, label: 'ללא לייבל' }]
    return ids.map((id) => ({ key: id, label: labelNameById.get(id) ?? id }))
  })
}

export function buildAgeBreakdown(
  ideas: Idea[],
  today = todayUtcDateKey(),
): BreakdownItem[] {
  const counts = new Map<OpenTasksAgeBucket, number>(
    AGE_BUCKETS.map((bucket) => [bucket.key, 0]),
  )
  for (const idea of ideas) {
    const key = ageBucket(daysOpen(idea, today)).key
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return AGE_BUCKETS.map((bucket) => ({
    key: bucket.key,
    label: bucket.label,
    count: counts.get(bucket.key) ?? 0,
  }))
}

function sortRank(idea: Idea): number {
  if (isActivelyOverdue(idea)) return 0
  if (idea.targetStartDate && getDaysUntilTarget(idea.targetStartDate) === 0) return 1
  if (idea.workflowStatus === 'in_progress') return 2
  return 3
}

export function sortOperationalTasks(
  ideas: Idea[],
  today = todayUtcDateKey(),
): Idea[] {
  return [...ideas].sort((a, b) => {
    const rankDiff = sortRank(a) - sortRank(b)
    if (rankDiff !== 0) return rankDiff
    const ageDiff = daysOpen(b, today) - daysOpen(a, today)
    if (ageDiff !== 0) return ageDiff
    return a.title.localeCompare(b.title, 'he')
  })
}

export function operationalContextLabel(
  idea: Idea,
  visibleById: IdeasById,
): string | null {
  if (!idea.parentId) return null
  const crumbs = getIdeaBreadcrumb(idea, visibleById)
  if (!crumbs || crumbs.length < 2) return null
  return crumbs
    .slice(0, -1)
    .map((crumb) => crumb.label)
    .join(' › ')
}

export function collectActionableOpenItems(visibleIdeas: Idea[]): Idea[] {
  const visibleById = buildVisibleIdeasById(visibleIdeas)
  return visibleIdeas.filter((idea) => isActionableOpenItem(idea, visibleById))
}

export function computeOpenTasksKpis(ideas: Idea[]): OpenTasksKpis {
  return {
    open: ideas.length,
    attention: ideas.filter(needsAttentionToday).length,
    overdue: ideas.filter(isActivelyOverdue).length,
    unassigned: ideas.filter(isUnassigned).length,
  }
}

export function runOpenTasksPipeline(
  visibleIdeas: Idea[],
  state: OpenTasksFilterState,
  userId: string,
  myGroupIds: string[],
  labelNameById: Map<string, string>,
  ownerNameById: Map<string, string>,
  today = todayUtcDateKey(),
): OpenTasksViewModel {
  const operational = collectActionableOpenItems(visibleIdeas)
  const scoped = operational.filter((idea) =>
    matchesScope(idea, state.scope, userId, myGroupIds),
  )
  const dimensionFiltered = scoped.filter((idea) =>
    matchesDimension(idea, state.dimension, state.selectedKey),
  )
  const kpiBase = dimensionFiltered.filter(
    (idea) =>
      matchesAgeBucket(idea, state.ageBucket, today),
  )
  const list = sortOperationalTasks(
    kpiBase.filter((idea) => matchesAttention(idea, state.attentionFilter)),
    today,
  )

  const breakdownBase = scoped.filter(
    (idea) =>
      matchesAgeBucket(idea, state.ageBucket, today) &&
      matchesAttention(idea, state.attentionFilter),
  )
  const ageStripBase = scoped.filter(
    (idea) =>
      matchesDimension(idea, state.dimension, state.selectedKey) &&
      matchesAttention(idea, state.attentionFilter),
  )

  let breakdown: BreakdownItem[] = []
  if (state.dimension === 'source') breakdown = buildSourceBreakdown(breakdownBase)
  else if (state.dimension === 'owner') {
    breakdown = buildOwnerBreakdown(breakdownBase, ownerNameById)
  } else if (state.dimension === 'label') {
    breakdown = buildLabelBreakdown(breakdownBase, labelNameById)
  }

  return {
    operational,
    scoped,
    kpiBase,
    kpis: computeOpenTasksKpis(kpiBase),
    breakdown,
    ageStrip: buildAgeBreakdown(ageStripBase, today),
    list,
  }
}

export function clearOpenTasksFilters(
  state: OpenTasksFilterState,
): OpenTasksFilterState {
  return {
    ...state,
    scope: 'visible',
    selectedKey: null,
    ageBucket: null,
    attentionFilter: null,
  }
}

export function hasActiveOpenTasksFilters(state: OpenTasksFilterState): boolean {
  return (
    state.scope !== 'visible' ||
    state.selectedKey != null ||
    state.ageBucket != null ||
    state.attentionFilter != null
  )
}
