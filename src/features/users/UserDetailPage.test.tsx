import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import { describe, afterEach, beforeEach, expect, it } from 'vitest'
import { Route, Routes } from 'react-router-dom'
import { UserDetailPage } from './UserDetailPage'
import { loginMockAdmin, logoutMockAdmin, renderPage } from './testUtils'

const SAYEM_KEY = '-Oqq8ai-yArhDW--JBfU'
const JUBAYER_KEY = '-Oqz8hI9jK0lM1nO2pQ3'

function renderDetail(key: string) {
  return renderPage(
    <Routes>
      <Route path="/users/:key" element={<UserDetailPage />} />
      <Route path="/users" element={<div>users list</div>} />
    </Routes>,
    `/users/${key}`,
  )
}

describe('UserDetailPage (G3b–G3e)', () => {
  beforeEach(async () => {
    await loginMockAdmin()
  })

  afterEach(() => {
    logoutMockAdmin()
  })

  it('renders unmasked detail and the audit-logged note', async () => {
    renderDetail(SAYEM_KEY)
    expect(await screen.findByRole('heading', { name: 'Md Abu Sayem' })).toBeInTheDocument()
    expect(screen.getByText('md0331400@gmail.com')).toBeInTheDocument()
    expect(screen.getByText('+8801712345678')).toBeInTheDocument()
    expect(screen.getByText(/audit-logged by the backend/)).toBeInTheDocument()
    expect(screen.getByText(/read-only — the backend has no profile-edit endpoint/)).toBeInTheDocument()
    // Their review and reports from the mock data.
    expect(screen.getByText('my fvrt app..!🫶')).toBeInTheDocument()
  })

  it('blocks and unblocks via confirm dialog', async () => {
    renderDetail(SAYEM_KEY)
    await screen.findByRole('heading', { name: 'Md Abu Sayem' })
    fireEvent.click(screen.getByRole('button', { name: 'Block user' }))
    expect(await screen.findByText(/Block Md Abu Sayem\?/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Block' }))
    await waitFor(() => expect(screen.getByText('User blocked.')).toBeInTheDocument())
    expect(screen.getByText('Blocked')).toBeInTheDocument()
    // And back again.
    fireEvent.click(screen.getByRole('button', { name: 'Unblock user' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Unblock' }))
    await waitFor(() => expect(screen.getByText('User unblocked.')).toBeInTheDocument())
  })

  it('shows the blocked badge for a blocked user', async () => {
    renderDetail(JUBAYER_KEY)
    await screen.findByRole('heading', { name: 'Jubayer Ahmed' })
    expect(screen.getByText('Blocked')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Unblock user' })).toBeInTheDocument()
  })

  it('sends a password reset and explains there is no temporary password', async () => {
    renderDetail(SAYEM_KEY)
    await screen.findByRole('heading', { name: 'Md Abu Sayem' })
    fireEvent.click(screen.getByRole('button', { name: 'Send password reset' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Send reset email' }))
    await waitFor(() =>
      expect(screen.getByText('Password reset email sent to md0331400@gmail.com.')).toBeInTheDocument(),
    )
    expect(screen.getByText(/does not generate a temporary password/)).toBeInTheDocument()
  })

  it('deletes with typed confirmation and the deleteAuthUser choice', async () => {
    renderDetail(SAYEM_KEY)
    await screen.findByRole('heading', { name: 'Md Abu Sayem' })
    fireEvent.click(screen.getByRole('button', { name: 'Delete user' }))
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveTextContent('Also delete the Firebase Auth user')
    expect(dialog).toHaveTextContent('reviews and reports are not deleted')
    const deleteButton = within(dialog).getByRole('button', { name: 'Delete user' })
    expect(deleteButton).toBeDisabled()
    // The checkbox defaults to off.
    const checkbox = screen.getByLabelText(/Also delete the Firebase Auth user/)
    expect(checkbox).not.toBeChecked()
    fireEvent.click(checkbox)
    fireEvent.change(screen.getByPlaceholderText('Md Abu Sayem'), { target: { value: 'Md Abu Sayem' } })
    expect(deleteButton).toBeEnabled()
    fireEvent.click(deleteButton)
    await waitFor(() => expect(screen.getByText('users list')).toBeInTheDocument())
    await waitFor(() =>
      expect(screen.getByText('User deleted — the Firebase Auth user was also deleted.')).toBeInTheDocument(),
    )
  })

  it('shows an error state for an unknown user', async () => {
    renderDetail('-does-not-exist')
    expect(await screen.findByText('User not found.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument()
  })
})
