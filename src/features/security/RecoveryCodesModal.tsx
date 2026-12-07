import { useState } from 'react'
import { Check, Copy, Download } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { Modal } from '../../components/ui/Modal'
import { useToast } from '../../state/toast'
import { copyText } from './copy'

/** The 10 recovery codes, shown ONCE (F6/F7). Persistent dialog: it cannot be
 *  dismissed by Escape/overlay — the admin must press "I saved these codes",
 *  after which the codes are gone for good. */
export function RecoveryCodesModal({
  title,
  codes,
  onAcknowledged,
}: {
  title: string
  codes: string[]
  onAcknowledged: () => void
}) {
  const { pushToast } = useToast()
  const [copied, setCopied] = useState(false)
  const [acknowledged, setAcknowledged] = useState(false)

  async function copyAll() {
    const ok = await copyText(codes.join('\n'))
    if (ok) {
      setCopied(true)
      pushToast('success', 'All recovery codes copied.')
    } else {
      pushToast('error', 'Copy failed — select the codes and copy them manually.')
    }
  }

  function download() {
    try {
      const blob = new Blob([codes.join('\n')], { type: 'text/plain' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'sayem-webstore-recovery-codes.txt'
      a.click()
      URL.revokeObjectURL(url)
      pushToast('success', 'Recovery codes downloaded.')
    } catch {
      pushToast('error', 'Download failed — copy the codes manually.')
    }
  }

  return (
    <Modal title={title} onClose={() => undefined} persistent>
      <p style={{ fontSize: 13.5, color: 'var(--text-dim)' }}>
        Store these <strong style={{ color: 'var(--text)' }}>offline</strong> — a password
        manager or printed paper. They are shown <strong style={{ color: 'var(--text)' }}>once
        </strong> and never again. Each code works once; regenerating codes invalidates this
        whole set.
      </p>
      <div className="recovery-codes" role="list" aria-label="Recovery codes">
        {codes.map((code) => (
          <code key={code} role="listitem">
            {code}
          </code>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 14 }}>
        <Button variant="outline" size="sm" onClick={copyAll} icon={copied ? <Check size={14} /> : <Copy size={14} />}>
          {copied ? 'Copied' : 'Copy all'}
        </Button>
        <Button variant="outline" size="sm" onClick={download} icon={<Download size={14} />}>
          Download as text
        </Button>
      </div>
      <label className="checkbox-row">
        <input
          type="checkbox"
          checked={acknowledged}
          onChange={(e) => setAcknowledged(e.target.checked)}
        />
        <span>
          I saved these codes somewhere safe.
          <small>Closing this dialog destroys the only copy the panel ever shows.</small>
        </span>
      </label>
      <div className="modal__footer">
        <Button variant="primary" disabled={!acknowledged} onClick={onAcknowledged}>
          I saved them — close
        </Button>
      </div>
    </Modal>
  )
}
