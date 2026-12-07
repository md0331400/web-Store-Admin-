import { useState } from 'react'
import type { FormEvent } from 'react'
import { RefreshCw } from 'lucide-react'
import { api } from '../../api'
import { Button } from '../../components/ui/Button'
import { Card } from '../../components/ui/Card'
import { Field, Input } from '../../components/ui/Field'
import { ConfirmDialog } from '../../components/ui/Modal'
import { ErrorState, InfoNote } from '../../components/ui/States'
import { ApiError, userMessage } from '../../lib/errors'
import { validateTotpCode } from '../../lib/validation'
import { useToast } from '../../state/toast'

/** Recovery-code regeneration (F7). Fresh TOTP code only — the contract's
 *  `recoveryCode` field is dead (audit M-5), so no recovery-code field is
 *  offered. Success invalidates the whole old set. */
export function RegenerateRecoveryCard({
  onRecoveryCodes,
}: {
  onRecoveryCodes: (codes: string[]) => void
}) {
  const { pushToast } = useToast()
  const [code, setCode] = useState('')
  const [fieldError, setFieldError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const err = validateTotpCode(code.trim())
    setFieldError(err)
    if (err) return
    setError(null)
    setConfirming(true)
  }

  async function handleConfirm() {
    setConfirming(false)
    setBusy(true)
    try {
      const result = await api.regenerateRecovery(code.trim())
      setCode('')
      pushToast('success', 'New recovery codes issued — the old set no longer works.')
      onRecoveryCodes(result.recoveryCodes)
    } catch (err) {
      setError(userMessage(err))
      if (err instanceof ApiError) pushToast('error', userMessage(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Card
      title="Regenerate recovery codes"
      subtitle="Issue a fresh set of 10 recovery codes (F7). The old set stops working immediately."
    >
      <form onSubmit={handleSubmit} noValidate>
        <InfoNote>
          Use this when codes are lost, leaked, or used up. The new codes are shown once — store
          them offline right away.
        </InfoNote>
        <div style={{ height: 12 }} />
        <Field
          label="Fresh authenticator code"
          htmlFor="regen-code"
          required
          error={fieldError ?? undefined}
          hint="A current 6-digit code from your authenticator app. No recovery-code field exists for this action — the backend ignores it (audit M-5)."
        >
          <Input
            id="regen-code"
            className="totp-input"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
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
        <Button type="submit" loading={busy} icon={<RefreshCw size={16} aria-hidden="true" />}>
          Regenerate codes
        </Button>
      </form>

      {confirming && (
        <ConfirmDialog
          title="Regenerate recovery codes?"
          message={
            <>
              <span>
                This <strong>invalidates all 10 existing recovery codes</strong> immediately. Any
                code you have stored stops working, and the new set is shown only once.
              </span>
              <span>Make sure you can still sign in with your authenticator app first.</span>
            </>
          }
          confirmLabel="Regenerate"
          danger
          onConfirm={handleConfirm}
          onCancel={() => setConfirming(false)}
        />
      )}
    </Card>
  )
}
