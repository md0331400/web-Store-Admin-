// ApiError + error-code → UI message map (contract §1.1, §7).
// Every backend failure is {error: {code, message, requestId, details?}}.
// The client maps it to this typed error; UI code switches on `status` and
// `code` only — never on free-text messages.

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly requestId?: string
  readonly details?: Record<string, unknown>
  readonly retryAfterSeconds?: number

  constructor(
    status: number,
    code: string,
    message: string,
    opts: {
      requestId?: string
      details?: Record<string, unknown>
      retryAfterSeconds?: number
    } = {},
  ) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.requestId = opts.requestId
    this.details = opts.details
    this.retryAfterSeconds = opts.retryAfterSeconds
  }

  /** Field-level validation errors from a 422 (details.fields). */
  get fields(): { field: string; rule: string }[] {
    const raw = this.details?.fields
    if (!Array.isArray(raw)) return []
    return raw
      .filter(
        (f): f is { field: string; rule: string } =>
          typeof f === 'object' && f !== null && typeof (f as { field?: unknown }).field === 'string',
      )
      .map((f) => ({ field: f.field, rule: String(f.rule ?? '') }))
  }
}

/** A network failure (offline, DNS, timeout) — distinct from an HTTP error. */
export class NetworkError extends Error {
  constructor(message = 'Network error — check your connection and try again.') {
    super(message)
    this.name = 'NetworkError'
  }
}

/** Friendly one-line message for a status code. Used as a fallback when the
 *  backend message is missing or too technical. */
export function statusMessage(status: number): string {
  switch (status) {
    case 400:
      return 'The request was invalid. Check the form and try again.'
    case 401:
      return 'Your session expired or the credentials are wrong. Sign in again.'
    case 403:
      return 'You do not have permission for this action.'
    case 404:
      return 'The requested item was not found.'
    case 405:
      return 'This action is not allowed on that resource.'
    case 409:
      return 'This conflicts with the current state. Refresh and try again.'
    case 410:
      return 'This app is unpublished.'
    case 413:
      return 'The request is too large.'
    case 422:
      return 'Some fields are invalid. Check the highlighted fields.'
    case 429:
      return 'Too many requests. Wait a moment and try again.'
    case 500:
      return 'The server hit an error. Try again in a moment.'
    case 501:
      return 'This action is not supported by the backend.'
    case 502:
    case 503:
      return 'The backend is unavailable right now. Try again in a moment.'
    default:
      return 'Something went wrong. Try again.'
  }
}

/** Human explanation for the backend error codes the panel can meet.
 *  `code` is the kebab-case code from the envelope. */
export function codeMessage(code: string): string | undefined {
  const map: Record<string, string> = {
    'invalid-credentials': 'Invalid credentials. Check the identifier and password.',
    'account-blocked': 'This admin account is blocked. Contact the owner.',
    'admin-not-trusted': 'This admin is not in the trusted admin list. Check the backend configuration.',
    'admin-not-found': 'Admin record not found. The admin must exist in the database first.',
    'totp-enrollment-required':
      'No admin is enrolled in two-factor authentication yet. Run the TOTP bootstrap script on the server machine first.',
    'totp-already-enrolled': 'Two-factor authentication is already active. Use the reset script to start over.',
    'totp-pending-exists': 'A pending enrollment already exists. Confirm it or wait for it to expire.',
    'totp-invalid': 'The code is wrong or expired. Try a fresh code from your authenticator app.',
    'recovery-invalid': 'That recovery code is wrong or already used.',
    'challenge-expired': 'The login challenge expired. Sign in again.',
    'challenge-consumed': 'This login attempt was already used. Sign in again.',
    'not-allowlisted': 'This admin UID is not allowlisted on the backend.',
    'missing-capability': 'Your admin account lacks the capability for this action.',
    'validation-failed': 'Some fields are invalid. Check the highlighted fields.',
    'unexpected-field': 'The request included a field the backend does not accept.',
    'rate-limit': 'Too many requests. Wait and try again.',
    'idempotency-conflict': 'This action was already submitted with different data. Start over.',
    'state-conflict': 'The previous attempt is still running. Wait a few seconds.',
    'app-not-found': 'App not found.',
    'user-not-found': 'User not found.',
    'duplicate-review': 'A review already exists for this app.',
    'field-not-supported': 'This field cannot be changed through the API.',
    'totp-key-mismatch': 'The backend TOTP key does not match the stored secret. Check the server configuration.',
    'backend-unavailable': 'The backend is unavailable. Check the server configuration.',
    'env-verifier-revoked': 'The break-glass password was revoked. Use the current admin password.',
  }
  return map[code]
}

/** The message to show the user for any thrown error. */
export function userMessage(error: unknown): string {
  if (error instanceof ApiError) {
    return codeMessage(error.code) ?? error.message ?? statusMessage(error.status)
  }
  if (error instanceof NetworkError) return error.message
  if (error instanceof Error) return error.message
  return 'Something went wrong. Try again.'
}
