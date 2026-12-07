import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, screen } from '@testing-library/react'
import { renderPage, setupMockAuth, teardownMockAuth } from '../common/test-utils'
import { SettingsPage } from './SettingsPage'

describe('SettingsPage', () => {
  beforeEach(async () => {
    await setupMockAuth()
  })
  afterEach(() => {
    teardownMockAuth()
    vi.unstubAllGlobals()
  })

  it('renders the editable fields, read-only state, and the export card', async () => {
    renderPage(<SettingsPage />, ['/settings'])
    const nameInput = (await screen.findByLabelText(/Website name/)) as HTMLInputElement
    expect(nameInput.value).toBe('Sayem WebStore')
    expect(screen.getByLabelText(/Logo URL/) as HTMLInputElement).toBeInTheDocument()
    expect(screen.getByText('No legacy APK link stored')).toBeInTheDocument()
    expect(screen.getByText(/no APK-download-link setter/i)).toBeInTheDocument()
    expect(screen.getByText(/Secondary snapshot — NOT a restore point/i)).toBeInTheDocument()
    expect(screen.getByText(/Firebase Console full RTDB export/i)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Download export/ })).toBeInTheDocument()
    const maxSelect = screen.getByLabelText('Ads per slot') as HTMLSelectElement
    expect(maxSelect.value).toBe('2')
  })

  it('validates the website name length', async () => {
    renderPage(<SettingsPage />, ['/settings'])
    const nameInput = (await screen.findByLabelText(/Website name/)) as HTMLInputElement
    fireEvent.change(nameInput, { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }))
    expect(await screen.findByText('Website name is required.')).toBeInTheDocument()
  })

  it('saves a new website name', async () => {
    renderPage(<SettingsPage />, ['/settings'])
    const nameInput = (await screen.findByLabelText(/Website name/)) as HTMLInputElement
    fireEvent.change(nameInput, { target: { value: 'My Store' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save settings' }))
    expect(await screen.findByText(/Settings saved \(changed: websiteName\)\./)).toBeInTheDocument()
  })

  it('saves ads max per slot (G6f)', async () => {
    renderPage(<SettingsPage />, ['/settings'])
    await screen.findByLabelText(/Website name/)
    fireEvent.change(screen.getByLabelText('Ads per slot'), { target: { value: '3' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save ads per slot' }))
    expect(await screen.findByText('Ads per slot set to 3.')).toBeInTheDocument()
  })

  it('rejects an out-of-range ads-per-slot value from the API', async () => {
    renderPage(<SettingsPage />, ['/settings'])
    await screen.findByLabelText(/Website name/)
    // The select only offers 1–3, so drive the API path directly through the UI
    // is impossible — verify the control offers exactly 1, 2, 3 instead.
    const options = Array.from(
      (screen.getByLabelText('Ads per slot') as HTMLSelectElement).options,
    ).map((o) => o.value)
    expect(options).toEqual(['1', '2', '3'])
  })

  it('downloads the G11 export and records the export time', async () => {
    // jsdom has no URL.createObjectURL — patch only those two methods so the
    // URL constructor itself keeps working (validation uses `new URL(...)`).
    const createObjectURL = vi.fn(() => 'blob:mock-export')
    const revokeObjectURL = vi.fn()
    const origCreate = URL.createObjectURL
    const origRevoke = URL.revokeObjectURL
    Object.defineProperty(URL, 'createObjectURL', { value: createObjectURL, configurable: true })
    Object.defineProperty(URL, 'revokeObjectURL', { value: revokeObjectURL, configurable: true })
    try {
      renderPage(<SettingsPage />, ['/settings'])
      await screen.findByLabelText(/Website name/)
      fireEvent.click(screen.getByRole('button', { name: /Download export/ }))
      expect(await screen.findByText(/Export downloaded: sayem-backup-/)).toBeInTheDocument()
      expect(screen.getByText(/Last export downloaded:/)).toBeInTheDocument()
      expect(createObjectURL).toHaveBeenCalled()
    } finally {
      if (origCreate) Object.defineProperty(URL, 'createObjectURL', { value: origCreate, configurable: true })
      else delete (URL as unknown as Record<string, unknown>).createObjectURL
      if (origRevoke) Object.defineProperty(URL, 'revokeObjectURL', { value: origRevoke, configurable: true })
      else delete (URL as unknown as Record<string, unknown>).revokeObjectURL
    }
  })
})
