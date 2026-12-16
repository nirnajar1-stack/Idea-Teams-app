import { describe, expect, it } from 'vitest'
import {
  groupProjectContentByType,
  normalizeAndValidateLinkUrl,
  shortenUrlDisplay,
} from './projectContentUtils'
import type { ProjectContent } from '../types/projectContent'

function item(
  overrides: Partial<ProjectContent> & Pick<ProjectContent, 'id' | 'contentType'>,
): ProjectContent {
  return {
    projectId: 'proj-1',
    createdByUserId: 'nir',
    createdAt: '2026-12-14T10:00:00Z',
    updatedAt: '2026-12-14T10:00:00Z',
    ...overrides,
  }
}

describe('groupProjectContentByType', () => {
  it('groups by content_type', () => {
    const grouped = groupProjectContentByType([
      item({ id: '1', contentType: 'decision', content: 'a' }),
      item({ id: '2', contentType: 'link', title: 't', url: 'https://x.com' }),
      item({ id: '3', contentType: 'note', content: 'n' }),
      item({ id: '4', contentType: 'decision', content: 'b' }),
    ])
    expect(grouped.decision).toHaveLength(2)
    expect(grouped.link).toHaveLength(1)
    expect(grouped.note).toHaveLength(1)
  })
})

describe('normalizeAndValidateLinkUrl', () => {
  it('adds https when missing', () => {
    expect(normalizeAndValidateLinkUrl('google.com')).toBe('https://google.com')
  })

  it('rejects invalid urls', () => {
    expect(normalizeAndValidateLinkUrl('')).toBeNull()
    expect(normalizeAndValidateLinkUrl('not a url')).toBeNull()
  })
})

describe('shortenUrlDisplay', () => {
  it('shows hostname and path', () => {
    expect(shortenUrlDisplay('https://docs.google.com/document/d/abc')).toContain(
      'docs.google.com',
    )
  })
})
