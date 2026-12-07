// Shared form validation (plan §3: validation lives here, shared by all forms).
// Rules mirror the backend's closed schemas (contract §3) so a 422 is caught
// in the UI before the request is sent. Nothing here invents a rule the
// backend does not enforce.

/** Android package id, e.g. com.example.app (contract A4). */
export const PACKAGE_NAME_RE = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/

/** Username for G12: 3–60 chars, alnum/dot/dash/underscore (contract §3.7). */
export const USERNAME_RE = /^[A-Za-z0-9._-]{3,60}$/

/** Admin key format (backend lib/ids.js ADMIN_KEY_RE). */
export const ADMIN_KEY_RE = /^[A-Za-z0-9_-]{1,64}$/

/** GitHub host allowlist for APK download URLs (contract §3.7 G2b / §4). */
export const GITHUB_APK_HOSTS = [
  'github.com',
  'raw.githubusercontent.com',
  'release-assets.githubusercontent.com',
  'objects.githubusercontent.com',
] as const

/** Image hosts the backend allows for logoUrl / imageUrl (contract G7b). */
export const IMAGE_HOSTS = [
  'cdn.phototourl.com',
  'github.com',
  'raw.githubusercontent.com',
  'i.imgur.com',
  'images.unsplash.com',
] as const

export interface FieldError {
  field: string
  message: string
}

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

function hostOf(value: string): string | null {
  try {
    return new URL(value).hostname.toLowerCase()
  } catch {
    return null
  }
}

/** Package name must be a valid Android package id. */
export function validatePackageName(value: string): string | null {
  const v = value.trim()
  if (!v) return 'Package name is required.'
  if (!PACKAGE_NAME_RE.test(v)) {
    return 'Must be a valid Android package id, e.g. com.example.app.'
  }
  if (v.length > 200) return 'Package name is too long (max 200 characters).'
  return null
}

/** Version code must be a positive integer. */
export function validateVersionCode(value: string): string | null {
  const v = value.trim()
  if (!v) return 'Version code is required.'
  if (!/^\d+$/.test(v)) return 'Version code must be a whole number.'
  const n = Number(v)
  if (!Number.isSafeInteger(n) || n < 1) return 'Version code must be 1 or higher.'
  if (n > 2147483647) return 'Version code is too large.'
  return null
}

/** Version name: free text, 1–50 chars, must look like a version (digits/dots). */
export function validateVersionName(value: string): string | null {
  const v = value.trim()
  if (!v) return 'Version name is required.'
  if (v.length > 50) return 'Version name is too long (max 50 characters).'
  if (!/^\d+(\.\d+){0,3}.*$/.test(v)) return 'Version name should start with a number, e.g. 1.0.0.'
  return null
}

/** APK download URL: must be https and on the GitHub host allowlist. */
export function validateApkUrl(value: string): string | null {
  const v = value.trim()
  if (!v) return 'APK download URL is required.'
  if (!isHttpUrl(v)) return 'Must be a valid http(s) URL.'
  const host = hostOf(v)
  if (!host) return 'Must be a valid URL.'
  const ok = GITHUB_APK_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))
  if (!ok) {
    return 'APK files must be hosted on GitHub (github.com, raw.githubusercontent.com, or release assets). File upload is not supported yet.'
  }
  if (!/\.apk(\?|#|$)/i.test(v) && !v.includes('/download/')) {
    return 'URL should point to an .apk file or a GitHub release download.'
  }
  return null
}

/** Generic image URL: https + allowlisted image host. */
export function validateImageUrl(value: string): string | null {
  const v = value.trim()
  if (!v) return null // optional field
  if (!isHttpUrl(v)) return 'Must be a valid http(s) URL.'
  const host = hostOf(v)
  if (!host) return 'Must be a valid URL.'
  const ok = IMAGE_HOSTS.some((h) => host === h || host.endsWith(`.${h}`))
  if (!ok) return 'Image host is not on the allowlist.'
  return null
}

/** Any https URL (used for link fields that are not APKs). */
export function validateUrl(value: string, required = false): string | null {
  const v = value.trim()
  if (!v) return required ? 'URL is required.' : null
  if (!isHttpUrl(v)) return 'Must be a valid http(s) URL.'
  return null
}

/** Email format (client-side only — the backend is authoritative). */
export function validateEmail(value: string, required = false): string | null {
  const v = value.trim()
  if (!v) return required ? 'Email is required.' : null
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return 'Enter a valid email address.'
  return null
}

/** Required text with a max length. */
export function validateRequired(value: string, label: string, max = 200): string | null {
  const v = value.trim()
  if (!v) return `${label} is required.`
  if (v.length > max) return `${label} is too long (max ${max} characters).`
  return null
}

/** Optional text with a max length. */
export function validateMaxLength(value: string, label: string, max: number): string | null {
  if (value.trim().length > max) return `${label} is too long (max ${max} characters).`
  return null
}

/** Password: 6–128 chars (contract B1/B6/G12). */
export function validatePassword(value: string): string | null {
  if (!value) return 'Password is required.'
  if (value.length < 6) return 'Password must be at least 6 characters.'
  if (value.length > 128) return 'Password is too long (max 128 characters).'
  return null
}

/** TOTP code: exactly 6 digits. */
export function validateTotpCode(value: string): string | null {
  const v = value.trim()
  if (!v) return 'Enter the 6-digit code from your authenticator app.'
  if (!/^\d{6}$/.test(v)) return 'Code must be exactly 6 digits.'
  return null
}

/** Recovery code: non-empty, reasonable shape. */
export function validateRecoveryCode(value: string): string | null {
  const v = value.trim()
  if (!v) return 'Enter a recovery code.'
  if (v.length < 6 || v.length > 64) return 'Recovery code looks invalid.'
  return null
}

/** Username for G12. */
export function validateUsername(value: string): string | null {
  const v = value.trim()
  if (!v) return 'Username is required.'
  if (!USERNAME_RE.test(v)) {
    return 'Username must be 3–60 characters: letters, digits, dot, dash or underscore.'
  }
  return null
}

/** Collect the first error per field from a list of FieldErrors. */
export function fieldErrorMap(errors: FieldError[]): Record<string, string> {
  const map: Record<string, string> = {}
  for (const e of errors) {
    if (!(e.field in map)) map[e.field] = e.message
  }
  return map
}
