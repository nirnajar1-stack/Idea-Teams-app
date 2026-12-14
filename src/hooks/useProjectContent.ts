import { useCallback, useEffect, useState } from 'react'
import {
  deleteProjectContent,
  insertProjectContent,
  listProjectContent,
  projectContentApiAvailable,
  updateProjectContent,
} from '../api/projectContentApi'
import { insertAuditEntry } from '../api/auditApi'
import { useAuth } from '../context/AuthContext'
import type {
  ProjectContent,
  ProjectContentCreateInput,
  ProjectContentUpdateInput,
} from '../types/projectContent'

export function useProjectContent(projectId: string | undefined, enabled = true) {
  const { user } = useAuth()
  const [items, setItems] = useState<ProjectContent[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const cloudReady = projectContentApiAvailable()
  const canLoad = enabled && cloudReady && !!user && !!projectId

  const refresh = useCallback(async () => {
    if (!canLoad || !user || !projectId) {
      setItems([])
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const list = await listProjectContent(projectId, user.id)
      setItems(list)
    } catch {
      setError('טעינת תוכן הפרויקט נכשלה')
      setItems([])
    } finally {
      setLoading(false)
    }
  }, [canLoad, projectId, user])

  useEffect(() => {
    if (!canLoad) {
      setItems([])
      setLoading(false)
      setError(cloudReady ? null : 'תוכן פרויקט זמין רק עם חיבור לענן')
      return
    }
    void refresh()
  }, [canLoad, cloudReady, refresh])

  const create = useCallback(
    async (input: ProjectContentCreateInput): Promise<ProjectContent | null> => {
      if (!user || !projectId) return null
      const created = await insertProjectContent(projectId, input, user.id)
      setItems((prev) => [created, ...prev.filter((i) => i.id !== created.id)])
      void insertAuditEntry({
        entityType: 'idea',
        entityId: projectId,
        action: 'project_content_created',
        actorUserId: user.id,
        actorName: user.name,
        details: { content_type: created.contentType, content_id: created.id },
      })
      return created
    },
    [projectId, user],
  )

  const update = useCallback(
    async (
      id: string,
      patch: ProjectContentUpdateInput,
    ): Promise<ProjectContent | null> => {
      if (!user || !projectId) return null
      const updated = await updateProjectContent(id, patch, user.id)
      setItems((prev) => prev.map((i) => (i.id === id ? updated : i)))
      void insertAuditEntry({
        entityType: 'idea',
        entityId: projectId,
        action: 'project_content_updated',
        actorUserId: user.id,
        actorName: user.name,
        details: { content_type: updated.contentType, content_id: updated.id },
      })
      return updated
    },
    [projectId, user],
  )

  const remove = useCallback(
    async (id: string): Promise<boolean> => {
      if (!user || !projectId) return false
      const existing = items.find((i) => i.id === id)
      await deleteProjectContent(id, user.id)
      setItems((prev) => prev.filter((i) => i.id !== id))
      void insertAuditEntry({
        entityType: 'idea',
        entityId: projectId,
        action: 'project_content_deleted',
        actorUserId: user.id,
        actorName: user.name,
        details: {
          content_type: existing?.contentType,
          content_id: id,
        },
      })
      return true
    },
    [items, projectId, user],
  )

  return {
    items,
    loading,
    error,
    create,
    update,
    remove,
    refresh,
  }
}
