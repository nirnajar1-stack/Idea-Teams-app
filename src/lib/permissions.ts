import type { Idea } from '../types/idea'
import type { AppUser, StoredUser } from '../types/user'
import {
  canHaveChildren,
  getIdeaAncestors,
  getIdeaRoot,
  isProjectIdea,
  type IdeasById,
} from './ideaUtils'

/** האם המשתמש מוקצה ישירות או דרך קבוצה */
export function isIdeaAssignee(
  idea: Idea,
  userId: string,
  userGroupIds: string[] = [],
): boolean {
  if (idea.assigneeUserId === userId) return true
  if (idea.assigneeUserIds?.includes(userId)) return true
  const assignedGroups = idea.assigneeGroupIds ?? []
  if (assignedGroups.length === 0 || userGroupIds.length === 0) return false
  return userGroupIds.some((gid) => assignedGroups.includes(gid))
}

export function isMaster(user: AppUser | null): boolean {
  return user?.accessLevel === 'master'
}

export function isManager(user: AppUser | null): boolean {
  return user?.accessLevel === 'manager'
}

export function isManagerOrMaster(user: AppUser | null): boolean {
  return user?.accessLevel === 'manager' || user?.accessLevel === 'master'
}

export function canManageUsers(user: AppUser | null): boolean {
  return isManagerOrMaster(user)
}

/** לייבלים — יצירה ועריכה למאסטר בלבד */
export function canManageLabels(user: AppUser | null): boolean {
  return isMaster(user)
}

/** רעיון-מארז עם תת-רעיונות — יצירה למנהל בלבד */
export function canCreateContainerIdea(user: AppUser | null): boolean {
  return user?.accessLevel === 'manager'
}

function isOthersMasterPrivate(user: AppUser, idea: Idea): boolean {
  return idea.visibility === 'master_private' && idea.createdByUserId !== user.id
}

/** מנהלים ומאסטר — עריכה, העברה וסימון הושלם לכל משימה גלויה (לא master_private של אחר) */
export function canEditIdea(
  user: AppUser | null,
  idea: Idea,
  userGroupIds: string[] = [],
): boolean {
  if (!user) return false
  if (isOthersMasterPrivate(user, idea)) return false
  if (user.accessLevel === 'manager' || user.accessLevel === 'master') return true
  if (user.accessLevel === 'guest') {
    return (
      idea.createdByUserId === user.id &&
      !!idea.guestSessionId &&
      idea.guestSessionId === user.guestSessionId
    )
  }
  return idea.createdByUserId === user.id || isIdeaAssignee(idea, user.id, userGroupIds)
}

/** מחיקה — מאסטר לכל המשימות הגלויות; יוצר (משתמש רגיל) למשימות שלו בלבד */
export function canDeleteIdea(user: AppUser | null, idea: Idea): boolean {
  if (!user) return false
  if (user.accessLevel === 'master') {
    return !isOthersMasterPrivate(user, idea)
  }
  if (user.accessLevel === 'manager' || user.accessLevel === 'guest') return false
  return idea.createdByUserId === user.id
}

export function canAddSubIdea(
  user: AppUser | null,
  parent: Idea,
  ideasById?: IdeasById,
  usersById: Map<string, StoredUser> = new Map(),
  userGroupIds: string[] = [],
): boolean {
  if (!user) return false
  if (!canEditIdea(user, parent, userGroupIds)) return false
  if (parent.ideaKind === 'container' || parent.ideaKind === 'project') return true
  if (!ideasById || !canHaveChildren(parent, ideasById)) return false
  const root = getIdeaRoot(parent, ideasById)
  if (!root || !isProjectIdea(root)) return false
  return canViewIdea(user, root, usersById, userGroupIds)
}

/** טיימליין מאסטר — תכנון תאריך לרעיונות גלויים */
export function canScheduleOnTimeline(user: AppUser | null, idea: Idea): boolean {
  if (!isMaster(user)) return false
  if (isOthersMasterPrivate(user!, idea)) return false
  return true
}

/** מאסטר — שליחה לתור ביצוע / בדיקות שוטפות */
export function canManageMasterWorkflow(user: AppUser | null, idea: Idea): boolean {
  if (!isMaster(user)) return false
  if (isOthersMasterPrivate(user!, idea)) return false
  return true
}

export function canViewIdea(
  viewer: AppUser | null,
  idea: Idea,
  _usersById: Map<string, StoredUser>,
  userGroupIds: string[] = [],
): boolean {
  if (!viewer) return false

  if (idea.createdByUserId === viewer.id) return true
  if (isIdeaAssignee(idea, viewer.id, userGroupIds)) return true

  if (idea.visibility === 'master_private') return false

  if (viewer.accessLevel === 'manager' || viewer.accessLevel === 'master') {
    return true
  }

  if (viewer.accessLevel === 'guest') {
    return (
      idea.guestSessionId != null &&
      idea.guestSessionId === viewer.guestSessionId &&
      idea.createdByUserId === viewer.id
    )
  }

  // member — רק רעיונות team (כולל מנהל שפתח ל"כל המשתמשים")
  if (idea.visibility === 'managers_only') return false
  if (idea.visibility === 'team') return true

  return false
}

/**
 * Visibility walks to root. Missing parent / cycle → hidden.
 * Under a Project, the project root is the security boundary (and each node must still be viewable).
 */
export function canViewIdeaInHierarchy(
  viewer: AppUser | null,
  idea: Idea,
  ideasById: IdeasById,
  usersById: Map<string, StoredUser>,
  userGroupIds: string[] = [],
): boolean {
  if (!viewer) return false
  const ancestors = getIdeaAncestors(idea, ideasById)
  if (ancestors === null) return false
  if (!canViewIdea(viewer, idea, usersById, userGroupIds)) return false
  for (const ancestor of ancestors) {
    if (!canViewIdea(viewer, ancestor, usersById, userGroupIds)) return false
  }
  return true
}

export function filterVisibleIdeas(
  ideas: Idea[],
  viewer: AppUser | null,
  usersById: Map<string, StoredUser>,
  userGroupIds: string[] = [],
): Idea[] {
  if (!viewer) return []
  const byId = new Map(ideas.map((i) => [i.id, i]))
  return ideas.filter((idea) =>
    canViewIdeaInHierarchy(viewer, idea, byId, usersById, userGroupIds),
  )
}
