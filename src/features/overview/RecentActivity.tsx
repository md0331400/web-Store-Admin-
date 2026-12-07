// Recent activity (G9a, small limit, newest first). Links through to the
// full Activity Logs module. No clear-all control exists anywhere (G9b is
// deliberately not wired — plan §4.9).

import { Link } from 'react-router-dom'
import type { Paged, AuditEntry } from '../../api/types'
import { formatRelative } from '../../lib/format'
import { Badge } from '../../components/ui/States'
import { SectionCard } from './SectionCard'
import type { SectionState } from './useSection'

function resultTone(result: string | undefined): 'success' | 'danger' | 'default' {
  if (result === 'ok') return 'success'
  if (result === 'error') return 'danger'
  return 'default'
}

export function RecentActivity({ section }: { section: SectionState<Paged<AuditEntry>> }) {
  return (
    <SectionCard
      title="Recent activity"
      section={section}
      actions={
        <Link className="btn btn--ghost btn--sm" to="/audit">
          View all
        </Link>
      }
      emptyTitle="No activity yet"
      emptyDescription="Admin actions and access events will appear here."
    >
      {section.data && (
        <div>
          {section.data.items.map((entry) => (
            <div className="list-row" key={entry.key}>
              <div style={{ minWidth: 0 }}>
                <div className="table__cell-main">
                  <code>{entry.action}</code>
                </div>
                <div className="table__cell-sub">
                  {entry.actor?.adminKey ?? entry.actor?.type ?? 'system'} ·{' '}
                  {formatRelative(entry.ts)}
                </div>
              </div>
              <Badge tone={resultTone(entry.result)}>{entry.result ?? '—'}</Badge>
            </div>
          ))}
        </div>
      )}
    </SectionCard>
  )
}
