import { fireEvent, screen, waitFor } from '@testing-library/react'
import { describe, afterEach, beforeEach, expect, it } from 'vitest'
import { Route, Routes } from 'react-router-dom'
import { CreateUserPage } from './CreateUserPage'
import { loginMockAdmin, logoutMockAdmin, renderPage } from './testUtils'

function renderCreate() {
  return renderPage(
    <Routes>
      <Route path="/users/new" element={<CreateUserPage />} />
      <Route path="/users/:key" element={<div>user detail</div>} />
    </Routes>,
    '/users/new',
  )
}

describe('CreateUserPage (G3f)', () => {
  beforeEach(async () => {
    await loginMockAdmin()
  })

  afterEach(() => {
    logoutMockAdmin()
  })

  it('explains there is no password field and warns about a missing email', async () => {
    renderCreate()
    expect(await screen.findByText(/random password that is never shown/)).toBeInTheDocument()
    expect(screen.getByText(/no usable login until an email/)).toBeInTheDocument()
  })

  it('validates name and email', async () => {
    renderCreate()
    await screen.findByText('New user')
    fireEvent.change(screen.getByLabelText(/Email/), { target: { value: 'not-an-email' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create user' }))
    expect(await screen.findByText('Name is required.')).toBeInTheDocument()
    expect(screen.getByText('Enter a valid email address.')).toBeInTheDocument()
  })

  it('rejects a duplicate email against the loaded list', async () => {
    renderCreate()
    await screen.findByText('New user')
    fireEvent.change(screen.getByLabelText(/Name/), { target: { value: 'Test Person' } })
    fireEvent.change(screen.getByLabelText(/Email/), { target: { value: 'md0331400@gmail.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create user' }))
    expect(await screen.findByText('A user with this email already exists.')).toBeInTheDocument()
  })

  it('creates the user and navigates to the new detail page', async () => {
    renderCreate()
    await screen.findByText('New user')
    fireEvent.change(screen.getByLabelText(/Name/), { target: { value: 'Test Person' } })
    fireEvent.change(screen.getByLabelText(/Email/), { target: { value: 'test.person@example.com' } })
    fireEvent.change(screen.getByLabelText(/Phone/), { target: { value: '+8801711111111' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create user' }))
    await waitFor(() => expect(screen.getByText('user detail')).toBeInTheDocument())
    expect(screen.getByText('User created.')).toBeInTheDocument()
  })
})
