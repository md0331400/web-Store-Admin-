// Create user (G3f) — Idempotency-Key is sent by the API client.
// Contract note: G3f has NO password field — the backend creates the
// Firebase Auth user with a random password that is never stored or
// returned. The form therefore asks for name / email / phone only, and
// validates email format + duplicates client-side (defect M-7: the
// backend has no duplicate/format validation and surfaces raw 500s).

import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { api } from '../../api'
import { ApiError, userMessage } from '../../lib/errors'
import { validateEmail, validateRequired } from '../../lib/validation'
import { useToast } from '../../state/toast'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Field, Input } from '../../components/ui/Field'
import { InfoNote } from '../../components/ui/States'

const PHONE_RE = /^\+?[0-9][0-9\s()-]{5,18}$/

export function CreateUserPage() {
  const navigate = useNavigate()
  const { pushToast } = useToast()

  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [blocked, setBlocked] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  // Emails already in the store, for the client-side duplicate check (M-7).
  const [existingEmails, setExistingEmails] = useState<Set<string>>(new Set())

  useEffect(() => {
    let cancelled = false
    async function loadEmails() {
      try {
        const res = await api.listUsers({ limit: 100 })
        if (cancelled) return
        setExistingEmails(
          new Set(res.items.map((u) => (u.email ?? '').toLowerCase()).filter(Boolean)),
        )
      } catch {
        // Duplicate check is best-effort — the server still 409s.
        if (!cancelled) setExistingEmails(new Set())
      }
    }
    void loadEmails()
    return () => {
      cancelled = true
    }
  }, [])

  function validate(): Record<string, string> {
    const errs: Record<string, string> = {}
    const nameErr = validateRequired(name, 'Name', 100)
    if (nameErr) errs.name = nameErr
    const emailErr = validateEmail(email)
    if (emailErr) errs.email = emailErr
    if (phone.trim() && !PHONE_RE.test(phone.trim())) {
      errs.number = 'Enter a valid phone number, e.g. +8801712345678.'
    }
    return errs
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setFormError(null)
    const errs = validate()
    if (Object.keys(errs).length > 0) {
      setErrors(errs)
      return
    }
    const cleanEmail = email.trim()
    if (cleanEmail && existingEmails.has(cleanEmail.toLowerCase())) {
      setErrors({ email: 'A user with this email already exists.' })
      return
    }
    setErrors({})
    setSubmitting(true)
    try {
      const result = await api.createUser({
        name: name.trim(),
        email: cleanEmail || undefined,
        number: phone.trim() || undefined,
        blocked,
      })
      pushToast('success', 'User created.')
      navigate(`/users/${result.key}`)
    } catch (err) {
      if (err instanceof ApiError && err.code === 'duplicate-email') {
        setErrors({ email: 'A user with this email already exists.' })
      } else {
        setFormError(userMessage(err))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <div className="page__header">
        <div>
          <h1>Create user</h1>
          <p>Add a user account to Sayem WebStore (G3f).</p>
        </div>
        <Link className="btn btn--ghost btn--sm" to="/users">
          ‹ Users
        </Link>
      </div>

      <InfoNote>
        The backend creates the Firebase Auth user with a random password that is never shown — the new
        user signs in via a password reset. There is no password field to fill in.
      </InfoNote>
      {email.trim() === '' && (
        <InfoNote>
          No email given — this account will have no usable login until an email and a Firebase Auth user
          are linked (R-16).
        </InfoNote>
      )}

      <Card title="New user">
        <form onSubmit={(e) => void onSubmit(e)} noValidate>
          <div className="form-row">
            <Field label="Name" htmlFor="new-user-name" required error={errors.name}>
              <Input
                id="new-user-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name"
                autoComplete="off"
                error={Boolean(errors.name)}
              />
            </Field>
            <Field label="Email" htmlFor="new-user-email" hint="Optional — required for sign-in." error={errors.email}>
              <Input
                id="new-user-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="user@example.com"
                autoComplete="off"
                error={Boolean(errors.email)}
              />
            </Field>
          </div>
          <div className="form-row">
            <Field label="Phone" htmlFor="new-user-phone" hint="Optional." error={errors.number}>
              <Input
                id="new-user-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+8801XXXXXXXXX"
                autoComplete="off"
                error={Boolean(errors.number)}
              />
            </Field>
            <div />
          </div>
          <label className="checkbox-row">
            <input type="checkbox" checked={blocked} onChange={(e) => setBlocked(e.target.checked)} />
            <span>
              Create as blocked
              <small>A blocked user cannot sign in until unblocked.</small>
            </span>
          </label>
          {formError && (
            <p className="field__error" role="alert" style={{ marginTop: 12 }}>
              {formError}
            </p>
          )}
          <div className="form-actions">
            <Link className="btn btn--ghost btn--md" to="/users">
              Cancel
            </Link>
            <Button type="submit" variant="primary" loading={submitting}>
              Create user
            </Button>
          </div>
        </form>
      </Card>
    </>
  )
}
