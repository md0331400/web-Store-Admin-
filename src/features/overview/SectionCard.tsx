// Shared section shell: renders a Card (or nothing, when `bare`) and switches
// on the section state — skeleton → data → empty → error with requestId and
// retry. A 401 also offers a "Sign in again" link, since retrying an expired
// session cannot succeed.

import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Card } from '../../components/ui/Card'
import { CapabilityNote, EmptyState, ErrorState, Skeleton } from '../../components/ui/States'
import { ApiError, userMessage } from '../../lib/errors'
import type { SectionState } from './useSection'

interface SectionCardProps {
  title?: string
  subtitle?: string
  actions?: ReactNode
  section: SectionState<unknown>
  emptyTitle: string
  emptyDescription?: string
  emptyAction?: ReactNode
  children: ReactNode
  skeletonLines?: number
  /** Render the states without the Card wrapper (e.g. the stat grid). */
  bare?: boolean
}

export function SectionCard({
  title,
  subtitle,
  actions,
  section,
  emptyTitle,
  emptyDescription,
  emptyAction,
  children,
  skeletonLines = 3,
  bare = false,
}: SectionCardProps) {
  const body = (
    <>
      {section.status === 'loading' && <Skeleton lines={skeletonLines} />}
      {section.status === 'disabled' && section.capability && (
        <CapabilityNote capability={section.capability} />
      )}
      {section.status === 'error' && (
        <>
          <ErrorState
            message={section.error ? userMessage(section.error) : 'Something went wrong. Try again.'}
            requestId={section.error instanceof ApiError ? section.error.requestId : undefined}
            onRetry={section.reload}
          />
          {section.error instanceof ApiError && section.error.status === 401 && (
            <div style={{ marginTop: 12 }}>
              <Link className="btn btn--primary btn--sm" to="/login">
                Sign in again
              </Link>
            </div>
          )}
        </>
      )}
      {section.status === 'empty' && (
        <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
      )}
      {section.status === 'ready' && children}
    </>
  )
  if (bare) return <>{body}</>
  return (
    <Card title={title} subtitle={subtitle} actions={actions}>
      {body}
    </Card>
  )
}
