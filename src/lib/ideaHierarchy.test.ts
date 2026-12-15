import { describe, expect, it } from 'vitest'
import {
  canHaveChildren,
  getIdeaAncestors,
  getIdeaBreadcrumbLabel,
  getIdeaDepth,
  getIdeaRoot,
  getProjectProgressUnits,
  getTaskSubProgressUnits,
  wouldCreateParentCycle,
} from './ideaUtils'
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
    targetStartDate: '2026-01-15',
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

describe('project hierarchy helpers', () => {
  const project = mockIdea({ id: 'p1', title: 'פורטל', ideaKind: 'project' })
  const task = mockIdea({ id: 't1', title: 'אפיון', parentId: 'p1' })
  const sub1 = mockIdea({
    id: 's1',
    title: 'מיפוי',
    parentId: 't1',
    workflowStatus: 'completed',
  })
  const sub2 = mockIdea({
    id: 's2',
    title: 'אישור',
    parentId: 't1',
    workflowStatus: 'pending',
  })
  const taskB = mockIdea({
    id: 't2',
    title: 'פיתוח',
    parentId: 'p1',
    workflowStatus: 'completed',
  })
  const byId = new Map(
    [project, task, sub1, sub2, taskB].map((i) => [i.id, i]),
  )

  it('depths: project 0, task 1, sub 2', () => {
    expect(getIdeaDepth(project, byId)).toBe(0)
    expect(getIdeaDepth(task, byId)).toBe(1)
    expect(getIdeaDepth(sub1, byId)).toBe(2)
  })

  it('ancestors and root', () => {
    expect(getIdeaRoot(sub1, byId)?.id).toBe('p1')
    expect(getIdeaAncestors(sub1, byId)?.map((a) => a.id)).toEqual(['t1', 'p1'])
  })

  it('blocks self-parent and cycles', () => {
    expect(wouldCreateParentCycle('t1', 't1', byId)).toBe(true)
    expect(wouldCreateParentCycle('p1', 's1', byId)).toBe(true)
    expect(wouldCreateParentCycle('s1', 't2', byId)).toBe(false)
  })

  it('canHaveChildren only for project/container/task under project', () => {
    expect(canHaveChildren(project, byId)).toBe(true)
    expect(canHaveChildren(task, byId)).toBe(true)
    expect(canHaveChildren(sub1, byId)).toBe(false)
    expect(canHaveChildren(mockIdea({ id: 'root' }), byId)).toBe(false)
  })

  it('leaf progress: task with subs counts only subs; bare task counts itself', () => {
    const stats = getProjectProgressUnits('p1', byId)
    expect(stats.total).toBe(3)
    expect(stats.completed).toBe(2)
    expect(stats.percent).toBe(67)
    expect(stats.allCompleted).toBe(false)
  })

  it('task sub progress does not auto-complete', () => {
    const stats = getTaskSubProgressUnits('t1', byId)
    expect(stats).toMatchObject({ total: 2, completed: 1, allCompleted: false })
  })

  it('breadcrumb context labels', () => {
    expect(getIdeaBreadcrumbLabel(project, byId)).toBe('פרויקט פורטל')
    expect(getIdeaBreadcrumbLabel(task, byId)).toBe('פרויקט פורטל > משימה אפיון')
    expect(getIdeaBreadcrumbLabel(sub1, byId)).toBe(
      'פרויקט פורטל > משימה אפיון > תת משימה מיפוי',
    )
  })

  it('missing parent fails closed', () => {
    const orphan = mockIdea({ id: 'o1', parentId: 'missing' })
    const map = new Map([['o1', orphan]])
    expect(getIdeaDepth(orphan, map)).toBeNull()
    expect(getIdeaAncestors(orphan, map)).toBeNull()
  })
})
