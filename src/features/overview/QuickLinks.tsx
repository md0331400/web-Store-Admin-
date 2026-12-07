// Quick links to the modules used most from the dashboard. Plain navigation
// links only — no dead buttons.

import { Flag, LayoutGrid, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card } from '../../components/ui/Card'

export function QuickLinks() {
  return (
    <Card title="Quick links" subtitle="Jump to the modules you use most.">
      <div className="toolbar">
        <Link className="btn btn--outline btn--sm" to="/apps">
          <LayoutGrid size={15} aria-hidden="true" /> Applications
        </Link>
        <Link className="btn btn--outline btn--sm" to="/users">
          <Users size={15} aria-hidden="true" /> Users
        </Link>
        <Link className="btn btn--outline btn--sm" to="/reports">
          <Flag size={15} aria-hidden="true" /> Reports
        </Link>
      </div>
    </Card>
  )
}
