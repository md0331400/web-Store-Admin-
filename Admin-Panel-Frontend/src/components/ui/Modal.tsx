import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { X } from 'lucide-react'
import { Button } from './Button'

/** Accessible modal: role=dialog, aria-modal, Escape closes, overlay click
 *  closes (unless persistent), focus moves to the dialog on open. */
export function Modal({
  title,
  onClose,
  children,
  wide = false,
  persistent = false,
}: {
  title: string
  onClose: () => void
  children: ReactNode
  wide?: boolean
  persistent?: boolean
}) {
  const dialogRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !persistent) onClose()
    }
    document.addEventListener('keydown', onKey)
    const el = dialogRef.current?.querySelector<HTMLElement>('button, input, select, textarea, [tabindex]')
    el?.focus()
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose, persistent])

  return (
    <div
      className="modal-overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !persistent) onClose()
      }}
    >
      <div
        ref={dialogRef}
        className={`modal ${wide ? 'modal--wide' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <header className="modal__header">
          <h2 className="modal__title">{title}</h2>
          {!persistent && (
            <button type="button" className="modal__close" onClick={onClose} aria-label="Close dialog">
              <X size={18} aria-hidden="true" />
            </button>
          )}
        </header>
        <div className="modal__body">{children}</div>
      </div>
    </div>
  )
}

/** Destructive-action confirmation (plan §9).
 *  `requireText` turns on typed confirmation: the confirm button stays
 *  disabled until the user types the exact string (e.g. the app name). */
export function ConfirmDialog({
  title,
  message,
  confirmLabel = 'Delete',
  cancelLabel = 'Cancel',
  requireText,
  requireHint,
  onConfirm,
  onCancel,
  loading = false,
  danger = true,
}: {
  title: string
  message: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  requireText?: string
  requireHint?: string
  onConfirm: () => void
  onCancel: () => void
  loading?: boolean
  danger?: boolean
}) {
  const [typed, setTyped] = useState('')
  const confirmed = !requireText || typed.trim() === requireText
  return (
    <Modal title={title} onClose={onCancel}>
      <div className="confirm-dialog">
        <div className="confirm-dialog__message">{message}</div>
        {requireText && (
          <div className="field">
            <label className="field__label" htmlFor="confirm-typed">
              {requireHint ?? `Type "${requireText}" to confirm`}
            </label>
            <input
              id="confirm-typed"
              className="input"
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              placeholder={requireText}
              autoComplete="off"
            />
          </div>
        )}
        <div className="modal__footer">
          <Button variant="ghost" onClick={onCancel} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm} disabled={!confirmed} loading={loading}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
