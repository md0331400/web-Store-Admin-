import { fireEvent, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { KOTHA_BOLBO_KEY, loginMock, renderAppsRoutes } from './test-utils'

const VALID_APK = 'https://github.com/md0331400/Sayem-WebStore/releases/download/v1/test-app.apk'
const VALID_IMAGE = 'https://cdn.phototourl.com/free/test-image.png'

function fillCreateForm() {
  fireEvent.change(screen.getByLabelText('Name *'), { target: { value: 'Test App' } })
  fireEvent.change(screen.getByLabelText('Category *'), { target: { value: 'Tools' } })
  fireEvent.change(screen.getByLabelText('Description *'), { target: { value: 'A test app.' } })
  fireEvent.change(screen.getByLabelText('Package name *'), {
    target: { value: 'com.amisayem.testapp' },
  })
  fireEvent.change(screen.getByLabelText('Version name *'), { target: { value: '1.0.0' } })
  fireEvent.change(screen.getByLabelText('Version code *'), { target: { value: '1' } })
  fireEvent.change(screen.getByLabelText('APK download URL *'), { target: { value: VALID_APK } })
  fireEvent.change(screen.getByLabelText('Icon *'), { target: { value: '🧪' } })
  fireEvent.change(screen.getByLabelText('Image URL *'), { target: { value: VALID_IMAGE } })
}

describe('AppFormPage — create', () => {
  beforeEach(async () => {
    await loginMock()
  })

  it('explains that APK upload is not supported', async () => {
    renderAppsRoutes('/apps/new')
    expect(
      await screen.findByText(/APK file upload is not supported yet/, {}, { timeout: 3000 }),
    ).toBeInTheDocument()
  })

  it('shows validation errors for an empty submit', async () => {
    renderAppsRoutes('/apps/new')
    await screen.findByText(/APK file upload is not supported yet/, {}, { timeout: 3000 })
    fireEvent.click(screen.getByRole('button', { name: 'Create app' }))
    expect(await screen.findByText('Name is required.', {}, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.getByText('Package name is required.')).toBeInTheDocument()
    expect(screen.getByText('Version code is required.')).toBeInTheDocument()
    expect(screen.getByText('Version name is required.')).toBeInTheDocument()
    expect(screen.getByText('APK download URL is required.')).toBeInTheDocument()
  })

  it('rejects a bad package name and a non-GitHub APK URL', async () => {
    renderAppsRoutes('/apps/new')
    await screen.findByText(/APK file upload is not supported yet/, {}, { timeout: 3000 })
    fireEvent.change(screen.getByLabelText('Package name *'), { target: { value: 'not a package' } })
    fireEvent.change(screen.getByLabelText('APK download URL *'), {
      target: { value: 'https://evil.example.com/app.apk' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Create app' }))
    expect(
      await screen.findByText('Must be a valid Android package id, e.g. com.example.app.', {}, { timeout: 3000 }),
    ).toBeInTheDocument()
    expect(screen.getByText(/APK files must be hosted on GitHub/)).toBeInTheDocument()
  })

  it('blocks a duplicate package name (no server-side guard, L-5)', async () => {
    renderAppsRoutes('/apps/new')
    await screen.findByText(/APK file upload is not supported yet/, {}, { timeout: 3000 })
    fillCreateForm()
    fireEvent.change(screen.getByLabelText('Package name *'), {
      target: { value: 'com.amisayem.kothabolbo' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Create app' }))
    expect(
      await screen.findByText('An app with this package name already exists.', {}, { timeout: 3000 }),
    ).toBeInTheDocument()
  })

  it('warns on a duplicate name without blocking', async () => {
    renderAppsRoutes('/apps/new')
    await screen.findByText(/APK file upload is not supported yet/, {}, { timeout: 3000 })
    fillCreateForm()
    fireEvent.change(screen.getByLabelText('Name *'), { target: { value: 'Kotha Bolbo' } })
    expect(
      await screen.findByText(/Another app already uses this name/, {}, { timeout: 3000 }),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create app' })).not.toBeDisabled()
  })

  it('creates the app and navigates to its detail page', async () => {
    renderAppsRoutes('/apps/new')
    await screen.findByText(/APK file upload is not supported yet/, {}, { timeout: 3000 })
    fillCreateForm()
    fireEvent.click(screen.getByRole('button', { name: 'Create app' }))
    expect(await screen.findByText('Test App created.', {}, { timeout: 3000 })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: /Test App/ }, { timeout: 3000 })).toBeInTheDocument()
    expect(screen.getByText('com.amisayem.testapp')).toBeInTheDocument()
    expect(screen.getByText('0')).toBeInTheDocument() // downloads start at 0
  })
})

describe('AppFormPage — edit', () => {
  beforeEach(async () => {
    await loginMock()
  })

  it('prefills the record and notes that counters are preserved', async () => {
    renderAppsRoutes(`/apps/${KOTHA_BOLBO_KEY}/edit`)
    expect(
      await screen.findByText(/Editing preserves downloads \(248\)/, {}, { timeout: 3000 }),
    ).toBeInTheDocument()
    expect((screen.getByLabelText('Name *') as HTMLInputElement).value).toBe('Kotha Bolbo')
    expect((screen.getByLabelText('Package name *') as HTMLInputElement).value).toBe(
      'com.amisayem.kothabolbo',
    )
    expect(screen.getByText(/Current public slug:/)).toBeInTheDocument()
  })

  it('warns and asks for confirmation when the name changes the slug', async () => {
    renderAppsRoutes(`/apps/${KOTHA_BOLBO_KEY}/edit`)
    await screen.findByText(/Editing preserves downloads \(248\)/, {}, { timeout: 3000 })
    fireEvent.change(screen.getByLabelText('Name *'), { target: { value: 'Kotha Bolbo 2' } })
    expect(
      await screen.findByText(/changing the name, category or package name changes the public slug/, {}, { timeout: 3000 }),
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    const dialog = await screen.findByRole('dialog', {}, { timeout: 3000 })
    expect(dialog).toHaveTextContent('Public URL will change')
    expect(dialog).toHaveTextContent('kotha-bolbo')
    fireEvent.click(screen.getByRole('button', { name: 'Save anyway' }))
    expect(
      await screen.findByText('Kotha Bolbo 2 updated. Downloads, reviews and created date were preserved.', {}, { timeout: 3000 }),
    ).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: /Kotha Bolbo 2/ }, { timeout: 3000 })).toBeInTheDocument()
    // Downloads survived the edit — no delete-and-recreate.
    expect(screen.getByText('248')).toBeInTheDocument()
  })

  it('saves a non-slug change without the confirm dialog', async () => {
    renderAppsRoutes(`/apps/${KOTHA_BOLBO_KEY}/edit`)
    await screen.findByText(/Editing preserves downloads \(248\)/, {}, { timeout: 3000 })
    fireEvent.change(screen.getByLabelText('Description *'), {
      target: { value: 'Kotha Bolbo — Talk Freely. Updated description.' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
    expect(
      await screen.findByText('Kotha Bolbo updated. Downloads, reviews and created date were preserved.', {}, { timeout: 3000 }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('shows an error state for an unknown app', async () => {
    renderAppsRoutes('/apps/-does-not-exist/edit')
    expect(await screen.findByText('App not found.', {}, { timeout: 3000 })).toBeInTheDocument()
  })
})
