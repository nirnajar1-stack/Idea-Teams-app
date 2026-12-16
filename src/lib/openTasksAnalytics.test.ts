import { describe, expect, it } from 'vitest'
import {
  ageBucket,
  buildLabelBreakdown,
  buildOwnerBreakdown,
  buildVisibleIdeasById,
  collectActionableOpenItems,
  daysOpen,
  DEFAULT_OPEN_TASKS_FILTER,
  isActionableOpenItem,
  isUnassigned,
  matchesScope,
  runOpenTasksPipeline,
  sortOperationalTasks,
  UNASSIGNED_KEY,
  UNLABELED_KEY,
} from './openTasksAnalytics'
import { todayDateKey } from './ideaUtils'
import type { Idea } from '../types/idea'

function mockIdea(overrides: Partial<Idea>): Idea {
  return {
    id: 'if-x',
    externalId: 'IF-1',
    title: 'T',
    description: '',
    category: 'development',
    department: 'פיתוח',
    ideaSource: 'mitamim',
    priority: 'medium',
    workflowStatus: 'pending',
    createdAt: '2026-01-01',
    targetStartDate: '2026-12-31',
    sendToMaybeInbox: false,
    createdByUserId: 'nir',
    authorName: 'ניר',
    authorRole: 'מנהל',
    authorInitials: 'ניר',
    tags: [],
    goals: [],
    attachments: [],
    progress: 0,
    progressStep: '',
    ...overrides,
  }
}

function addDays(iso: string, days: number): string {
  const date = new Date(iso)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

describe('isActionableOpenItem', () => {
  const project = mockIdea({ id: 'p1', title: 'פורטל', ideaKind: 'project' })
  const taskWithSubs = mockIdea({ id: 't1', title: 'אפיון', parentId: 'p1' })
  const subOpen = mockIdea({ id: 's1', title: 'מיפוי', parentId: 't1' })
  const taskBare = mockIdea({ id: 't2', title: 'פיתוח', parentId: 'p1' })
  const container = mockIdea({ id: 'c1', title: 'מארז', ideaKind: 'container' })
  const containerChild = mockIdea({ id: 'cc1', title: 'תת', parentId: 'c1' })
  const standard = mockIdea({ id: 'r1', title: 'רגיל' })
  const inbox = mockIdea({ id: 'in1', sendToMaybeInbox: true })
  const done = mockIdea({ id: 'd1', workflowStatus: 'completed' })
  const cancelled = mockIdea({ id: 'x1', workflowStatus: 'cancelled' })

  const all = [
    project,
    taskWithSubs,
    subOpen,
    taskBare,
    container,
    containerChild,
    standard,
    inbox,
    done,
    cancelled,
  ]
  const byId = buildVisibleIdeasById(all)

  it('counts standard roots and excludes inbox/closed/parents', () => {
    expect(isActionableOpenItem(standard, byId)).toBe(true)
    expect(isActionableOpenItem(inbox, byId)).toBe(false)
    expect(isActionableOpenItem(done, byId)).toBe(false)
    expect(isActionableOpenItem(cancelled, byId)).toBe(false)
    expect(isActionableOpenItem(project, byId)).toBe(false)
    expect(isActionableOpenItem(container, byId)).toBe(false)
  })

  it('counts container children and project leaves without double count', () => {
    expect(isActionableOpenItem(containerChild, byId)).toBe(true)
    expect(isActionableOpenItem(taskWithSubs, byId)).toBe(false)
    expect(isActionableOpenItem(subOpen, byId)).toBe(true)
    expect(isActionableOpenItem(taskBare, byId)).toBe(true)
    expect(collectActionableOpenItems(all).map((idea) => idea.id).sort()).toEqual(
      ['cc1', 'r1', 's1', 't2'].sort(),
    )
  })

  it('fails closed when parent is missing, and treats a task as leaf if children are hidden', () => {
    const orphan = mockIdea({ id: 'o1', parentId: 'missing' })
    expect(isActionableOpenItem(orphan, buildVisibleIdeasById([orphan]))).toBe(false)

    const hiddenChildVisible = buildVisibleIdeasById([project, taskWithSubs])
    expect(isActionableOpenItem(taskWithSubs, hiddenChildVisible)).toBe(true)
  })
})

describe('scope and unassigned', () => {
  const mineAssigned = mockIdea({
    id: 'a1',
    createdByUserId: 'other',
    assigneeUserIds: ['nir'],
  })
  const legacyAssigned = mockIdea({
    id: 'a2',
    createdByUserId: 'other',
    assigneeUserId: 'nir',
  })
  const createdUnassigned = mockIdea({ id: 'a3', createdByUserId: 'nir' })
  const others = mockIdea({
    id: 'a4',
    createdByUserId: 'nir',
    assigneeUserIds: ['golan'],
  })
  const groupOnly = mockIdea({
    id: 'a5',
    createdByUserId: 'nir',
    assigneeGroupIds: ['g1'],
  })

  it('mine is direct assignee, or creator only when nobody is assigned', () => {
    expect(matchesScope(mineAssigned, 'mine', 'nir', [])).toBe(true)
    expect(matchesScope(legacyAssigned, 'mine', 'nir', [])).toBe(true)
    expect(matchesScope(createdUnassigned, 'mine', 'nir', [])).toBe(true)
    expect(matchesScope(others, 'mine', 'nir', [])).toBe(false)
    expect(matchesScope(groupOnly, 'mine', 'nir', ['g1'])).toBe(true)
    expect(
      matchesScope(
        mockIdea({ id: 'a6', createdByUserId: 'other', assigneeGroupIds: ['g1'] }),
        'mine',
        'nir',
        ['g1'],
      ),
    ).toBe(false)
  })

  it('team is group intersection, and group-only stays unassigned', () => {
    expect(matchesScope(groupOnly, 'team', 'nir', ['g1'])).toBe(true)
    expect(matchesScope(groupOnly, 'team', 'nir', ['g2'])).toBe(false)
    expect(matchesScope(groupOnly, 'team', 'nir', [])).toBe(false)
    expect(isUnassigned(groupOnly)).toBe(true)
    expect(isUnassigned(mineAssigned)).toBe(false)
  })
})

describe('age buckets', () => {
  it('uses createdAt day boundaries', () => {
    expect(ageBucket(0).key).toBe('0-7')
    expect(ageBucket(7).key).toBe('0-7')
    expect(ageBucket(8).key).toBe('8-30')
    expect(ageBucket(30).key).toBe('8-30')
    expect(ageBucket(31).key).toBe('31-60')
    expect(ageBucket(60).key).toBe('31-60')
    expect(ageBucket(61).key).toBe('61-90')
    expect(ageBucket(90).key).toBe('61-90')
    expect(ageBucket(91).key).toBe('90+')
    expect(daysOpen(mockIdea({ createdAt: '2026-01-01' }), '2026-01-08')).toBe(7)
  })
})

describe('breakdowns', () => {
  it('counts multi owner and multi label without collapsing the task', () => {
    const multi = mockIdea({
      id: 'm1',
      assigneeUserIds: ['nir', 'golan'],
      tags: ['lbl-a', 'lbl-b', 'free'],
    })
    const owners = buildOwnerBreakdown([multi], new Map([['nir', 'ניר'], ['golan', 'גולן']]))
    expect(owners).toEqual(
      expect.arrayContaining([
        { key: 'nir', label: 'ניר', count: 1 },
        { key: 'golan', label: 'גולן', count: 1 },
      ]),
    )
    const labels = buildLabelBreakdown(
      [multi, mockIdea({ id: 'm2' })],
      new Map([
        ['lbl-a', 'בריאות'],
        ['lbl-b', 'דיגיטל'],
      ]),
    )
    expect(labels.find((item) => item.key === 'lbl-a')?.count).toBe(1)
    expect(labels.find((item) => item.key === 'lbl-b')?.count).toBe(1)
    expect(labels.find((item) => item.key === UNLABELED_KEY)?.count).toBe(1)
    expect(buildOwnerBreakdown([mockIdea({ id: 'u1' })], new Map())[0].key).toBe(
      UNASSIGNED_KEY,
    )
  })
})

describe('pipeline and sorting', () => {
  const today = todayDateKey()
  const overdue = mockIdea({
    id: 's-over',
    title: 'באיחור',
    ideaSource: 'families_division',
    createdAt: '2025-01-01',
    targetStartDate: addDays(today, -2),
    assigneeUserIds: ['nir'],
  })
  const dueToday = mockIdea({
    id: 's-today',
    title: 'היום',
    ideaSource: 'families_division',
    createdAt: '2026-06-01',
    targetStartDate: today,
    workflowStatus: 'pending',
    assigneeUserIds: ['nir'],
  })
  const inProgress = mockIdea({
    id: 's-prog',
    title: 'בביצוע',
    ideaSource: 'services',
    createdAt: '2026-02-01',
    targetStartDate: addDays(today, 10),
    workflowStatus: 'in_progress',
  })
  const pending = mockIdea({
    id: 's-pend',
    title: 'ממתין',
    ideaSource: 'services',
    createdAt: '2026-03-01',
    targetStartDate: addDays(today, 10),
  })

  it('applies AND filters and operational sort', () => {
    const visible = [overdue, dueToday, inProgress, pending]
    const view = runOpenTasksPipeline(
      visible,
      {
        ...DEFAULT_OPEN_TASKS_FILTER,
        scope: 'mine',
        dimension: 'source',
        selectedKey: 'families_division',
        attentionFilter: 'overdue',
      },
      'nir',
      [],
      new Map(),
      new Map(),
      today,
    )
    expect(view.list.map((idea) => idea.id)).toEqual(['s-over'])
    expect(view.kpis.open).toBe(2)
    expect(view.kpis.overdue).toBe(1)

    expect(sortOperationalTasks(visible, today).map((idea) => idea.id)).toEqual([
      's-over',
      's-today',
      's-prog',
      's-pend',
    ])
  })
})
