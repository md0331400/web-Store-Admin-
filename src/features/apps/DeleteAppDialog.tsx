// Typed-confirmation delete dialog for apps (plan §9, contract G2e).
// Deletion destroys the record, its nested reviews and its download count
// with no undo — and the panel NEVER offers delete-and-recreate for edits.
// The dialog also carries the export-first warning (§9): confirm a current
// backup exists before deleting.

import { Link } from 'react-router-dom'
import type { AppAdmin } from '../../api/types'
import { formatNumber } from '../../lib/format'
import { ConfirmDialog } from '../../components/ui/Modal'

export function DeleteAppDialog({
  app,
  loading,
  onConfirm,
  onCancel,
}: {
  app: AppAdmin
  loading: boolean
  onConfirm: () => void
  onCancel: () => void
}) {
  const reviewCount = app.reviews?.length ?? app.rating.count ?? 0
  return (
    <ConfirmDialog
      title={`Delete ${app.name}?`}
      confirmLabel="Delete app"
      requireText={app.name}
      requireHint={`Type "${app.name}" to confirm`}
      onConfirm={onConfirm}
      onCancel={onCancel}
      loading={loading}
      message={
        <>
          <p>
            This permanently deletes <strong>{app.name}</strong> — the app record, its{' '}
            <strong>
              {formatNumber(reviewCount)} review{reviewCount === 1 ? '' : 's'}
            </strong>{' '}
            and its{' '}
            <strong>{formatNumber(app.downloads)} downloads</strong> are destroyed with no undo.
            There is no delete-and-recreate path: use Edit to change an app instead.
          </p>
          <p>
            Make sure a current backup exists first — export one from{' '}
            <Link to="/settings">Settings → Export</Link> before deleting.
          </p>
        </>
      }
    />
  )
}
