import { Navigate, useParams } from 'react-router-dom'
import { AppShell } from '../components/layout/AppShell'
import { AddSubIdeaForm } from '../components/sections/AddSubIdeaForm'
import { ROUTES } from '../constants/app'
import { useAuth } from '../context/AuthContext'
import { useGroups } from '../context/GroupsContext'
import { useIdeas } from '../context/IdeasContext'
import { usePermissions } from '../context/PermissionsContext'
import { useUsers } from '../context/UsersContext'
import { isContainerIdea } from '../lib/ideaUtils'
import { canCreateSubIdeaWithRules } from '../lib/permissionMatrix'
import { useMemo } from 'react'

export function AddSubIdeaPage() {
  const { parentId } = useParams<{ parentId: string }>()
  const { user } = useAuth()
  const { myGroupIds } = useGroups()
  const { rulesByKey } = usePermissions()
  const { usersById } = useUsers()
  const { ideas, getIdeaById } = useIdeas()
  const ideasById = useMemo(() => new Map(ideas.map((i) => [i.id, i])), [ideas])

  const parent = parentId ? getIdeaById(parentId) : undefined

  if (!parent || !isContainerIdea(parent)) {
    return <Navigate to={ROUTES.ideas} replace />
  }

  if (
    !canCreateSubIdeaWithRules(
      user,
      parent,
      myGroupIds,
      rulesByKey,
      ideasById,
      usersById,
    )
  ) {
    return <Navigate to={ROUTES.ideaDetail(parent.id)} replace />
  }

  return (
    <AppShell variant="back" maxWidth="narrow">
      <AddSubIdeaForm parent={parent} />
    </AppShell>
  )
}
