import { Link } from 'react-router-dom'
import { useAppRoutes } from '../../context/EmbedModeContext'
import { getIdeaBreadcrumb, type IdeasById } from '../../lib/ideaUtils'
import type { Idea } from '../../types/idea'
import { cn } from '../../lib/cn'

export function IdeaBreadcrumbs({
  idea,
  ideasById,
  className,
}: {
  idea: Idea
  ideasById: IdeasById
  className?: string
}) {
  const routes = useAppRoutes()
  const crumbs = getIdeaBreadcrumb(idea, ideasById)
  if (!crumbs || crumbs.length === 0) return null

  return (
    <nav
      aria-label="מיקום בהיררכיה"
      className={cn('mb-3 flex flex-wrap items-center gap-1 font-label-sm text-secondary', className)}
    >
      {crumbs.map((crumb, index) => {
        const isLast = index === crumbs.length - 1
        const truncated =
          crumb.title.length > 40 ? `${crumb.title.slice(0, 40)}…` : crumb.title
        const prefix = crumb.label.replace(crumb.title, '').trim()
        return (
          <span key={crumb.id} className="inline-flex max-w-full items-center gap-1">
            {index > 0 && <span aria-hidden className="text-outline-variant">›</span>}
            {isLast ? (
              <span className="truncate text-on-surface" title={crumb.title}>
                {prefix} {truncated}
              </span>
            ) : (
              <Link
                to={routes.ideaDetail(crumb.id)}
                className="truncate text-primary hover:underline"
                title={crumb.title}
              >
                {prefix} {truncated}
              </Link>
            )}
          </span>
        )
      })}
    </nav>
  )
}
