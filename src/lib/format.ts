// Formatting helpers: dates, numbers, masked values, relative time.
// Uses Intl only — no date library (plan §2).

const dateFmt = new Intl.DateTimeFormat('en-GB', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
})

const dateTimeFmt = new Intl.DateTimeFormat('en-GB', {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

const timeFmt = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

const numFmt = new Intl.NumberFormat('en-US')

/** Accepts a ms epoch, a seconds epoch, or an ISO string. Returns '—' for bad input. */
export function formatDate(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—'
  const ms = typeof value === 'string' ? Date.parse(value) : value < 1e12 ? value * 1000 : value
  if (!Number.isFinite(ms)) return '—'
  return dateFmt.format(new Date(ms))
}

/** Full date + time, same input rules as formatDate. */
export function formatDateTime(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—'
  const ms = typeof value === 'string' ? Date.parse(value) : value < 1e12 ? value * 1000 : value
  if (!Number.isFinite(ms)) return '—'
  return dateTimeFmt.format(new Date(ms))
}

/** Time of day (HH:MM:SS) from a ms epoch. */
export function formatTime(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—'
  return timeFmt.format(new Date(value))
}

/** 396 → "396"; 1234 → "1,234". */
export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  return numFmt.format(value)
}

/** Compact count: 1,234 → "1.2k"; 396 → "396". */
export function formatCompact(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  if (value < 1000) return String(value)
  if (value < 1_000_000) return `${(value / 1000).toFixed(1).replace(/\.0$/, '')}k`
  return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
}

/** Relative time: "5 min ago", "2 h ago", "3 days ago", "just now". */
export function formatRelative(value: number | null | undefined, now = Date.now()): string {
  if (value === null || value === undefined) return '—'
  const diff = now - value
  if (diff < 0) return 'in the future'
  if (diff < 60_000) return 'just now'
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} min ago`
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} h ago`
  if (diff < 30 * 86_400_000) return `${Math.floor(diff / 86_400_000)} days ago`
  return formatDate(value)
}

/** "1 h 24 min" countdown from remaining seconds. */
export function formatCountdown(seconds: number): string {
  if (seconds <= 0) return 'expired'
  const h = Math.floor(seconds / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  const s = seconds % 60
  if (h > 0) return `${h} h ${m} min`
  if (m > 0) return `${m} min ${s} s`
  return `${s} s`
}

/** Mask an email the way the backend does: "m***@gmail.com". */
export function maskEmail(email: string | null | undefined): string {
  if (!email) return '—'
  const at = email.indexOf('@')
  if (at <= 1) return '***'
  return `${email[0]}***${email.slice(at)}`
}

/** Mask a name: "Md Abu Sayem" → "M*** S***". */
export function maskName(name: string | null | undefined): string {
  if (!name) return '—'
  return name
    .split(' ')
    .map((part) => (part.length <= 1 ? part : `${part[0]}***`))
    .join(' ')
}

/** Mask a phone number, keeping the last 3 digits: "+8801*********123". */
export function maskPhone(phone: string | null | undefined): string {
  if (!phone) return '—'
  if (phone.length <= 4) return '****'
  return `${phone.slice(0, 2)}${'*'.repeat(Math.max(0, phone.length - 5))}${phone.slice(-3)}`
}

/** Truncate with an ellipsis. */
export function truncate(text: string, max = 80): string {
  if (text.length <= max) return text
  return `${text.slice(0, max - 1)}…`
}

/** Average rating display: 3.3 → "3.3"; null → "—". */
export function formatRating(average: number | null | undefined, count?: number | null): string {
  if (average === null || average === undefined || !Number.isFinite(average)) return '—'
  const base = average.toFixed(1)
  return count !== undefined && count !== null ? `${base} (${formatNumber(count)})` : base
}
