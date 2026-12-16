import { getSupabase, isSupabaseEnabled } from '../lib/supabaseClient'
import type {
  ProjectContent,
  ProjectContentCreateInput,
  ProjectContentType,
  ProjectContentUpdateInput,
} from '../types/projectContent'
import { generateProjectContentId } from '../lib/projectContentUtils'

interface ProjectContentRow {
  id: string
  project_id: string
  content_type: ProjectContentType
  title: string | null
  content: string | null
  url: string | null
  created_by_user_id: string
  created_at: string
  updated_at: string
}

function rowToContent(row: ProjectContentRow): ProjectContent {
  return {
    id: row.id,
    projectId: row.project_id,
    contentType: row.content_type,
    title: row.title ?? undefined,
    content: row.content ?? undefined,
    url: row.url ?? undefined,
    createdByUserId: row.created_by_user_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  }
}

export function projectContentApiAvailable(): boolean {
  return isSupabaseEnabled()
}

export async function listProjectContent(
  projectId: string,
  appUserId: string,
): Promise<ProjectContent[]> {
  const { data, error } = await getSupabase().rpc('list_project_content_for_session', {
    p_user_id: appUserId,
    p_project_id: projectId,
  })
  if (error) throw error
  return ((data as ProjectContentRow[]) ?? []).map(rowToContent)
}

export async function insertProjectContent(
  projectId: string,
  input: ProjectContentCreateInput,
  appUserId: string,
): Promise<ProjectContent> {
  const row = {
    id: generateProjectContentId(),
    project_id: projectId,
    content_type: input.contentType,
    title: input.title ?? null,
    content: input.content ?? null,
    url: input.url ?? null,
  }
  const { data, error } = await getSupabase().rpc('insert_project_content_for_session', {
    p_user_id: appUserId,
    p_row: row,
  })
  if (error) throw error
  return rowToContent(data as ProjectContentRow)
}

export async function updateProjectContent(
  id: string,
  patch: ProjectContentUpdateInput,
  appUserId: string,
): Promise<ProjectContent> {
  const p_patch: Record<string, string | null> = {}
  if (patch.title !== undefined) p_patch.title = patch.title
  if (patch.content !== undefined) p_patch.content = patch.content
  if (patch.url !== undefined) p_patch.url = patch.url

  const { data, error } = await getSupabase().rpc('update_project_content_for_session', {
    p_user_id: appUserId,
    p_id: id,
    p_patch,
  })
  if (error) throw error
  return rowToContent(data as ProjectContentRow)
}

export async function deleteProjectContent(
  id: string,
  appUserId: string,
): Promise<void> {
  const { error } = await getSupabase().rpc('delete_project_content_for_session', {
    p_user_id: appUserId,
    p_id: id,
  })
  if (error) throw error
}
