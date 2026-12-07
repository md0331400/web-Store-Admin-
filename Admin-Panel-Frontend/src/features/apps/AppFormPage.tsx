// Application form — /apps/new (create, G2b) and /apps/:key/edit (G2d).
// One page, two modes. Required: name, packageName, versionCode, versionName
// (the wiped database has no legacy records without these — audit M-13),
// category, description, icon, image URL, APK URL.
// - Create (G2b) sends the full 19-field AppWriteBody; the client already
//   attaches a fresh Idempotency-Key per create (api/admin.ts).
// - Edit (G2d) PATCHes only the fields that changed and NEVER submits a
//   `downloads` field — the backend rejects it with 422. Downloads, reviews
//   and createdAt are preserved by the backend.
// - No APK upload exists: the APK field is a GitHub-hosted URL only, with the
//   host allowlist mirrored in validation and a note that file upload needs a
//   future backend capability.
// - Editing name / category / packageName changes the public slug (R-11):
//   the form warns and asks for confirmation before saving.
// - No duplicate packageName guard exists server-side (L-5): the form checks
//   the loaded list and blocks a duplicate package name; a duplicate name
//   only warns (the slug may collide).

import { useCallback, useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { api } from '../../api'
import { APP_CATEGORIES } from '../../config'
import { ApiError, userMessage } from '../../lib/errors'
import {
  validateApkUrl,
  validateImageUrl,
  validateMaxLength,
  validatePackageName,
  validateRequired,
  validateVersionCode,
  validateVersionName,
} from '../../lib/validation'
import { formatDate, formatNumber } from '../../lib/format'
import type { AppAdmin, AppWriteBody } from '../../api/types'
import { useAuth } from '../../state/auth'
import { useToast } from '../../state/toast'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Field, Input, Select, Textarea } from '../../components/ui/Field'
import { ConfirmDialog } from '../../components/ui/Modal'
import { CapabilityNote, ErrorState, InfoNote, MockBadge, Skeleton } from '../../components/ui/States'

type ScreenshotKey = 'screenshot1' | 'screenshot2' | 'screenshot3' | 'screenshot4' | 'screenshot5'

interface FormValues {
  name: string
  category: string
  description: string
  link: string
  icon: string
  imageUrl: string
  packageName: string
  versionCode: string
  versionName: string
  developerName: string
  fileSize: string
  minAndroid: string
  changelog: string
  published: boolean
  featured: boolean
  screenshot1: string
  screenshot2: string
  screenshot3: string
  screenshot4: string
  screenshot5: string
}

const EMPTY_VALUES: FormValues = {
  name: '',
  category: '',
  description: '',
  link: '',
  icon: '',
  imageUrl: '',
  packageName: '',
  versionCode: '',
  versionName: '',
  developerName: 'Ami Sayem',
  fileSize: '',
  minAndroid: '',
  changelog: '',
  published: true,
  featured: false,
  screenshot1: '',
  screenshot2: '',
  screenshot3: '',
  screenshot4: '',
  screenshot5: '',
}

const SCREENSHOT_KEYS: ScreenshotKey[] = [
  'screenshot1',
  'screenshot2',
  'screenshot3',
  'screenshot4',
  'screenshot5',
]

function toFormValues(app: AppAdmin): FormValues {
  return {
    name: app.name,
    category: app.category,
    description: app.description,
    link: app.link,
    icon: app.icon ?? '',
    imageUrl: app.imageUrl ?? '',
    packageName: app.packageName ?? '',
    versionCode: app.versionCode !== undefined ? String(app.versionCode) : '',
    versionName: app.versionName ?? '',
    developerName: app.developerName ?? '',
    fileSize: app.fileSize ?? '',
    minAndroid: app.minAndroid ?? '',
    changelog: app.changelog ?? '',
    published: app.published,
    featured: app.featured,
    screenshot1: app.screenshot1 ?? '',
    screenshot2: app.screenshot2 ?? '',
    screenshot3: app.screenshot3 ?? '',
    screenshot4: app.screenshot4 ?? '',
    screenshot5: app.screenshot5 ?? '',
  }
}

function validate(
  v: FormValues,
  others: AppAdmin[],
): Record<string, string> {
  const errors: Record<string, string> = {}
  const put = (field: string, err: string | null) => {
    if (err) errors[field] = err
  }

  put('name', validateRequired(v.name, 'Name'))
  put('category', !v.category ? 'Category is required.' : null)
  put('description', validateRequired(v.description, 'Description', 2000))
  put('link', validateApkUrl(v.link))
  put('icon', validateRequired(v.icon, 'Icon', 200))
  // Icon may be an emoji (legacy records) or an image URL — only URL-shaped
  // values go through the image-host allowlist.
  if (v.icon.trim() && /^https?:\/\//i.test(v.icon.trim())) {
    put('icon', validateImageUrl(v.icon))
  }
  put('imageUrl', validateRequired(v.imageUrl, 'Image URL', 500) ?? validateImageUrl(v.imageUrl))
  put('packageName', validatePackageName(v.packageName))
  put('versionCode', validateVersionCode(v.versionCode))
  put('versionName', validateVersionName(v.versionName))
  put('developerName', validateMaxLength(v.developerName, 'Developer name', 200))
  put('fileSize', validateMaxLength(v.fileSize, 'File size', 50))
  put('minAndroid', validateMaxLength(v.minAndroid, 'Min Android', 50))
  put('changelog', validateMaxLength(v.changelog, 'Changelog', 5000))
  for (const k of SCREENSHOT_KEYS) put(k, validateImageUrl(v[k]))

  // No server-side duplicate guard (L-5) — block a duplicate package name
  // here; the backend 409s on it as well.
  if (!errors.packageName && v.packageName.trim()) {
    const dup = others.find((a) => a.packageName === v.packageName.trim())
    if (dup) errors.packageName = 'An app with this package name already exists.'
  }
  return errors
}

function buildCreateBody(v: FormValues): AppWriteBody {
  const body: AppWriteBody = {
    name: v.name.trim(),
    category: v.category,
    description: v.description.trim(),
    link: v.link.trim(),
    icon: v.icon.trim(),
    imageUrl: v.imageUrl.trim(),
    packageName: v.packageName.trim(),
    versionCode: Number(v.versionCode),
    versionName: v.versionName.trim(),
    published: v.published,
    featured: v.featured,
    downloadType: 'direct',
  }
  if (v.developerName.trim()) body.developerName = v.developerName.trim()
  if (v.fileSize.trim()) body.fileSize = v.fileSize.trim()
  if (v.minAndroid.trim()) body.minAndroid = v.minAndroid.trim()
  if (v.changelog.trim()) body.changelog = v.changelog.trim()
  for (const k of SCREENSHOT_KEYS) {
    if (v[k].trim()) body[k] = v[k].trim()
  }
  return body
}

/** Edit patch: only the fields the form changed. `downloads` is never here. */
function buildEditPatch(v: FormValues, original: AppAdmin): Partial<AppWriteBody> {
  const patch: Partial<AppWriteBody> = {}
  const str = (key: keyof AppWriteBody, value: string) => {
    const orig = original[key]
    if (value.trim() !== String(orig ?? '').trim()) patch[key] = value.trim() as never
  }
  str('name', v.name)
  str('category', v.category)
  str('description', v.description)
  str('link', v.link)
  str('icon', v.icon)
  str('imageUrl', v.imageUrl)
  str('packageName', v.packageName)
  str('versionName', v.versionName)
  str('developerName', v.developerName)
  str('fileSize', v.fileSize)
  str('minAndroid', v.minAndroid)
  str('changelog', v.changelog)
  for (const k of SCREENSHOT_KEYS) {
    const orig = original[k] ?? ''
    if (v[k].trim() !== orig.trim()) patch[k] = v[k].trim() || undefined
  }
  const versionCode = Number(v.versionCode)
  if (versionCode !== original.versionCode) patch.versionCode = versionCode
  if (v.published !== original.published) patch.published = v.published
  if (v.featured !== original.featured) patch.featured = v.featured
  return patch
}

export function AppFormPage() {
  const { key } = useParams()
  const isEdit = Boolean(key)
  const navigate = useNavigate()
  const { hasCapability } = useAuth()
  const { pushToast } = useToast()
  const canWrite = hasCapability('apps:write')

  const [original, setOriginal] = useState<AppAdmin | null>(null)
  const [allApps, setAllApps] = useState<AppAdmin[]>([])
  const [values, setValues] = useState<FormValues>(EMPTY_VALUES)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [loading, setLoading] = useState(isEdit)
  const [loadError, setLoadError] = useState<ApiError | null>(null)
  const [saving, setSaving] = useState(false)
  const [slugConfirmOpen, setSlugConfirmOpen] = useState(false)

  const load = useCallback(async () => {
    setLoadError(null)
    try {
      // Full list (limit 200) powers the duplicate checks (L-5).
      const list = await api.listApps({ limit: 200, sort: 'name' })
      const items = list.items
      setAllApps(items)
      if (key) {
        const app = await api.getApp(key)
        setOriginal(app)
        setValues(toFormValues(app))
      }
    } catch (e) {
      setLoadError(e instanceof ApiError ? e : new ApiError(0, 'unknown', userMessage(e)))
    } finally {
      setLoading(false)
    }
  }, [key])

  useEffect(() => {
    void load()
  }, [load])

  const others = useMemo(
    () => allApps.filter((a) => a.key !== (original?.key ?? '')),
    [allApps, original],
  )

  const nameTaken = useMemo(() => {
    const name = values.name.trim().toLowerCase()
    return name !== '' && others.some((a) => a.name.toLowerCase() === name)
  }, [values.name, others])

  const slugAffectingChange =
    original !== null &&
    (values.name.trim() !== original.name ||
      values.category !== original.category ||
      values.packageName.trim() !== (original.packageName ?? ''))

  const set = <K extends keyof FormValues>(field: K, value: FormValues[K]) => {
    setValues((v) => ({ ...v, [field]: value }))
    setErrors((e) => {
      if (!(field in e)) return e
      const next = { ...e }
      delete next[field]
      return next
    })
  }

  const doSave = async () => {
    setSaving(true)
    setFormError(null)
    try {
      if (isEdit && original) {
        const patch = buildEditPatch(values, original)
        if (Object.keys(patch).length === 0) {
          pushToast('info', 'No changes to save.')
          navigate(`/apps/${original.key}`)
          return
        }
        const updated = await api.updateApp(original.key, patch)
        pushToast('success', `${updated.name} updated. Downloads, reviews and created date were preserved.`)
        navigate(`/apps/${updated.key}`)
      } else {
        const created = await api.createApp(buildCreateBody(values))
        pushToast('success', `${created.name} created.`)
        navigate(`/apps/${created.key}`)
      }
    } catch (e) {
      if (e instanceof ApiError && e.fields.length > 0) {
        const mapped: Record<string, string> = {}
        for (const f of e.fields) mapped[f.field] = f.rule ? `${f.field}: ${f.rule}` : 'Invalid value.'
        setErrors(mapped)
        setFormError(userMessage(e))
      } else {
        setFormError(userMessage(e))
        pushToast('error', userMessage(e))
      }
    } finally {
      setSaving(false)
    }
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault()
    const errs = validate(values, others)
    setErrors(errs)
    if (Object.keys(errs).length > 0) {
      setFormError('Some fields are invalid. Check the highlighted fields.')
      return
    }
    setFormError(null)
    // Slug-affecting edits (R-11) need an explicit confirmation first.
    if (isEdit && slugAffectingChange) {
      setSlugConfirmOpen(true)
      return
    }
    void doSave()
  }

  if (loading) {
    return (
      <div className="page">
        <Skeleton lines={10} />
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="page">
        <div className="page__header">
          <div>
            <h1>{isEdit ? 'Edit application' : 'New application'}</h1>
            <p>Could not load the form data.</p>
          </div>
          <MockBadge />
        </div>
        <ErrorState
          message={userMessage(loadError)}
          requestId={loadError.requestId}
          onRetry={() => {
            setLoading(true)
            void load()
          }}
        />
        <div>
          <Link className="btn btn--outline btn--sm" to="/apps">
            Back to Applications
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1>{isEdit ? `Edit ${original?.name ?? 'application'}` : 'New application'}</h1>
          <p>
            {isEdit
              ? 'Edits never reset downloads, reviews or the created date — there is no delete-and-recreate path.'
              : 'Creates an app with G2b. The client sends a fresh Idempotency-Key with the request.'}
          </p>
        </div>
        <MockBadge />
      </div>

      {!canWrite && (
        <CapabilityNote capability="apps:write">
          You can view this form, but saving needs the capability.
        </CapabilityNote>
      )}

      {isEdit && original && (
        <InfoNote>
          Editing preserves downloads ({formatNumber(original.downloads)}), reviews (
          {formatNumber(original.rating.count)}) and the created date ({formatDate(original.createdAt)}
          ). Current public slug: <code>{original.slug}</code>. The form never submits a downloads
          field.
        </InfoNote>
      )}

      {isEdit && slugAffectingChange && (
        <InfoNote>
          Warning: changing the name, category or package name changes the public slug / URL — old
          links to this app will break. You will be asked to confirm before saving.
        </InfoNote>
      )}

      <form onSubmit={handleSubmit} noValidate>
        <Card title="App details">
          <div className="form-row">
            <Field label="Name" htmlFor="app-name" required error={errors.name}>
              <Input
                id="app-name"
                value={values.name}
                onChange={(e) => set('name', e.target.value)}
                error={Boolean(errors.name)}
                placeholder="Kotha Bolbo"
                maxLength={200}
              />
            </Field>
            <Field label="Category" htmlFor="app-category" required error={errors.category}>
              <Select
                id="app-category"
                value={values.category}
                onChange={(e) => set('category', e.target.value)}
                error={Boolean(errors.category)}
              >
                <option value="">Select a category</option>
                {APP_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          {nameTaken && (
            <InfoNote>
              Another app already uses this name — the public slug may collide. The backend does not
              enforce unique names.
            </InfoNote>
          )}
          <Field
            label="Description"
            htmlFor="app-description"
            required
            error={errors.description}
            hint="Shown on the storefront detail page."
          >
            <Textarea
              id="app-description"
              value={values.description}
              onChange={(e) => set('description', e.target.value)}
              error={Boolean(errors.description)}
              rows={4}
              maxLength={2000}
            />
          </Field>
          <div className="form-row">
            <Field label="Package name" htmlFor="app-package" required error={errors.packageName} hint="e.g. com.amisayem.kothabolbo">
              <Input
                id="app-package"
                value={values.packageName}
                onChange={(e) => set('packageName', e.target.value)}
                error={Boolean(errors.packageName)}
                placeholder="com.example.app"
                autoComplete="off"
              />
            </Field>
            <Field label="Developer name" htmlFor="app-developer" error={errors.developerName}>
              <Input
                id="app-developer"
                value={values.developerName}
                onChange={(e) => set('developerName', e.target.value)}
                error={Boolean(errors.developerName)}
              />
            </Field>
          </div>
          <div className="form-row">
            <Field label="Version name" htmlFor="app-version-name" required error={errors.versionName} hint="e.g. 1.0.0">
              <Input
                id="app-version-name"
                value={values.versionName}
                onChange={(e) => set('versionName', e.target.value)}
                error={Boolean(errors.versionName)}
                placeholder="1.0.0"
              />
            </Field>
            <Field label="Version code" htmlFor="app-version-code" required error={errors.versionCode} hint="Whole number, 1 or higher.">
              <Input
                id="app-version-code"
                inputMode="numeric"
                value={values.versionCode}
                onChange={(e) => set('versionCode', e.target.value)}
                error={Boolean(errors.versionCode)}
                placeholder="1"
              />
            </Field>
          </div>
          <div className="form-row">
            <Field label="File size" htmlFor="app-filesize" error={errors.fileSize} hint="Optional, e.g. 8 MB.">
              <Input
                id="app-filesize"
                value={values.fileSize}
                onChange={(e) => set('fileSize', e.target.value)}
                error={Boolean(errors.fileSize)}
              />
            </Field>
            <Field label="Min Android" htmlFor="app-min-android" error={errors.minAndroid} hint="Optional, e.g. Android 6.0.">
              <Input
                id="app-min-android"
                value={values.minAndroid}
                onChange={(e) => set('minAndroid', e.target.value)}
                error={Boolean(errors.minAndroid)}
              />
            </Field>
          </div>
          <Field label="Changelog" htmlFor="app-changelog" error={errors.changelog}>
            <Textarea
              id="app-changelog"
              value={values.changelog}
              onChange={(e) => set('changelog', e.target.value)}
              error={Boolean(errors.changelog)}
              rows={3}
            />
          </Field>
        </Card>

        <Card title="Links & media">
          <Field
            label="APK download URL"
            htmlFor="app-apk"
            required
            error={errors.link}
            hint="GitHub-hosted .apk URL only (github.com / raw.githubusercontent.com / release assets)."
          >
            <Input
              id="app-apk"
              type="url"
              value={values.link}
              onChange={(e) => set('link', e.target.value)}
              error={Boolean(errors.link)}
              placeholder="https://github.com/md0331400/…/releases/download/…/app.apk"
            />
          </Field>
          <InfoNote>
            APK file upload is not supported yet — paste a GitHub-hosted APK URL instead. File upload
            needs a future backend capability.
          </InfoNote>
          <div className="form-row">
            <Field
              label="Icon"
              htmlFor="app-icon"
              required
              error={errors.icon}
              hint="Emoji (e.g. 📱) or an image URL from an allowlisted host."
            >
              <Input
                id="app-icon"
                value={values.icon}
                onChange={(e) => set('icon', e.target.value)}
                error={Boolean(errors.icon)}
                placeholder="📱 or https://…"
              />
            </Field>
            <Field
              label="Image URL"
              htmlFor="app-image"
              required
              error={errors.imageUrl}
              hint="Main image, e.g. a cdn.phototourl.com URL."
            >
              <Input
                id="app-image"
                type="url"
                value={values.imageUrl}
                onChange={(e) => set('imageUrl', e.target.value)}
                error={Boolean(errors.imageUrl)}
                placeholder="https://cdn.phototourl.com/…"
              />
            </Field>
          </div>
          {SCREENSHOT_KEYS.map((k, i) => (
            <Field key={k} label={`Screenshot ${i + 1} URL`} htmlFor={`app-${k}`} error={errors[k]}>
              <Input
                id={`app-${k}`}
                type="url"
                value={values[k]}
                onChange={(e) => set(k, e.target.value)}
                error={Boolean(errors[k])}
                placeholder="https://… (optional)"
              />
            </Field>
          ))}
        </Card>

        <Card title="Visibility">
          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={values.published}
              onChange={(e) => set('published', e.target.checked)}
            />
            <span>
              Published
              <small>Unpublished apps are hidden from the public storefront.</small>
            </span>
          </label>
          <label className="checkbox-row" style={{ marginTop: 12 }}>
            <input
              type="checkbox"
              checked={values.featured}
              onChange={(e) => set('featured', e.target.checked)}
            />
            <span>
              Featured
              <small>Featured apps are highlighted on the storefront.</small>
            </span>
          </label>
        </Card>

        {formError && (
          <div className="error-state" role="alert" style={{ marginTop: 4 }}>
            <p className="error-state__message">{formError}</p>
          </div>
        )}

        <div className="form-actions">
          <Link className="btn btn--ghost btn--md" to={isEdit && original ? `/apps/${original.key}` : '/apps'}>
            Cancel
          </Link>
          <Button type="submit" variant="primary" loading={saving} disabled={!canWrite}>
            {isEdit ? 'Save changes' : 'Create app'}
          </Button>
        </div>
      </form>

      {slugConfirmOpen && original && (
        <ConfirmDialog
          title="Public URL will change"
          confirmLabel="Save anyway"
          danger={false}
          onConfirm={() => {
            setSlugConfirmOpen(false)
            void doSave()
          }}
          onCancel={() => setSlugConfirmOpen(false)}
          message={
            <>
              <p>
                Renaming this app, changing its category, or changing its package name changes its
                public slug — currently <code>{original.slug}</code>
                {values.name.trim() !== original.name && (
                  <>
                    {' '}
                    → <code>{values.name.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')}</code>
                  </>
                )}
                . Old links to this app will break.
              </p>
              <p>
                Changing the category across the Games / non-Games boundary also changes the app
                type. Downloads, reviews and the created date are still preserved.
              </p>
            </>
          }
        />
      )}
    </div>
  )
}
