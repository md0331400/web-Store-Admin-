import { useState } from 'react'
import type { FormEvent } from 'react'
import { Check, Copy, QrCode } from 'lucide-react'
import { api } from '../../api'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Field, Input } from '../../components/ui/Field'
import { ErrorState, InfoNote } from '../../components/ui/States'
import { ApiError, userMessage } from '../../lib/errors'
import { validateTotpCode } from '../../lib/validation'
import { useToast } from '../../state/toast'
import type { EnrollResult } from '../../api/types'
import { copyText } from './copy'

/** TOTP enrollment (F5 → F6). Shown only while TOTP status is pending/none —
 *  an already-active secret cannot be re-rolled over HTTP (shell-only F8
 *  reset). F5 returns the secret + QR once, from the backend — never
 *  generated client-side. F6 confirms with a fresh code and returns the 10
 *  recovery codes (shown once, by the parent modal). */
export function EnrollmentCard({
  onRecoveryCodes,
  onEnrolled,
}: {
  onRecoveryCodes: (codes: string[]) => void
  onEnrolled: () => void
}) {
  const { pushToast } = useToast()
  const [step, setStep] = useState<'start' | 'scan'>('start')
  const [stepUpCode, setStepUpCode] = useState('')
  const [confirmCode, setConfirmCode] = useState('')
  const [enroll, setEnroll] = useState<EnrollResult | null>(null)
  const [secretCopied, setSecretCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function handleEnroll(e: FormEvent) {
    e.preventDefault()
    const err = validateTotpCode(stepUpCode.trim())
    setFieldError(err)
    if (err) return
    setError(null)
    setBusy(true)
    try {
      // Step-up (audit H-2): a fresh TOTP code is passed even though the
      // backend does not yet enforce it — the call keeps working after the fix.
      const result = await api.enrollTotp(stepUpCode.trim())
      setEnroll(result)
      setStep('scan')
      pushToast('success', 'Setup code ready — scan the QR code with your authenticator app.')
    } catch (err2) {
      setError(userMessage(err2))
      if (err2 instanceof ApiError) pushToast('error', userMessage(err2))
    } finally {
      setBusy(false)
    }
  }

  async function handleConfirm(e: FormEvent) {
    e.preventDefault()
    const err = validateTotpCode(confirmCode.trim())
    setFieldError(err)
    if (err) return
    setError(null)
    setBusy(true)
    try {
      const result = await api.confirmTotp(confirmCode.trim())
      pushToast('success', 'Two-factor authentication is now active.')
      onRecoveryCodes(result.recoveryCodes)
      onEnrolled()
    } catch (err2) {
      setError(userMessage(err2))
      if (err2 instanceof ApiError) pushToast('error', userMessage(err2))
    } finally {
      setBusy(false)
    }
  }

  async function copySecret() {
    if (!enroll) return
    const ok = await copyText(enroll.secret)
    if (ok) {
      setSecretCopied(true)
      pushToast('success', 'Setup key copied.')
    } else {
      pushToast('error', 'Copy failed — select the key and copy it manually.')
    }
  }

  return (
    <Card
      title="Set up two-factor authentication"
      subtitle="Enroll this admin account in TOTP (F5 → F6). The secret comes from the backend — the panel never generates one."
    >
      {step === 'start' ? (
        <form onSubmit={handleEnroll} noValidate>
          <InfoNote>
            First enrollment normally happens through the shell-only bootstrap script, which
            creates the pending record. If a pending enrollment already exists, start here: the
            backend issues the secret and QR code, then you confirm with a fresh code from your
            authenticator app.
          </InfoNote>
          <div style={{ height: 12 }} />
          <Field
            label="Step-up code"
            htmlFor="enroll-step-up"
            required
            error={fieldError ?? undefined}
            hint="A fresh 6-digit code from your authenticator app. The backend does not enforce this yet (audit H-2) — it is sent anyway so the call keeps working after the fix."
          >
            <Input
              id="enroll-step-up"
              className="totp-input"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={stepUpCode}
              onChange={(e) => setStepUpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="123456"
              error={!!fieldError}
              disabled={busy}
            />
          </Field>
          {error && (
            <div style={{ marginBottom: 14 }}>
              <ErrorState message={error} />
            </div>
          )}
          <Button type="submit" loading={busy} icon={<QrCode size={16} aria-hidden="true" />}>
            Get setup code
          </Button>
        </form>
      ) : (
        enroll && (
          <div>
            <p style={{ fontSize: 13.5, color: 'var(--text-dim)' }}>
              Scan this QR code with your authenticator app (Google Authenticator, Authy, 1Password,
              …), then confirm with a fresh code below.
            </p>
            <div className="qr-box" aria-label="TOTP setup QR code">
              {/* Backend-issued SVG (F5 qrSvg) — server data, never user input. */}
              <div dangerouslySetInnerHTML={{ __html: enroll.qrSvg }} />
            </div>
            <Field
              label="Manual setup key"
              htmlFor="enroll-secret"
              hint="If you cannot scan the QR code, enter this key manually in your authenticator app."
            >
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <code id="enroll-secret" style={{ flex: 1, wordBreak: 'break-all' }}>
                  {enroll.secret}
                </code>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={copySecret}
                  icon={secretCopied ? <Check size={14} /> : <Copy size={14} />}
                >
                  {secretCopied ? 'Copied' : 'Copy'}
                </Button>
              </div>
            </Field>
            <form onSubmit={handleConfirm} noValidate>
              <Field
                label="Confirm with a fresh code"
                htmlFor="enroll-confirm"
                required
                error={fieldError ?? undefined}
                hint="Enter the current 6-digit code from the authenticator app you just set up."
              >
                <Input
                  id="enroll-confirm"
                  className="totp-input"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={confirmCode}
                  onChange={(e) => setConfirmCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="123456"
                  error={!!fieldError}
                  disabled={busy}
                />
              </Field>
              {error && (
                <div style={{ marginBottom: 14 }}>
                  <ErrorState message={error} />
                </div>
              )}
              <div className="form-actions" style={{ justifyContent: 'flex-start' }}>
                <Button type="submit" loading={busy}>
                  Confirm enrollment
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setStep('start')
                    setEnroll(null)
                    setConfirmCode('')
                    setError(null)
                    setFieldError(null)
                  }}
                >
                  Start over
                </Button>
              </div>
            </form>
          </div>
        )
      )}
    </Card>
  )
}
