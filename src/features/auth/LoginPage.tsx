import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { Eye, EyeOff, ShieldCheck } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Field, Input } from '../../components/ui/Field'
import { ErrorState, InfoNote, MockBadge } from '../../components/ui/States'
import { isMockMode } from '../../api'
import { ApiError, userMessage } from '../../lib/errors'
import { validatePassword, validateRequired } from '../../lib/validation'
import { formatCountdown } from '../../lib/format'
import { useAuth } from '../../state/auth'
import { useToast } from '../../state/toast'

/** Public sign-in page (F1). No app shell. On success F1 returns a challenge
 *  (never a session) and the admin continues to /login/totp. The password is
 *  kept in component state only — never persisted anywhere. */
export function LoginPage() {
  const { status, login } = useAuth()
  const { pushToast } = useToast()
  const navigate = useNavigate()

  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState<{ identifier?: string; password?: string }>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [enrollmentRequired, setEnrollmentRequired] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [lockoutSeconds, setLockoutSeconds] = useState(0)

  // Already signed in → dashboard; a live challenge → the TOTP step.
  useEffect(() => {
    if (status === 'authenticated') navigate('/overview', { replace: true })
    else if (status === 'challenge') navigate('/login/totp', { replace: true })
  }, [status, navigate])

  // 429 lockout countdown (Retry-After from the backend, mock: 900 s).
  useEffect(() => {
    if (lockoutSeconds <= 0) return
    const timer = setTimeout(() => setLockoutSeconds((s) => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [lockoutSeconds])

  const lockedOut = lockoutSeconds > 0

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (submitting || lockedOut) return
    const nextErrors: typeof errors = {}
    const idError = validateRequired(identifier, 'Identifier', 128)
    if (idError) nextErrors.identifier = idError
    const pwError = validatePassword(password)
    if (pwError) nextErrors.password = pwError
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return

    setFormError(null)
    setEnrollmentRequired(false)
    setSubmitting(true)
    try {
      await login(identifier.trim(), password)
      navigate('/login/totp', { replace: true })
    } catch (error) {
      if (error instanceof ApiError && error.status === 429) {
        const seconds = error.retryAfterSeconds ?? 900
        setLockoutSeconds(seconds)
        setFormError(
          `Too many failed login attempts. Sign-in is locked for ${formatCountdown(seconds)}.`,
        )
      } else if (error instanceof ApiError && error.code === 'totp-enrollment-required') {
        setEnrollmentRequired(true)
        setFormError(null)
      } else {
        setFormError(userMessage(error))
      }
      if (!(error instanceof ApiError && error.code === 'totp-enrollment-required')) {
        pushToast('error', userMessage(error))
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-card__brand">
          <div className="sidebar__logo" aria-hidden="true">
            S
          </div>
          <div>
            <div className="sidebar__brand-name">Sayem WebStore</div>
            <div className="sidebar__brand-sub">Admin Panel</div>
          </div>
          {isMockMode && (
            <span style={{ marginLeft: 'auto' }}>
              <MockBadge />
            </span>
          )}
        </div>

        <h1>Sign in</h1>
        <p className="auth-card__sub">
          Admin access only. Sign in with your admin key, email or username, then confirm with
          your authenticator app.
        </p>

        <form onSubmit={handleSubmit} noValidate>
          <Field
            label="Admin key, email or username"
            htmlFor="login-identifier"
            required
            error={errors.identifier}
            hint="e.g. admin1, md0331400@gmail.com or @sayem0866"
          >
            <Input
              id="login-identifier"
              type="text"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              autoComplete="username"
              placeholder="admin1"
              error={!!errors.identifier}
              disabled={submitting || lockedOut}
            />
          </Field>

          <Field label="Password" htmlFor="login-password" required error={errors.password}>
            <div style={{ position: 'relative' }}>
              <Input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                placeholder="Your admin password"
                error={!!errors.password}
                disabled={submitting || lockedOut}
                style={{ paddingRight: 40 }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                disabled={submitting || lockedOut}
                style={{
                  position: 'absolute',
                  right: 6,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: 'var(--text-dim)',
                  display: 'flex',
                  padding: 6,
                }}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </Field>

          {formError && (
            <div style={{ marginBottom: 14 }}>
              <ErrorState
                message={
                  lockedOut
                    ? `${formError} You can try again in ${formatCountdown(lockoutSeconds)}.`
                    : formError
                }
              />
            </div>
          )}

          {enrollmentRequired && (
            <div style={{ marginBottom: 14 }}>
              <InfoNote>
                <span>
                  No admin is enrolled in two-factor authentication yet. The first enrollment is
                  done with the shell-only bootstrap script — run it on the machine holding the
                  Admin SDK credential, in an interactive terminal:
                </span>
              </InfoNote>
              <pre className="code-block" style={{ marginTop: 8 }}>
                node tools/admin-totp-bootstrap.mjs
              </pre>
            </div>
          )}

          <Button
            type="submit"
            loading={submitting}
            disabled={lockedOut}
            icon={<ShieldCheck size={16} aria-hidden="true" />}
            style={{ width: '100%' }}
          >
            {lockedOut ? `Locked — try again in ${formatCountdown(lockoutSeconds)}` : 'Sign in'}
          </Button>
        </form>

        {isMockMode && (
          <p className="auth-card__footer">
            Mock mode test account — identifier <code>admin1</code>, password{' '}
            <code>admin123</code>, any 6-digit TOTP except <code>000000</code>. Local mock only,
            never a production credential.
          </p>
        )}
        <p className="auth-card__footer">
          No “remember me” — the session token lives in this tab only and expires after 1 hour.
        </p>
      </div>
    </div>
  )
}
