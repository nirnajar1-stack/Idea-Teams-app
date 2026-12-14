import { CirclePlus, Loader2 } from 'lucide-react'
import { useMemo, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import {
  normalizeAndValidateLinkUrl,
  PROJECT_CONTENT_TYPE_LABELS,
} from '../../lib/projectContentUtils'
import type {
  ProjectContent,
  ProjectContentCreateInput,
  ProjectContentType,
  ProjectContentUpdateInput,
} from '../../types/projectContent'
import { CollapsibleBlock } from '../ui/CollapsibleBlock'
import { Input } from '../ui/Input'
import { ProjectContentItem } from './ProjectContentItem'

export interface ProjectContentSectionProps {
  type: ProjectContentType
  items: ProjectContent[]
  loading?: boolean
  canEdit: boolean
  /** Decisions: open after first load if items exist; user toggle wins after that */
  initialOpen?: boolean
  defaultOpenDesktop?: boolean
  onCreate: (input: ProjectContentCreateInput) => Promise<unknown>
  onUpdate: (id: string, patch: ProjectContentUpdateInput) => Promise<unknown>
  onRemove: (id: string) => Promise<unknown>
}

const EMPTY: Record<ProjectContentType, string> = {
  decision: 'עדיין לא נוספו החלטות לפרויקט',
  link: 'עדיין לא נוספו קישורים או מסמכים',
  note: 'עדיין אין הערות לפרויקט',
}

const ADD_LABEL: Record<ProjectContentType, string> = {
  decision: 'הוסף החלטה',
  link: 'הוסף קישור',
  note: 'הוסף הערה',
}

export function ProjectContentSection({
  type,
  items,
  loading,
  canEdit,
  initialOpen,
  defaultOpenDesktop = false,
  onCreate,
  onUpdate,
  onRemove,
}: ProjectContentSectionProps) {
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [url, setUrl] = useState('')

  const sorted = useMemo(
    () =>
      [...items].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      ),
    [items],
  )

  const reset = () => {
    setTitle('')
    setContent('')
    setUrl('')
    setShowForm(false)
  }

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault()
    setSaving(true)
    try {
      if (type === 'link') {
        const normalized = normalizeAndValidateLinkUrl(url)
        if (!title.trim()) {
          toast.error('יש להזין כותרת')
          return
        }
        if (!normalized) {
          toast.error('יש להזין כתובת תקינה (https://...)')
          return
        }
        await onCreate({
          contentType: 'link',
          title: title.trim(),
          url: normalized,
          content: content.trim() || undefined,
        })
      } else {
        if (!content.trim()) {
          toast.error('יש להזין תוכן')
          return
        }
        await onCreate({
          contentType: type,
          content: content.trim(),
          title: type === 'decision' ? title.trim() || undefined : undefined,
        })
      }
      toast.success('נוסף')
      reset()
    } catch {
      toast.error('השמירה נכשלה')
    } finally {
      setSaving(false)
    }
  }

  return (
    <CollapsibleBlock
      title={PROJECT_CONTENT_TYPE_LABELS[type]}
      defaultOpenDesktop={defaultOpenDesktop}
      initialOpen={initialOpen}
    >
      {loading ? (
        <p className="font-body-md text-secondary">טוען…</p>
      ) : (
        <>
          {canEdit && (
            <div className="mb-4">
              <button
                type="button"
                onClick={() => setShowForm((v) => !v)}
                className="btn-boutique inline-flex items-center gap-2"
              >
                <CirclePlus className="h-5 w-5" />
                {ADD_LABEL[type]}
              </button>
            </div>
          )}

          {showForm && canEdit && (
            <form
              onSubmit={(e) => void handleCreate(e)}
              className="mb-4 space-y-3 border border-border-light bg-surface-subtle/80 p-4"
            >
              {(type === 'link' || type === 'decision') && (
                <Input
                  label={type === 'link' ? 'כותרת' : 'כותרת (אופציונלי)'}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required={type === 'link'}
                  autoFocus={type === 'link'}
                />
              )}
              {type === 'link' && (
                <Input
                  label="URL"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://..."
                  required
                />
              )}
              <div className="space-y-2">
                <label className="block font-label-md text-secondary">
                  {type === 'link' ? 'תיאור (אופציונלי)' : 'תוכן'}
                </label>
                <textarea
                  className="boutique-input min-h-24"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  required={type !== 'link'}
                  autoFocus={type !== 'link'}
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="btn-boutique inline-flex items-center gap-2"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  שמור
                </button>
                <button
                  type="button"
                  onClick={reset}
                  className="border border-border-light px-4 py-2 font-label-md text-secondary"
                >
                  ביטול
                </button>
              </div>
            </form>
          )}

          {sorted.length === 0 ? (
            <div className="border border-dashed border-border-light bg-surface-subtle/80 p-6 text-center">
              <p className="font-body-md text-secondary">{EMPTY[type]}</p>
              {canEdit && !showForm && (
                <button
                  type="button"
                  onClick={() => setShowForm(true)}
                  className="mt-3 font-label-md text-primary hover:underline"
                >
                  {ADD_LABEL[type]}
                </button>
              )}
            </div>
          ) : (
            <ul className="space-y-3">
              {sorted.map((item) => (
                <ProjectContentItem
                  key={item.id}
                  item={item}
                  canEdit={canEdit}
                  onUpdate={onUpdate}
                  onRemove={onRemove}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </CollapsibleBlock>
  )
}
