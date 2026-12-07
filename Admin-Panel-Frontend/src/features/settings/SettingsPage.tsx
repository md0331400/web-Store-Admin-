import { useCallback, useEffect, useState } from 'react'
import { Download, RefreshCw, Trash2 } from 'lucide-react'
import { api, isMockMode } from '../../api'
import { ApiError, userMessage } from '../../lib/errors'
import { formatDateTime, formatNumber } from '../../lib/format'
import { validateImageUrl, validateRequired } from '../../lib/validation'
import { useToast } from '../../state/toast'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Field, Input, Select } from '../../components/ui/Field'
import { ConfirmDialog } from '../../components/ui/Modal'
import { Badge, EmptyState, ErrorState, InfoNote, MockBadge, Skeleton } from '../../components/ui/States'
import type { SettingsAdmin } from '../../api/types'

/** Store settings (G7a read, G7b update, G7c legacy APK-link cleanup),
 *  ads-max-per-slot (G6f), and the G11 export card.
 *  Only `websiteName` (≤60 chars) and `logoUrl` are writable via G7b — every
 *  other setting is shown read-only. There is NO apkDownloadLink setter in
 *  the backend (G7c only deletes it), so no "set APK link" control exists.
 *  G7c here is the contract's cleanup-legacy-apk-link operation, not a
 *  settings-read variant. */
export function SettingsPage() {
  const { pushToast } = useToast()
  const [settings, setSettings] = useState<SettingsAdmin | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [error, setError] = useState('')
  const [requestId, setRequestId] = useState<string | undefined>(undefined)

  const [websiteName, setWebsiteName] = useState('')
  const [logoUrl, setLogoUrl] = useState('')
  const [formErrors, setFormErrors] = useState<Record<string, string>>({})
  const [saving, setSaving] = useState(false)

  const [maxPerSlot, setMaxPerSlot] = useState('2')
  const [savingMax, setSavingMax] = useState(false)

  const [confirmCleanup, setConfirmCleanup] = useState(false)
  const [cleaning, setCleaning] = useState(false)

  const [exporting, setExporting] = useState(false)
  const [lastExport, setLastExport] = useState<string | null>(null)

  const load = useCallback(async () => {
    setStatus('loading')
    setError('')
    try {
      const data = await api.getSettings()
      setSettings(data)
      setWebsiteName(data.websiteName ?? '')
      setLogoUrl(data.logoUrl ?? '')
      setMaxPerSlot(String(data.adsMaxPerSlot ?? 2))
      setStatus('ready')
    } catch (err) {
      setError(userMessage(err))
      setRequestId(err instanceof ApiError ? err.requestId : undefined)
      setStatus('error')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault()
    const errs: Record<string, string> = {}
    const nameErr = validateRequired(websiteName, 'Website name', 60)
    if (nameErr) errs.websiteName = nameErr
    const logoErr = validateImageUrl(logoUrl)
    if (logoErr) errs.logoUrl = logoErr
    setFormErrors(errs)
    if (Object.values(errs).some(Boolean)) return
    setSaving(true)
    try {
      const patch: { websiteName?: string; logoUrl?: string } = {}
      if (websiteName.trim() !== (settings?.websiteName ?? '')) patch.websiteName = websiteName.trim()
      if (logoUrl.trim() !== (settings?.logoUrl ?? '')) patch.logoUrl = logoUrl.trim()
      if (Object.keys(patch).length === 0) {
        pushToast('info', 'Nothing changed.')
        return
      }
      const res = await api.updateSettings(patch)
      setSettings(res.settings)
      pushToast('success', `Settings saved (changed: ${res.changed.join(', ') || 'none'}).`)
    } catch (err) {
      if (err instanceof ApiError && err.fields.length > 0) {
        const mapped: Record<string, string> = {}
        for (const f of err.fields) mapped[f.field] = `${f.field}: ${f.rule}`
        setFormErrors(mapped)
      } else {
        pushToast('error', userMessage(err))
      }
    } finally {
      setSaving(false)
    }
  }

  async function handleSaveMaxPerSlot() {
    const value = Number(maxPerSlot)
    if (!Number.isInteger(value) || value < 1 || value > 3) {
      pushToast('error', 'Ads per slot must be 1, 2, or 3.')
      return
    }
    setSavingMax(true)
    try {
      const res = await api.setAdsMaxPerSlot(value)
      setSettings((s) => (s ? { ...s, adsMaxPerSlot: res.adsMaxPerSlot } : s))
      pushToast('success', `Ads per slot set to ${res.adsMaxPerSlot}.`)
    } catch (err) {
      pushToast('error', userMessage(err))
    } finally {
      setSavingMax(false)
    }
  }

  async function handleCleanup() {
    setCleaning(true)
    try {
      const res = await api.cleanupLegacyApkLink()
      pushToast(
        'success',
        res.removed ? 'Legacy APK download link removed.' : 'No legacy APK download link was stored.',
      )
      setConfirmCleanup(false)
      await load()
    } catch (err) {
      pushToast('error', userMessage(err))
    } finally {
      setCleaning(false)
    }
  }

  async function handleExport() {
    setExporting(true)
    try {
      const { filename, blob } = await api.downloadExport()
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      setLastExport(new Date().toISOString())
      pushToast('success', `Export downloaded: ${filename}`)
    } catch (err) {
      pushToast('error', userMessage(err))
    } finally {
      setExporting(false)
    }
  }

  const logoPreviewValid = logoUrl.trim().length > 0 && !validateImageUrl(logoUrl)

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1>Store Settings</h1>
          <p>Storefront settings (G7), ads per slot (G6f), and data export (G11).</p>
        </div>
        <div className="toolbar">
          {isMockMode && <MockBadge />}
          <Button variant="outline" size="sm" icon={<RefreshCw size={14} />} onClick={() => void load()}>
            Refresh
          </Button>
        </div>
      </div>

      {status === 'loading' && <Skeleton lines={6} />}
      {status === 'error' && <ErrorState message={error} requestId={requestId} onRetry={() => void load()} />}

      {status === 'ready' && settings && (
        <>
          <Card title="Storefront" subtitle="Only websiteName and logoUrl are editable — the backend accepts no other setting fields (G7b).">
            <form onSubmit={(e) => void handleSaveSettings(e)} noValidate>
              <Field
                label="Website name"
                htmlFor="settings-website-name"
                required
                hint="Shown on the storefront. Max 60 characters."
                error={formErrors.websiteName}
              >
                <Input
                  id="settings-website-name"
                  value={websiteName}
                  maxLength={60}
                  onChange={(e) => setWebsiteName(e.target.value)}
                  error={Boolean(formErrors.websiteName)}
                />
              </Field>
              <Field
                label="Logo URL"
                htmlFor="settings-logo-url"
                hint="Image-host allowlist only (e.g. cdn.phototourl.com, github.com, i.imgur.com). Empty removes the logo."
                error={formErrors.logoUrl}
              >
                <Input
                  id="settings-logo-url"
                  type="url"
                  value={logoUrl}
                  placeholder="https://…"
                  onChange={(e) => setLogoUrl(e.target.value)}
                  error={Boolean(formErrors.logoUrl)}
                />
              </Field>
              {logoPreviewValid && (
                <div style={{ marginBottom: 14 }}>
                  <img src={logoUrl.trim()} alt="Logo preview" style={{ maxHeight: 64, maxWidth: 240, objectFit: 'contain' }} />
                </div>
              )}
              <div className="form-actions">
                <Button variant="primary" type="submit" loading={saving}>
                  Save settings
                </Button>
              </div>
            </form>
            <div className="kv-list" style={{ marginTop: 16 }}>
              <div className="kv-list__row">
                <span>Ads initialized</span>
                <strong>{settings.adsInitialized ? <Badge tone="success">Yes</Badge> : <Badge tone="muted">No</Badge>}</strong>
              </div>
              <div className="kv-list__row">
                <span>Ads max per slot</span>
                <strong>{formatNumber(settings.adsMaxPerSlot)}</strong>
              </div>
              <div className="kv-list__row">
                <span>Legacy APK download link</span>
                <strong>{settings.apkDownloadLink ? 'Stored (legacy)' : 'Not stored'}</strong>
              </div>
            </div>
          </Card>

          <Card title="Ads per slot" subtitle="G6f — how many ads the storefront shows in each slot (1–3).">
            <div className="toolbar">
              <Select aria-label="Ads per slot" value={maxPerSlot} onChange={(e) => setMaxPerSlot(e.target.value)}>
                <option value="1">1 ad per slot</option>
                <option value="2">2 ads per slot</option>
                <option value="3">3 ads per slot</option>
              </Select>
              <Button variant="secondary" loading={savingMax} onClick={() => void handleSaveMaxPerSlot()}>
                Save ads per slot
              </Button>
            </div>
          </Card>

          <Card title="Legacy APK download link" subtitle="G7c — cleanup only. There is no APK-download-link setter in the backend.">
            {settings.apkDownloadLink ? (
              <>
                <p style={{ fontSize: 13.5, color: 'var(--text-dim)' }}>
                  A legacy <code>settings.apkDownloadLink</code> value is stored: <code>{settings.apkDownloadLink}</code>.
                  G7c removes it. The storefront never uses it — downloads resolve through the backend (D1).
                </p>
                <div className="form-actions" style={{ justifyContent: 'flex-start' }}>
                  <Button variant="danger" icon={<Trash2 size={14} />} onClick={() => setConfirmCleanup(true)}>
                    Remove legacy APK link
                  </Button>
                </div>
              </>
            ) : (
              <EmptyState
                title="No legacy APK link stored"
                description="Nothing to clean up. The backend offers no way to set an APK download link — do not add a control for one."
              />
            )}
            <div style={{ marginTop: 12 }}>
              <InfoNote>
                No APK download-link setter exists in the API. If the store ever needs one, it is new
                backend work — the panel must not invent the field (closed schemas answer 422).
              </InfoNote>
            </div>
          </Card>

          <Card
            title="Data export (G11)"
            subtitle="Secondary snapshot — NOT a restore point."
            actions={
              <Button variant="primary" icon={<Download size={14} />} loading={exporting} onClick={() => void handleExport()}>
                Download export
              </Button>
            }
          >
            <p style={{ fontSize: 13.5, color: 'var(--text-dim)' }}>
              Downloads <code>sayem-backup-&lt;date&gt;.json</code> (schema v3): apps, users (passwords
              stripped), settings (APK link stripped), ads, reports, analytics, adStats, visitors,
              admins (passwords stripped), adminActivity, and auditLog.
            </p>
            <div style={{ marginTop: 12 }}>
              <InfoNote>
                This export excludes <code>credentials</code>, <code>adminTotp</code>,{' '}
                <code>adminSessions</code>, <code>adminChallenges</code>, <code>rateLimits</code>, and
                idempotency nodes, so it cannot restore logins or TOTP enrollments. The true restore
                point is the Firebase Console full RTDB export. Keep this file private — it contains
                user data.
              </InfoNote>
            </div>
            {lastExport && (
              <p style={{ fontSize: 12.5, color: 'var(--text-dim)', marginTop: 12 }}>
                Last export downloaded: {formatDateTime(lastExport)}
              </p>
            )}
          </Card>
        </>
      )}

      {confirmCleanup && (
        <ConfirmDialog
          title="Remove legacy APK link"
          message={
            <>
              <span>
                Remove the legacy <code>settings.apkDownloadLink</code> value? The storefront does not
                use it, and the removal cannot be undone — the old value is not kept anywhere.
              </span>
              <span>Downloads keep working through the backend download resolver (D1).</span>
            </>
          }
          confirmLabel="Remove link"
          requireText="DELETE"
          requireHint='Type "DELETE" to confirm'
          loading={cleaning}
          onConfirm={() => void handleCleanup()}
          onCancel={() => setConfirmCleanup(false)}
        />
      )}
    </div>
  )
}
