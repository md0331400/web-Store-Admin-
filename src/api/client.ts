// Fetch wrapper for the backend API (contract §1, §7).
// - Base URL from config (no localStorage/window override).
// - Bearer session token from sessionStorage on /v1/admin/* calls.
// - Error envelope → ApiError; 429 honours Retry-After; 30 s timeout.
// - Idempotency-Key header on the required creates (G2b, G3f, G6b).
// - Never sends a field the contract does not declare.

import { config } from '../config'
import { ApiError, NetworkError, statusMessage } from '../lib/errors'

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  body?: unknown
  /** Bearer token override; defaults to the stored session token. */
  token?: string | null
  /** Idempotency key for the required creates (16–64 chars, [0-9a-fA-F-]). */
  idempotencyKey?: string
  /** Extra headers. */
  headers?: Record<string, string>
  /** Set false to skip the Authorization header entirely (public pre-auth calls). */
  auth?: boolean
}

export function newIdempotencyKey(): string {
  return crypto.randomUUID()
}

/** The stored admin session token, or null. */
export function getStoredToken(): string | null {
  try {
    return sessionStorage.getItem(config.sessionStorageKey)
  } catch {
    return null
  }
}

export function storeToken(token: string): void {
  try {
    sessionStorage.setItem(config.sessionStorageKey, token)
  } catch {
    // sessionStorage unavailable (private mode) — the in-memory token still works for this tab.
  }
}

export function clearStoredToken(): void {
  try {
    sessionStorage.removeItem(config.sessionStorageKey)
    sessionStorage.removeItem(config.challengeStorageKey)
  } catch {
    // ignore
  }
}

function buildUrl(path: string, query?: Record<string, string | number | boolean | undefined>): string {
  const url = new URL(path, config.apiBaseUrl)
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== '') url.searchParams.set(key, String(value))
    }
  }
  return url.toString()
}

function parseRetryAfter(res: Response): number | undefined {
  const raw = res.headers.get('Retry-After')
  if (!raw) return undefined
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? n : undefined
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions & { query?: Record<string, string | number | boolean | undefined> } = {},
): Promise<T> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), config.requestTimeoutMs)
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'X-Request-Id': `req_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
      ...(options.headers ?? {}),
    }
    if (options.auth !== false) {
      const token = options.token === undefined ? getStoredToken() : options.token
      if (token) headers.Authorization = `Bearer ${token}`
    }
    if (options.idempotencyKey) headers['Idempotency-Key'] = options.idempotencyKey

    const res = await fetch(buildUrl(path, options.query), {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: controller.signal,
    })

    if (res.status === 204) return undefined as T

    const text = await res.text()
    let data: unknown = null
    if (text) {
      try {
        data = JSON.parse(text) as unknown
      } catch {
        data = null
      }
    }

    if (!res.ok) {
      const err = (data as { error?: { code?: string; message?: string; details?: Record<string, unknown> } } | null)
        ?.error
      throw new ApiError(res.status, err?.code ?? 'http-error', err?.message ?? statusMessage(res.status), {
        requestId: res.headers.get('X-Request-Id') ?? undefined,
        details: err?.details,
        retryAfterSeconds: parseRetryAfter(res),
      })
    }
    return data as T
  } catch (error) {
    if (error instanceof ApiError) throw error
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new NetworkError('The request timed out. The backend can take ~15 s — try again.')
    }
    if (error instanceof TypeError) {
      throw new NetworkError('Could not reach the backend. Check your connection and try again.')
    }
    throw error
  } finally {
    clearTimeout(timer)
  }
}

/** A request expected to return a file download (G11 export). Returns the raw Response. */
export async function apiDownload(path: string, token?: string | null): Promise<Response> {
  const headers: Record<string, string> = {}
  const t = token === undefined ? getStoredToken() : token
  if (t) headers.Authorization = `Bearer ${t}`
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), config.requestTimeoutMs)
  try {
    const res = await fetch(buildUrl(path), { headers, signal: controller.signal })
    if (!res.ok) {
      const text = await res.text().catch(() => '')
      let code = 'http-error'
      let message = statusMessage(res.status)
      try {
        const parsed = JSON.parse(text) as { error?: { code?: string; message?: string } }
        if (parsed.error) {
          code = parsed.error.code ?? code
          message = parsed.error.message ?? message
        }
      } catch {
        // keep defaults
      }
      throw new ApiError(res.status, code, message, {
        requestId: res.headers.get('X-Request-Id') ?? undefined,
      })
    }
    return res
  } catch (error) {
    if (error instanceof ApiError) throw error
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new NetworkError('The request timed out. Try again.')
    }
    if (error instanceof TypeError) {
      throw new NetworkError('Could not reach the backend. Check your connection and try again.')
    }
    throw error
  } finally {
    clearTimeout(timer)
  }
}
