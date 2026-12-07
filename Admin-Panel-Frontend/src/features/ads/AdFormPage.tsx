import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { api } from '../../api'
import { AD_SLOTS } from '../../config'
import { ApiError, userMessage } from '../../lib/errors'
import { validateMaxLength, validateRequired } from '../../lib/validation'
import { useToast } from '../../state/toast'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Field, Input, Textarea } from '../../components/ui/Field'
import { ErrorState, InfoNote, Skeleton } from '../../components/ui/States'
import type { AdAdmin } from '../../api/types'

const MAX_CODE_LENGTH = 20000

interface AdFormState {
  name: string
  code: string
  placements: string[]
  enabled: boolean
}

/** Create / edit an ad (G6b create, G6c update).
 *  There is no single-ad GET in the backend, so edit mode loads the ad from
 *  the G6a list (200-item cap, M-3). G6b requires an Idempotency-Key — the
 *  client sends a fresh UUID per create (see src/api/client.ts). */
export function AdFormPage() {
  const { key } = useParams<{ key: string }>()
  const isEdit = Boolean(key)
  const navigate = useNavigate()
  const { pushToast } = useToast()

  const [loading, setLoading] = useState(isEdit)
  const [loadError, setLoadError] = useState('')
  const [form, setForm] = useState<AdFormState>({ name: '', code: '', placements: [], enabled: true })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!key) return
    let cancelled = false
    void (async () => {
      try {
        const list = await api.listAds({ limit: 200 })
        const ad: AdAdmin | undefined = list.items.find((a) => a.key === key)
        if (cancelled) return
        if (!ad) {
          setLoadError('Ad not found. It may have been deleted.')
          setLoading(false)
          return
        }
        setForm({ name: ad.name, code: ad.code, placements: ad.placements, enabled: ad.enabled })
        setLoading(false)
      } catch (err) {
        if (!cancelled) {
          setLoadError(userMessage(err))
          setLoading(false)
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [key])

  function validate(state: AdFormState): Record<string, string> {
    const errs: Record<string, string> = {}
    const nameErr = validateRequired(state.name, 'Name', 200)
    if (nameErr) errs.name = nameErr
    const codeRequired = validateRequired(state.code, 'Ad code', MAX_CODE_LENGTH)
    if (codeRequired) errs.code = codeRequired
    const codeLen = validateMaxLength(state.code, 'Ad code', MAX_CODE_LENGTH)
    if (codeLen) errs.code = codeLen
    if (state.placements.length === 0) errs.placements = 'Choose at least one placement slot.'
    return errs
  }

  function togglePlacement(slot: string) {
    setForm((f) => ({
      ...f,
      placements: f.placements.includes(slot)
        ? f.placements.filter((s) => s !== slot)
        : [...f.placements, slot],
    }))
    setErrors((e) => ({ ...e, placements: '' }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const errs = validate(form)
    setErrors(errs)
    setFormError('')
    if (Object.values(errs).some(Boolean)) return
    setSaving(true)
    try {
      if (isEdit && key) {
        await api.updateAd(key, {
          name: form.name.trim(),
          code: form.code,
          placements: form.placements,
          enabled: form.enabled,
        })
        pushToast('success', `Ad "${form.name.trim()}" updated.`)
      } else {
        await api.createAd({
          name: form.name.trim(),
          code: form.code,
          placements: form.placements,
          enabled: form.enabled,
        })
        pushToast('success', `Ad "${form.name.trim()}" created.`)
      }
      navigate('/ads')
    } catch (err) {
      if (err instanceof ApiError && err.fields.length > 0) {
        const mapped: Record<string, string> = {}
        for (const f of err.fields) mapped[f.field] = `${f.field}: ${f.rule}`
        setErrors(mapped)
      }
      if (err instanceof ApiError && err.code === 'idempotency-conflict') {
        setFormError(
          'This ad was already submitted with different data (idempotency conflict). Change the name or code and try again — re-creating an ad with the same name and same-length code can collide (audit L-6).',
        )
      } else {
        setFormError(userMessage(err))
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1>{isEdit ? 'Edit advertisement' : 'New advertisement'}</h1>
          <p>{isEdit ? 'Update the ad name, code, placements, or status (G6c).' : 'Create an ad for the storefront slots (G6b).'}</p>
        </div>
      </div>

      {loading && <Skeleton lines={5} />}
      {!loading && loadError && <ErrorState message={loadError} onRetry={() => navigate('/ads')} />}

      {!loading && !loadError && (
        <Card>
          <form onSubmit={(e) => void handleSubmit(e)} noValidate>
            <Field label="Name" htmlFor="ad-name" required error={errors.name}>
              <Input
                id="ad-name"
                value={form.name}
                maxLength={200}
                placeholder="e.g. Social Bar (effectivecpmnetwork)"
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                error={Boolean(errors.name)}
              />
            </Field>

            <Field
              label="Ad code"
              htmlFor="ad-code"
              required
              hint="The raw ad-network script (public script URL). Shown as text only in the panel — never executed here. Max 20,000 characters."
              error={errors.code}
            >
              <Textarea
                id="ad-code"
                value={form.code}
                rows={6}
                placeholder='<script src="https://…effectivecpmnetwork.com/….js"></script>'
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
                error={Boolean(errors.code)}
              />
              <p className="field__hint" aria-live="polite">
                {form.code.length.toLocaleString()} / 20,000 characters
              </p>
            </Field>

            <Field
              label="Placements"
              htmlFor="ad-slot-home_top"
              required
              hint="At least one of the 7 storefront slots."
              error={errors.placements}
            >
              <div>
                {AD_SLOTS.map((slot) => (
                  <label key={slot} className="checkbox-row" htmlFor={`ad-slot-${slot}`}>
                    <input
                      id={`ad-slot-${slot}`}
                      type="checkbox"
                      checked={form.placements.includes(slot)}
                      onChange={() => togglePlacement(slot)}
                    />
                    <span>
                      <code>{slot}</code>
                    </span>
                  </label>
                ))}
              </div>
            </Field>

            <div className="field">
              <label className="checkbox-row" htmlFor="ad-enabled">
                <input
                  id="ad-enabled"
                  type="checkbox"
                  checked={form.enabled}
                  onChange={(e) => setForm((f) => ({ ...f, enabled: e.target.checked }))}
                />
                <span>
                  Enabled
                  <small>Disabled ads are stored but never shown in a slot.</small>
                </span>
              </label>
            </div>

            <InfoNote>
              No scheduling or expiry is supported — the backend has no scheduling endpoints.
              {!isEdit &&
                ' A fresh idempotency key is sent with this create; re-creating an ad with the same name and same-length code may return a 409 (audit L-6).'}
            </InfoNote>

            {formError && (
              <div style={{ marginTop: 12 }}>
                <ErrorState message={formError} />
              </div>
            )}

            <div className="form-actions">
              <Button variant="ghost" type="button" onClick={() => navigate('/ads')}>
                Cancel
              </Button>
              <Button variant="primary" type="submit" loading={saving}>
                {isEdit ? 'Save changes' : 'Create ad'}
              </Button>
            </div>
          </form>
        </Card>
      )}
    </div>
  )
}
