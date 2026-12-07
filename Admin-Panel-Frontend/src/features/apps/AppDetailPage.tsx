// Application detail — /apps/:key (contract G2c, G2e, G2f; plan §4.2, §9).
// Full record (all fields incl. counters and timestamps), Publish/Unpublish
// and Feature/Unfeature toggles, Edit link, and Delete behind a typed
// confirmation. G2d preserves downloads/reviews/createdAt, so there is no
// delete-and-recreate path anywhere in this module.

import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Download, Eye, EyeOff, Pencil, Star, Trash2 } from 'lucide-react'
import { api, isMockMode } from '../../api'
import { ApiError, userMessage } from '../../lib/errors'
import { formatDate, formatDateTime, formatNumber, formatRating } from '../../lib/format'
import type { AppAdmin } from '../../api/types'
import { useAuth } from '../../state/auth'
import { useToast } from '../../state/toast'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { CapabilityNote, EmptyState, ErrorState, MockBadge, Skeleton } from '../../components/ui/States'
import { AppBadges, AppIcon } from './AppBits'
import { DeleteAppDialog } from './DeleteAppDialog'

export function AppDetailPage() {
  const { key } = useParams()
  const navigate = useNavigate()
  const { hasCapability } = useAuth()
  const { pushToast } = useToast()
  const canWrite = hasCapability('apps:write')
  const canDelete = hasCapability('apps:delete')

  const [app, setApp] = useState<AppAdmin | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<ApiError | null>(null)
  const [busy, setBusy] = useState<null | 'publish' | 'feature' | 'delete'>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)

  const load = useCallback(async () => {
    if (!key) return
    setError(null)
    try {
      setApp(await api.getApp(key))
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError(0, 'unknown', userMessage(e)))
    } finally {
      setLoading(false)
    }
  }, [key])

  useEffect(() => {
    setLoading(true)
    void load()
  }, [load])

  const toggleFlag = async (kind: 'publish' | 'feature') => {
    if (!app) return
    setBusy(kind)
    try {
      if (kind === 'publish') {
        const res = await (app.published ? api.unpublishApp(app.key) : api.publishApp(app.key))
        pushToast('success', `${app.name} ${res.published ? 'published' : 'unpublished'}.`)
      } else {
        const res = await (app.featured ? api.unfeatureApp(app.key) : api.featureApp(app.key))
        pushToast('success', `${app.name} ${res.featured ? 'featured' : 'unfeatured'}.`)
      }
      await load()
    } catch (e) {
      pushToast('error', userMessage(e))
    } finally {
      setBusy(null)
    }
  }

  const handleDelete = async () => {
    if (!app) return
    setBusy('delete')
    try {
      await api.deleteApp(app.key)
      pushToast('success', `${app.name} deleted.`)
      // Plan §6: in mock mode a destructive action never claims a production
      // change — the mock adapter only mutates local mock state.
      if (isMockMode) pushToast('info', 'Mock: no real change was made — only the local mock data changed.')
      navigate('/apps')
    } catch (e) {
      pushToast('error', userMessage(e))
    } finally {
      setBusy(null)
      setDeleteOpen(false)
    }
  }

  if (loading) {
    return (
      <div className="page">
        <Skeleton lines={8} />
      </div>
    )
  }

  if (error || !app) {
    return (
      <div className="page">
        <div className="page__header">
          <div>
            <h1>Application details</h1>
            <p>{error?.status === 404 ? 'This app does not exist.' : 'Could not load this app.'}</p>
          </div>
          <MockBadge />
        </div>
        <ErrorState
          message={error ? userMessage(error) : 'App not found.'}
          requestId={error?.requestId}
          onRetry={() => {
            setLoading(true)
            void load()
          }}
        />
        <div>
          <Link className="btn btn--outline btn--sm" to="/apps">
            <ArrowLeft size={14} aria-hidden="true" /> Back to Applications
          </Link>
        </div>
      </div>
    )
  }

  const screenshots = [app.screenshot1, app.screenshot2, app.screenshot3, app.screenshot4, app.screenshot5].filter(
    (s): s is string => Boolean(s),
  )
  const reviewCount = app.reviews?.length ?? app.rating.count ?? 0

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <Link to="/apps" style={{ fontSize: 13 }}>
            ← Back to Applications
          </Link>
          <h1 style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 6 }}>
            <AppIcon app={app} size={40} />
            {app.name}
          </h1>
          <p>
            <AppBadges app={app} />
          </p>
        </div>
        <MockBadge />
      </div>

      <div className="toolbar">
        {canWrite ? (
          <>
            <Link className="btn btn--primary btn--md" to={`/apps/${app.key}/edit`}>
              <Pencil size={15} aria-hidden="true" /> Edit
            </Link>
            <Button
              variant="outline"
              onClick={() => void toggleFlag('publish')}
              loading={busy === 'publish'}
              icon={app.published ? <EyeOff size={15} /> : <Eye size={15} />}
            >
              {app.published ? 'Unpublish' : 'Publish'}
            </Button>
            <Button
              variant="outline"
              onClick={() => void toggleFlag('feature')}
              loading={busy === 'feature'}
              icon={<Star size={15} />}
            >
              {app.featured ? 'Unfeature' : 'Feature'}
            </Button>
          </>
        ) : (
          <CapabilityNote capability="apps:write">Edit, publish and feature need it.</CapabilityNote>
        )}
        {canDelete ? (
          <Button variant="danger" onClick={() => setDeleteOpen(true)} icon={<Trash2 size={15} />}>
            Delete
          </Button>
        ) : (
          <CapabilityNote capability="apps:delete">Deleting needs it.</CapabilityNote>
        )}
      </div>

      <div className="grid-2">
        <Card title="Details">
          <dl className="detail-grid">
            <div>
              <dt>Package name</dt>
              <dd>{app.packageName ?? '—'}</dd>
            </div>
            <div>
              <dt>Version</dt>
              <dd>
                {app.versionName ?? '—'} (code {app.versionCode ?? '—'})
              </dd>
            </div>
            <div>
              <dt>Category</dt>
              <dd>{app.category}</dd>
            </div>
            <div>
              <dt>Type</dt>
              <dd>{app.type === 'game' ? 'Game' : 'App'}</dd>
            </div>
            <div>
              <dt>Public slug</dt>
              <dd>{app.slug}</dd>
            </div>
            <div>
              <dt>Developer</dt>
              <dd>{app.developerName ?? '—'}</dd>
            </div>
            <div>
              <dt>File size</dt>
              <dd>{app.fileSize ?? '—'}</dd>
            </div>
            <div>
              <dt>Min Android</dt>
              <dd>{app.minAndroid ?? '—'}</dd>
            </div>
            <div>
              <dt>Download type</dt>
              <dd>{app.downloadType ?? '—'}</dd>
            </div>
            <div>
              <dt>Downloads</dt>
              <dd>{formatNumber(app.downloads)}</dd>
            </div>
            <div>
              <dt>Rating</dt>
              <dd>{formatRating(app.rating.average, app.rating.count)}</dd>
            </div>
            <div>
              <dt>Created</dt>
              <dd>{formatDateTime(app.createdAt)}</dd>
            </div>
            <div>
              <dt>Last updated</dt>
              <dd>{formatDateTime(app.updatedAt)}</dd>
            </div>
          </dl>
          {app.changelog && (
            <div style={{ marginTop: 16 }}>
              <h3 style={{ fontSize: 13, marginBottom: 6 }}>Changelog</h3>
              <p style={{ fontSize: 13.5, whiteSpace: 'pre-wrap' }}>{app.changelog}</p>
            </div>
          )}
        </Card>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <Card title="Description">
            <p style={{ fontSize: 13.5, whiteSpace: 'pre-wrap' }}>{app.description}</p>
          </Card>

          <Card title="APK download">
            <dl className="detail-grid">
              <div>
                <dt>APK URL</dt>
                <dd>
                  <a href={app.link} target="_blank" rel="noreferrer">
                    {app.link}
                  </a>
                </dd>
              </div>
              <div>
                <dt>Download allowed</dt>
                <dd>
                  {app.downloadAllowed === false ? (
                    <>No — {app.downloadBlockReason ?? 'blocked by the backend allowlist.'}</>
                  ) : (
                    'Yes'
                  )}
                </dd>
              </div>
            </dl>
            <p style={{ fontSize: 12.5, color: 'var(--text-dim)', marginTop: 10 }}>
              <Download size={13} aria-hidden="true" /> Downloads are counted by the backend on
              click (D1) — the panel never increments the counter itself.
            </p>
          </Card>
        </div>
      </div>

      <Card title="Images" subtitle="Main image and screenshots from the app record.">
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          {app.imageUrl && (
            <a href={app.imageUrl} target="_blank" rel="noreferrer">
              <img
                src={app.imageUrl}
                alt={`${app.name} main image`}
                style={{ width: 120, height: 120, objectFit: 'cover', borderRadius: 8 }}
              />
            </a>
          )}
          {screenshots.map((src, i) => (
            <a key={src} href={src} target="_blank" rel="noreferrer">
              <img
                src={src}
                alt={`${app.name} screenshot ${i + 1}`}
                style={{ width: 120, height: 120, objectFit: 'cover', borderRadius: 8 }}
              />
            </a>
          ))}
          {!app.imageUrl && screenshots.length === 0 && <p style={{ fontSize: 13.5 }}>No images.</p>}
        </div>
      </Card>

      <Card
        title={`Reviews (${formatNumber(reviewCount)})`}
        subtitle="Reviews attached to this app (G2c detail includes them)."
      >
        {app.reviews && app.reviews.length > 0 ? (
          <div>
            {app.reviews.map((r) => (
              <div key={r.reviewId} className="list-row">
                <div>
                  <div style={{ fontWeight: 600, fontSize: 13.5 }}>
                    {'★'.repeat(r.rating)}
                    {'☆'.repeat(Math.max(0, 5 - r.rating))} {r.userName ?? 'Anonymous'}
                  </div>
                  <div style={{ fontSize: 13.5 }}>{r.comment}</div>
                </div>
                <span style={{ fontSize: 12.5, color: 'var(--text-dim)', whiteSpace: 'nowrap' }}>
                  {formatDate(r.date)}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState title="No reviews yet" description="This app has no reviews." />
        )}
      </Card>

      {deleteOpen && (
        <DeleteAppDialog app={app} loading={busy === 'delete'} onConfirm={() => void handleDelete()} onCancel={() => setDeleteOpen(false)} />
      )}
    </div>
  )
}
