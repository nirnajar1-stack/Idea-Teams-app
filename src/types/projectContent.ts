export type ProjectContentType = 'decision' | 'note' | 'link'

export interface ProjectContent {
  id: string
  projectId: string
  contentType: ProjectContentType
  title?: string
  content?: string
  url?: string
  createdByUserId: string
  createdAt: string
  updatedAt: string
}

export interface ProjectContentCreateInput {
  contentType: ProjectContentType
  title?: string
  content?: string
  url?: string
}

export interface ProjectContentUpdateInput {
  title?: string | null
  content?: string | null
  url?: string | null
}
