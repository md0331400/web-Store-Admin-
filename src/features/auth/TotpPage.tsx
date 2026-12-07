import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { KeyRound, ShieldCheck } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Field, Input } from '../../components/ui/Field'
import { ErrorState, InfoNote } from '../../components/ui/States'
import { ApiError, userMessage } from '../../lib/errors'
import { formatCountdown } from '../../lib/format'
import { validateRecoveryCode, validateTotpCode } from '../../lib/validation'
import { useAuth } from '../../state/auth'
import { useToast } from '../../state/toast'

/** Second step of login (F2): the F1 challenge + a 6-digit TOTP code, or a
 *  single-use recovery code (exactly one of the two — the closed schema
 *  enforces it). 5 wrong codes burn the challenge. A recovery-code login
 *  sets reEnrollmentRequired and routes to /security to re-enroll. */
export function TotpPage() {
  const { status, challengeToken, challengeExpiresAt, verifyTotp, clearChallenge } = useAuth()
  const { pushToast } = useToast()
  const navigate = useNavigate()

  const [mode, setMode] = useState<'totp' | 'recovery'>('totp')
  const [code, setCode] = useState('')
  const [recoveryCode, setRecoveryCode] = useState('')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)
  const [challengeGone, setChallengeGone] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  // Where to go once the session exists. Kept in state (not navigated to
  // directly from the submit handler) so the post-login redirect happens in
  // exactly one place: verifyTotp flips status to `authenticated`, and this
  // effect routes from there. Navigating from both places raced (recovery
  // login must land on /security, not /overview).
  const [destination, setDestination] = useState<string | null>(null)

  // Tick the challenge countdown once a second.
  useEffect(() => {
    if (!challengeExpiresAt) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [challengeExpiresAt])

  // Single post-login redirect: already-authenticated arrivals go to the
  // overview; a fresh verification goes to its destination (/security after
  // a recovery-code login).
  useEffect(() => {
    if (status === 'authenticated') {
      navigate(destination ?? '/overview', { replace: true })
    }
  }, [status, destination, navigate])

  const remainingSeconds =
    challengeExpiresAt === null ? 0 : Math.max(0, Math.floor((challengeExpiresAt - now) / 1000))
  const expired = challengeToken !== null && remainingSeconds <= 0

  // Authenticated: the effect above is navigating away — render nothing.
  if (status === 'authenticated') return null
  if (status !== 'loading' && !challengeToken) return <Navigate to="/login" replace />

  function backToLogin() {
    clearChallenge()
    navigate('/login', { replace: true })
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (submitting || expired) return
    const value = mode === 'totp' ? code.trim() : recoveryCode.trim()
    const error =
      mode === 'totp' ? validateTotpCode(value) : validateRecoveryCode(value)
    setFieldError(error)
    if (error) return

    setFormError(null)
    setSubmitting(true)
    try {
      const result =
        mode === 'totp'
          ? await verifyTotp(value)
          : await verifyTotp(undefined, value)
      if (result.reEnrollmentRequired) {
        pushToast(
          'warning',
          'Signed in with a recovery code. Re-enroll two-factor authentication now — that code is used up.',
        )
        setDestination('/security')
      } else {
        pushToast('success', 'Signed in.')
        setDestination('/overview')
      }
    } catch (err) {
      if (err instanceof ApiError && (err.code === 'challenge-expired' || err.code === 'challenge-consumed')) {
        setChallengeGone(true)
        setFormError(userMessage(err))
      } else if (err instanceof ApiError && err.status === 401) {
        // Wrong/expired code or recovery code — a field error, attempt kept.
        setFieldError(userMessage(err))
      } else {
        setFormError(userMessage(err))
        pushToast('error', userMessage(err))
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
        </div>

        <h1>Two-factor verification</h1>
        <p className="auth-card__sub">
          {mode === 'totp'
            ? 'Enter the 6-digit code from your authenticator app.'
            : 'Enter one of your recovery codes. It is single-use — after this sign-in you must re-enroll two-factor authentication.'}
        </p>

        {challengeGone || expired ? (
          <div>
            <ErrorState
              message={
                challengeGone
                  ? formError ?? 'The login challenge is no longer valid. Sign in again.'
                  : 'The login challenge expired (5 minutes). Sign in again to get a fresh one.'
              }
            />
            <div style={{ marginTop: 16 }}>
              <Button variant="primary" onClick={backToLogin} style={{ width: '100%' }}>
                Back to sign in
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate>
            {mode === 'totp' ? (
              <Field
                label="Authenticator code"
                htmlFor="totp-code"
                required
                error={fieldError ?? undefined}
                hint={`Challenge expires in ${formatCountdown(remainingSeconds)} — 5 wrong codes burn it.`}
              >
                <Input
                  id="totp-code"
                  className="totp-input"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  error={!!fieldError}
                  disabled={submitting}
                  autoFocus
                />
              </Field>
            ) : (
              <Field
                label="Recovery code"
                htmlFor="recovery-code"
                required
                error={fieldError ?? undefined}
                hint="Single-use. Find it in the set shown once when two-factor authentication was confirmed."
              >
                <Input
                  id="recovery-code"
                  type="text"
                  autoComplete="off"
                  value={recoveryCode}
                  onChange={(e) => setRecoveryCode(e.target.value.trim())}
                  placeholder="e.g. MOCK-RC01-AAAA"
                  error={!!fieldError}
                  disabled={submitting}
                  autoFocus
                />
              </Field>
            )}

            {formError && (
              <div style={{ marginBottom: 14 }}>
                <ErrorState message={formError} />
              </div>
            )}

            <Button
              type="submit"
              loading={submitting}
              icon={
                mode === 'totp' ? (
                  <ShieldCheck size={16} aria-hidden="true" />
                ) : (
                  <KeyRound size={16} aria-hidden="true" />
                )
              }
              style={{ width: '100%' }}
            >
              Verify and sign in
            </Button>

            <p className="auth-card__footer">
              {mode === 'totp' ? (
                <button
                  type="button"
                  onClick={() => {
                    setMode('recovery')
                    setFieldError(null)
                    setFormError(null)
                  }}
                >
                  Lost your authenticator? Use a recovery code
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setMode('totp')
                    setFieldError(null)
                    setFormError(null)
                  }}
                >
                  Back to authenticator code
                </button>
              )}
            </p>
          </form>
        )}

        {!challengeGone && !expired && (
          <div style={{ marginTop: 12 }}>
            <InfoNote>
              The challenge is single-use and lasts 5 minutes. If it expires, sign in again from
              the start — there is no refresh.
            </InfoNote>
          </div>
        )}
        <p className="auth-card__footer">
          <button type="button" onClick={backToLogin}>
            Cancel and back to sign in
          </button>
        </p>
      </div>
    </div>
  )
}
