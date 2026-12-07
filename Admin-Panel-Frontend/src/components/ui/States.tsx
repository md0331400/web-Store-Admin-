import type { ReactNode } from 'react'
import { AlertTriangle, FlaskConical, Info, Lock } from 'lucide-react'
import { Button } from './Button'

/** Skeleton loading block (shimmer rows). */
export function Skeleton({ lines = 3, className = '' }: { lines?: number; className?: string }) {
  return (
    <div className={`skeleton ${className}`.trim()} aria-label="Loading" role="status">
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className="skeleton__line" />
      ))}
    </div>
  )
}

/** Empty state with an optional primary action. */
export function EmptyState({
  title,
  description,
  action,
  icon,
}: {
  title: string
  description?: string
  action?: ReactNode
  icon?: ReactNode
}) {
  return (
    <div className="empty-state">
      {icon && (
        <div className="empty-state__icon" aria-hidden="true">
          {icon}
        </div>
      )}
      <h3 className="empty-state__title">{title}</h3>
      {description && <p className="empty-state__description">{description}</p>}
      {action && <div className="empty-state__action">{action}</div>}
    </div>
  )
}

/** Error state with a retry action and the backend requestId when known. */
export function ErrorState({
  message,
  requestId,
  onRetry,
}: {
  message: string
  requestId?: string
  onRetry?: () => void
}) {
  return (
    <div className="error-state" role="alert">
      <AlertTriangle size={20} aria-hidden="true" />
      <p className="error-state__message">{message}</p>
      {requestId && <p className="error-state__request">Request ID: {requestId}</p>}
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Retry
        </Button>
      )}
    </div>
  )
}

type BadgeTone = 'default' | 'accent' | 'success' | 'danger' | 'warning' | 'muted'

/** Small status pill. */
export function Badge({ tone = 'default', children }: { tone?: BadgeTone; children: ReactNode }) {
  return <span className={`badge badge--${tone}`}>{children}</span>
}

/** Persistent "Mock data" badge (plan §6). Shown in the topbar and per module. */
export function MockBadge({ compact = false }: { compact?: boolean }) {
  return (
    <span className="mock-badge" title="This data comes from the local mock adapter, not the production backend.">
      <FlaskConical size={13} aria-hidden="true" />
      {compact ? 'Mock' : 'Mock data'}
    </span>
  )
}

/** Explains a capability-gated control: what is missing and how to get it. */
export function CapabilityNote({ capability, children }: { capability: string; children?: ReactNode }) {
  return (
    <p className="capability-note">
      <Lock size={13} aria-hidden="true" />
      <span>
        Requires <code>{capability}</code> — not in the default admin capability set.
        {children ?? ' Grant it in the Firebase Console (admins/<key>.capabilities).'}
      </span>
    </p>
  )
}

/** Neutral information callout. */
export function InfoNote({ children }: { children: ReactNode }) {
  return (
    <p className="info-note">
      <Info size={14} aria-hidden="true" />
      <span>{children}</span>
    </p>
  )
}
