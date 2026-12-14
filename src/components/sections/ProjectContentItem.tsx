import {
  ExternalLink,
  FileText,
  GitBranch,
  Globe,
  LayoutDashboard,
  Pencil,
  StickyNote,
  Trash2,
} from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { useUsers } from '../../context/UsersContext'
import { formatIdeaDate } from '../../lib/ideaUtils'
import {
  linkProviderForUrl,
  normalizeAndValidateLinkUrl,
  shortenUrlDisplay,
} from '../../lib/projectContentUtils'
import type { ProjectContent, ProjectContentUpdateInput } from '../../types/projectContent'
import { ConfirmModal } from '../ui/ConfirmModal'
import { Input } from '../ui/Input'
import { cn } from '../../lib/cn'

export interface ProjectContentItemProps {
  item: ProjectContent
  canEdit: boolean
  onUpdate: (id: string, patch: ProjectContentUpdateInput) => Promise<unknown>
  onRemove: (id: string) => Promise<unknown>
}

function LinkIcon({ url }: { url: string }) {
  const provider = linkProviderForUrl(url)
  const cls = 'h-4 w-4 shrink-0 text-primary'
  if (provider === 'github') return <GitBranch className={cls} aria-hidden />
  if (provider === 'notion') return <StickyNote className={cls} aria-hidden />
  if (provider === 'docs' || provider === 'excel') return <FileText className={cls} aria-hidden />
  if (provider === 'powerbi') return <LayoutDashboard className={cls} aria-hidden />
  return <Globe className={cls} aria-hidden />
}

export function ProjectContentItem({
  item,
  canEdit,
  onUpdate,
  onRemove,
}: ProjectContentItemProps) {
  const { usersById } = useUsers()
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [title, setTitle] = useState(item.title ?? '')
  const [content, setContent] = useState(item.content ?? '')
  const [url, setUrl] = useState(item.url ?? '')

  const authorName = usersById.get(item.createdByUserId)?.name ?? 'משתמש'
  const when = formatIdeaDate(item.createdAt.slice(0, 10))

  const startEdit = () => {
    setTitle(item.title ?? '')
    setContent(item.content ?? '')
    setUrl(item.url ?? '')
    setEditing(true)
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      if (item.contentType === 'link') {
        const normalized = normalizeAndValidateLinkUrl(url)
        if (!title.trim()) {
          toast.error('יש להזין כותרת')
          return
        }
        if (!normalized) {
          toast.error('יש להזין כתובת תקינה (https://...)')
          return
        }
        await onUpdate(item.id, {
          title: title.trim(),
          url: normalized,
          content: content.trim() || null,
        })
      } else {
        if (!content.trim()) {
          toast.error('יש להזין תוכן')
          return
        }
        await onUpdate(item.id, {
          content: content.trim(),
          title: title.trim() || null,
        })
      }
      toast.success('עודכן')
      setEditing(false)
    } catch {
      toast.error('העדכון נכשל')
    } finally {
      setSaving(false)
    }
  }

  const handleDelete = async () => {
    setDeleteOpen(false)
    try {
      await onRemove(item.id)
      toast.success('נמחק')
    } catch {
      toast.error('המחיקה נכשלה')
    }
  }

  return (
    <>
      <li className="border border-border-light bg-surface-container-low/60 p-4">
        {editing ? (
          <div className="space-y-3">
            {(item.contentType === 'link' || item.contentType === 'decision') && (
              <Input
                label={item.contentType === 'link' ? 'כותרת' : 'כותרת (אופציונלי)'}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required={item.contentType === 'link'}
              />
            )}
            {item.contentType === 'link' && (
              <Input
                label="URL"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                required
              />
            )}
            {(item.contentType === 'decision' ||
              item.contentType === 'note' ||
              item.contentType === 'link') && (
              <div className="space-y-2">
                <label className="block font-label-md text-secondary">
                  {item.contentType === 'link' ? 'תיאור (אופציונלי)' : 'תוכן'}
                </label>
                <textarea
                  className="boutique-input min-h-24"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  required={item.contentType !== 'link'}
                />
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="btn-boutique"
              >
                שמור
              </button>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="border border-border-light px-4 py-2 font-label-md text-secondary"
              >
                ביטול
              </button>
            </div>
          </div>
        ) : (
          <>
            {item.contentType === 'link' && item.url ? (
              <a
                href={item.url}
                target="_blank"
                rel="noopener noreferrer"
                className="group mb-2 flex items-start gap-3 text-right"
              >
                <LinkIcon url={item.url} />
                <span className="min-w-0 flex-1">
                  <span className="block font-label-md text-on-surface group-hover:text-primary">
                    {item.title}
                  </span>
                  <span className="mt-0.5 flex items-center gap-1 font-label-sm text-secondary">
                    {shortenUrlDisplay(item.url)}
                    <ExternalLink className="h-3 w-3" aria-hidden />
                  </span>
                  {item.content && (
                    <span className="mt-2 block font-body-md text-on-surface-variant">
                      {item.content}
                    </span>
                  )}
                </span>
              </a>
            ) : (
              <div>
                {item.title && (
                  <h3 className="mb-1 font-label-md text-on-surface">{item.title}</h3>
                )}
                <p className="whitespace-pre-wrap font-body-md text-on-surface">
                  {item.content}
                </p>
              </div>
            )}
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
              <p className="font-label-sm text-secondary">
                {authorName} · {when}
              </p>
              {canEdit && (
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={startEdit}
                    className={cn(
                      'inline-flex items-center gap-1 px-2 py-1 font-label-sm text-primary',
                      'hover:bg-primary/10',
                    )}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    עריכה
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteOpen(true)}
                    className="inline-flex items-center gap-1 px-2 py-1 font-label-sm text-error hover:bg-error/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    מחיקה
                  </button>
                </div>
              )}
            </div>
          </>
        )}
      </li>

      <ConfirmModal
        open={deleteOpen}
        title="מחיקת פריט"
        message="למחוק את הפריט? פעולה זו אינה ניתנת לביטול."
        confirmLabel="מחק"
        variant="danger"
        onConfirm={() => void handleDelete()}
        onCancel={() => setDeleteOpen(false)}
      />
    </>
  )
}
