// Local shared bits for the apps module only: app icon cell + status badges.
// The backend stores `icon` as either an emoji (legacy mock data) or an
// image URL — render a URL as an image, anything else as text.

import type { AppAdmin } from '../../api/types'
import { Badge } from '../../components/ui/States'

export function AppIcon({ app, size = 36 }: { app: AppAdmin; size?: number }) {
  const icon = app.icon ?? ''
  const isUrl = /^https?:\/\//i.test(icon)
  return (
    <span className="app-cell__icon" style={size !== 36 ? { width: size, height: size } : undefined}>
      {isUrl ? <img src={icon} alt="" /> : icon || '📱'}
    </span>
  )
}

/** Published / Featured status pills shown in the list and on detail. */
export function AppBadges({ app }: { app: AppAdmin }) {
  return (
    <>
      <Badge tone={app.published ? 'success' : 'muted'}>
        {app.published ? 'Published' : 'Unpublished'}
      </Badge>
      {app.featured && <Badge tone="accent">Featured</Badge>}
      <Badge tone="default">{app.type === 'game' ? 'Game' : 'App'}</Badge>
    </>
  )
}
