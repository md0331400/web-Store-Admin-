import type { ReactNode } from 'react'

/** Table shell: scrollable on small screens, card list fallback handled by
 *  feature pages (they render cards under 640 px via CSS). */
export function Table({
  children,
  caption,
  ariaLabel,
}: {
  children: ReactNode
  caption?: string
  ariaLabel?: string
}) {
  return (
    <div className="table-wrap">
      <table className="table" aria-label={ariaLabel}>
        {caption && <caption className="sr-only">{caption}</caption>}
        {children}
      </table>
    </div>
  )
}

/** Pagination with previous/next + numbered pages (compact, with ellipsis). */
export function Pagination({
  page,
  totalPages,
  onPage,
  totalItems,
  pageSize,
}: {
  page: number
  totalPages: number
  onPage: (page: number) => void
  totalItems?: number
  pageSize?: number
}) {
  if (totalPages <= 1 && totalItems === undefined) return null
  const pages: (number | '…')[] = []
  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i++) pages.push(i)
  } else {
    pages.push(1)
    if (page > 3) pages.push('…')
    for (let i = Math.max(2, page - 1); i <= Math.min(totalPages - 1, page + 1); i++) pages.push(i)
    if (page < totalPages - 2) pages.push('…')
    pages.push(totalPages)
  }
  const start = totalItems !== undefined && pageSize ? (page - 1) * pageSize + 1 : undefined
  const end = totalItems !== undefined && pageSize ? Math.min(totalItems, page * pageSize) : undefined
  return (
    <nav className="pagination" aria-label="Pagination">
      {start !== undefined && end !== undefined && totalItems !== undefined && (
        <span className="pagination__info">
          Showing {start}–{end} of {totalItems}
        </span>
      )}
      <div className="pagination__pages">
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          aria-label="Previous page"
        >
          ‹ Prev
        </button>
        {pages.map((p, i) =>
          p === '…' ? (
            <span key={`gap-${i}`} className="pagination__gap" aria-hidden="true">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              className={`pagination__page ${p === page ? 'pagination__page--active' : ''}`}
              aria-current={p === page ? 'page' : undefined}
              onClick={() => onPage(p)}
            >
              {p}
            </button>
          ),
        )}
        <button
          type="button"
          className="btn btn--ghost btn--sm"
          disabled={page >= totalPages}
          onClick={() => onPage(page + 1)}
          aria-label="Next page"
        >
          Next ›
        </button>
      </div>
    </nav>
  )
}
