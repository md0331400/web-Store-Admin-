import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, afterEach, beforeEach, expect, it } from 'vitest'
import { Route, Routes } from 'react-router-dom'
import { ReportDetailPage } from './ReportDetailPage'
import { loginMockAdmin, logoutMockAdmin, renderPage } from '../users/testUtils'

const REPORT_KEY = '-Os1ti28f7oHKIO8jyz8'

function renderDetail(key: string) {
  return renderPage(
    <Routes>
      <Route path="/reports/:key" element={<ReportDetailPage />} />
      <Route path="/reports" element={<div>reports list</div>} />
    </Routes>,
    `/reports/${key}`,
  )
}

describe('ReportDetailPage (G5b–G5c)', () => {
  beforeEach(async () => {
    await loginMockAdmin()
  })

  afterEach(() => {
    logoutMockAdmin()
  })

  it('renders the full report detail', async () => {
    renderDetail(REPORT_KEY)
    expect(await screen.findByRole('heading', { name: 'Kotha Bolbo Messager' })).toBeInTheDocument()
    expect(screen.getByText('Yeasin gave 5 stars and commented: "It\'s a good app😊👌"')).toBeInTheDocument()
    expect(screen.getByText('Yeasin')).toBeInTheDocument()
    expect(screen.getByText('yeasin.rahman@example.com')).toBeInTheDocument()
    expect(screen.getByText(/auto-review report, created automatically/)).toBeInTheDocument()
  })

  it('changes status via confirm dialog', async () => {
    renderDetail(REPORT_KEY)
    await screen.findByRole('heading', { name: 'Kotha Bolbo Messager' })
    fireEvent.change(screen.getByLabelText('Change status'), { target: { value: 'resolved' } })
    fireEvent.click(screen.getByRole('button', { name: 'Update status' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Mark as resolved' }))
    await waitFor(() => expect(screen.getByText('Report marked as resolved.')).toBeInTheDocument())
    // The status badge on the page now reads resolved.
    expect(screen.getAllByText('resolved').length).toBeGreaterThan(0)
  })

  it('deletes the report and navigates back to the list', async () => {
    renderDetail(REPORT_KEY)
    await screen.findByRole('heading', { name: 'Kotha Bolbo Messager' })
    fireEvent.click(screen.getByRole('button', { name: 'Delete report' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete report' }))
    await waitFor(() => expect(screen.getByText('reports list')).toBeInTheDocument())
    expect(screen.getByText('Report deleted.')).toBeInTheDocument()
  })

  it('shows an error state for an unknown report', async () => {
    renderDetail('-does-not-exist')
    expect(await screen.findByText('Report not found.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })
})
