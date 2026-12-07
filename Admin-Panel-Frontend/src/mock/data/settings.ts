// Mock settings — from the verified backup (G7a shape).
// apkDownloadLink is absent: the backend has no setter for it (G7c only
// deletes it), so the UI must not offer a "set APK link" control.

import type { SettingsAdmin } from '../../api/types'

export const mockSettings: SettingsAdmin = {
  websiteName: 'Sayem WebStore',
  logoUrl: 'https://cdn.phototourl.com/free/2026-05-16-f4cfba89-995c-406a-a580-3a564fd1bd07.png',
  adsInitialized: true,
  adsMaxPerSlot: 2,
}
