import type { ProjectContent, ProjectContentType } from '../types/projectContent'
import {
  detectBoardProvider,
  isValidHttpUrl,
  normalizeBoardUrl,
  type LinkedBoardProvider,
} from '../types/linkedBoard'

export function generateProjectContentId(): string {
  return `pc-${Date.now().toString(36)}`
}

export function groupProjectContentByType(
  items: ProjectContent[],
): Record<ProjectContentType, ProjectContent[]> {
  return {
    decision: items.filter((i) => i.contentType === 'decision'),
    link: items.filter((i) => i.contentType === 'link'),
    note: items.filter((i) => i.contentType === 'note'),
  }
}

export function shortenUrlDisplay(url: string): string {
  try {
    const parsed = new URL(url)
    const path = parsed.pathname === '/' ? '' : parsed.pathname
    const display = `${parsed.hostname}${path}`
    return display.length > 48 ? `${display.slice(0, 45)}…` : display
  } catch {
    return url.length > 48 ? `${url.slice(0, 45)}…` : url
  }
}

export function linkProviderForUrl(url: string): LinkedBoardProvider | 'github' | 'docs' {
  const lower = url.toLowerCase()
  if (lower.includes('github.com') || lower.includes('gist.github.com')) return 'github'
  if (lower.includes('docs.google.com') || lower.includes('drive.google.com')) return 'docs'
  return detectBoardProvider(url)
}

export function normalizeAndValidateLinkUrl(raw: string): string | null {
  const normalized = normalizeBoardUrl(raw)
  if (!normalized || !isValidHttpUrl(normalized)) return null
  return normalized
}

export const PROJECT_CONTENT_TYPE_LABELS: Record<ProjectContentType, string> = {
  decision: 'החלטות',
  link: 'קישורים ומסמכים',
  note: 'הערות',
}
