import { describe, expect, it } from 'vitest'
import { mockApps } from './mock/data/apps'
import { mockUsers } from './mock/data/users'
import { validatePackageName, validateApkUrl, validateVersionCode } from './lib/validation'
import { formatNumber, formatRelative } from './lib/format'

describe('scaffold smoke', () => {
  it('ships the 11 mock apps from the verified backup', () => {
    expect(mockApps).toHaveLength(11)
    expect(mockApps.reduce((s, a) => s + a.downloads, 0)).toBe(396)
    for (const app of mockApps) {
      expect(app.name).toBeTruthy()
      expect(app.link).toMatch(/^https:\/\/github\.com\//)
      expect(app.packageName).toBeTruthy()
      expect(app.versionCode).toBeGreaterThan(0)
    }
  })

  it('ships 18 mock users', () => {
    expect(mockUsers).toHaveLength(18)
  })

  it('validates package names', () => {
    expect(validatePackageName('com.amisayem.kothabolbo')).toBeNull()
    expect(validatePackageName('not a package')).not.toBeNull()
    expect(validatePackageName('')).not.toBeNull()
  })

  it('validates APK URLs against the GitHub allowlist', () => {
    expect(
      validateApkUrl('https://github.com/md0331400/Sayem-WebStore/releases/download/x/app.apk'),
    ).toBeNull()
    expect(validateApkUrl('https://evil.example.com/app.apk')).not.toBeNull()
  })

  it('validates version codes', () => {
    expect(validateVersionCode('1')).toBeNull()
    expect(validateVersionCode('0')).not.toBeNull()
    expect(validateVersionCode('abc')).not.toBeNull()
  })

  it('formats numbers and relative times', () => {
    expect(formatNumber(1234)).toBe('1,234')
    expect(formatRelative(Date.now() - 30_000)).toBe('just now')
  })
})
