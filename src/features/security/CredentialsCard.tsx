import { useState } from 'react'
import type { FormEvent } from 'react'
import { KeyRound, UserRound } from 'lucide-react'
import { api } from '../../api'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Field, Input } from '../../components/ui/Field'
import { ErrorState, InfoNote } from '../../components/ui/States'
import { userMessage } from '../../lib/errors'
import {
  validatePassword,
  validateRequired,
  validateTotpCode,
  validateUsername,
} from '../../lib/validation'
import { useAuth } from '../../state/auth'
import { useToast } from '../../state/toast'

/** Admin credential changes (G12, step-up: current password + fresh TOTP).
 *  Username change and password change are separate forms — each sends only
 *  its own documented fields. Email change is a documented 501: the form
 *  shows the email read-only and never submits it. */
export function CredentialsCard() {
  const { session, refreshSession } = useAuth()
  const { pushToast } = useToast()

  const [username, setUsername] = useState('')
  const [usernameError, setUsernameError] = useState<string | null>(null)
  const [usernameBusy, setUsernameBusy] = useState(false)
  const [usernameResult, setUsernameResult] = useState<string | null>(null)

  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [code, setCode] = useState('')
  const [pwErrors, setPwErrors] = useState<Record<string, string>>({})
  const [pwError, setPwError] = useState<string | null>(null)
  const [pwBusy, setPwBusy] = useState(false)
  const [pwResult, setPwResult] = useState<string | null>(null)

  async function handleUsername(e: FormEvent) {
    e.preventDefault()
    const err = validateUsername(username)
    setUsernameError(err)
    if (err) return
    setUsernameResult(null)
    setUsernameBusy(true)
    try {
      const result = await api.updateCredentials({ username: username.trim() })
      if (result.usernameChanged) {
        setUsernameResult(`Username changed to ${username.trim()}.`)
        pushToast('success', 'Username changed.')
        await refreshSession()
      } else {
        setUsernameResult('No change — the username is already set to that value.')
      }
    } catch (err2) {
      pushToast('error', userMessage(err2))
      setUsernameError(userMessage(err2))
    } finally {
      setUsernameBusy(false)
    }
  }

  async function handlePassword(e: FormEvent) {
    e.preventDefault()
    const next: Record<string, string> = {}
    const currentErr = validateRequired(currentPassword, 'Current password', 128)
    if (currentErr) next.currentPassword = currentErr
    const newErr = validatePassword(newPassword)
    if (newErr) next.newPassword = newErr
    if (!confirmPassword) next.confirmPassword = 'Repeat the new password.'
    else if (confirmPassword !== newPassword) next.confirmPassword = 'Passwords do not match.'
    const codeErr = validateTotpCode(code.trim())
    if (codeErr) next.code = codeErr
    setPwErrors(next)
    if (Object.keys(next).length > 0) return

    setPwError(null)
    setPwResult(null)
    setPwBusy(true)
    try {
      const result = await api.updateCredentials({
        currentPassword,
        newPassword,
        code: code.trim(),
      })
      if (result.passwordChanged) {
        setPwResult(
          'Password changed. All other sessions were revoked' +
            (result.envVerifierRevoked
              ? ', and the old break-glass password stopped working immediately'
              : '') +
            '. Rotate ADMIN_PASSWORD_VERIFIER in Vercel as defence in depth.',
        )
        pushToast('success', 'Password changed — other sessions revoked.')
        // Passwords never linger in state after a successful change.
        setCurrentPassword('')
        setNewPassword('')
        setConfirmPassword('')
        setCode('')
        await refreshSession()
      }
    } catch (err2) {
      const message = userMessage(err2)
      setPwError(message)
      pushToast('error', message)
    } finally {
      setPwBusy(false)
    }
  }

  return (
    <Card
      title="Admin credentials"
      subtitle="Change the admin username or password (G12). Both are step-up actions: a password change needs the current password and a fresh authenticator code."
    >
      <div className="grid-2">
        <form onSubmit={handleUsername} noValidate>
          <Field
            label="Username"
            htmlFor="cred-username"
            required
            error={usernameError ?? undefined}
            hint={`Current username: ${session?.username ?? '—'}. 3–60 characters: letters, digits, dot, dash or underscore.`}
          >
            <Input
              id="cred-username"
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={session?.username ?? '@sayem0866'}
              error={!!usernameError}
              disabled={usernameBusy}
              autoComplete="username"
            />
          </Field>
          {usernameResult && (
            <p style={{ fontSize: 13, color: 'var(--success)', marginBottom: 12 }}>{usernameResult}</p>
          )}
          <Button type="submit" loading={usernameBusy} icon={<UserRound size={16} aria-hidden="true" />}>
            Change username
          </Button>
        </form>

        <form onSubmit={handlePassword} noValidate>
          <Field
            label="Current password"
            htmlFor="cred-current"
            required
            error={pwErrors.currentPassword}
          >
            <Input
              id="cred-current"
              type="password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              autoComplete="current-password"
              error={!!pwErrors.currentPassword}
              disabled={pwBusy}
            />
          </Field>
          <Field
            label="New password"
            htmlFor="cred-new"
            required
            error={pwErrors.newPassword}
            hint="6–128 characters."
          >
            <Input
              id="cred-new"
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              autoComplete="new-password"
              error={!!pwErrors.newPassword}
              disabled={pwBusy}
            />
          </Field>
          <Field
            label="Repeat new password"
            htmlFor="cred-confirm"
            required
            error={pwErrors.confirmPassword}
          >
            <Input
              id="cred-confirm"
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              autoComplete="new-password"
              error={!!pwErrors.confirmPassword}
              disabled={pwBusy}
            />
          </Field>
          <Field
            label="Authenticator code (step-up)"
            htmlFor="cred-code"
            required
            error={pwErrors.code}
            hint="A current 6-digit code — step-up verification for the password change."
          >
            <Input
              id="cred-code"
              className="totp-input"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="123456"
              error={!!pwErrors.code}
              disabled={pwBusy}
            />
          </Field>
          {pwError && (
            <div style={{ marginBottom: 14 }}>
              <ErrorState message={pwError} />
            </div>
          )}
          {pwResult && (
            <p style={{ fontSize: 13, color: 'var(--success)', marginBottom: 12 }}>{pwResult}</p>
          )}
          <Button type="submit" loading={pwBusy} icon={<KeyRound size={16} aria-hidden="true" />}>
            Change password
          </Button>
        </form>
      </div>

      <div style={{ marginTop: 16 }}>
        <InfoNote>
          Email change is not supported by the backend (documented 501, G12) — the email{' '}
          <code>{session?.email ?? '—'}</code> is shown read-only and there is no form to change
          it. Changing it needs a backend change first.
        </InfoNote>
      </div>
    </Card>
  )
}
