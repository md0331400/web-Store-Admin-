import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react'

/** Label + control + hint + error wrapper. Every input in the panel uses this. */
export function Field({
  label,
  htmlFor,
  required = false,
  hint,
  error,
  children,
}: {
  label: string
  htmlFor: string
  required?: boolean
  hint?: string
  error?: string
  children: ReactNode
}) {
  return (
    <div className="field">
      <label className="field__label" htmlFor={htmlFor}>
        {label}
        {required && (
          <span className="field__required" aria-hidden="true">
            {' '}
            *
          </span>
        )}
      </label>
      {children}
      {hint && !error && <p className="field__hint">{hint}</p>}
      {error && (
        <p className="field__error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  error?: boolean
}

export function Input({ error, className = '', ...rest }: InputProps) {
  return (
    <input
      className={`input ${error ? 'input--error' : ''} ${className}`.trim()}
      aria-invalid={error || undefined}
      {...rest}
    />
  )
}

export function Textarea({
  error,
  className = '',
  ...rest
}: TextareaHTMLAttributes<HTMLTextAreaElement> & { error?: boolean }) {
  return (
    <textarea
      className={`input input--textarea ${error ? 'input--error' : ''} ${className}`.trim()}
      aria-invalid={error || undefined}
      {...rest}
    />
  )
}

export function Select({
  error,
  className = '',
  children,
  ...rest
}: SelectHTMLAttributes<HTMLSelectElement> & { error?: boolean }) {
  return (
    <select
      className={`input input--select ${error ? 'input--error' : ''} ${className}`.trim()}
      aria-invalid={error || undefined}
      {...rest}
    >
      {children}
    </select>
  )
}

/** Search input with a label for screen readers. */
export function SearchInput({
  value,
  onChange,
  placeholder = 'Search…',
  label = 'Search',
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  label?: string
}) {
  return (
    <div className="search-input">
      <label className="sr-only" htmlFor="global-search">
        {label}
      </label>
      <input
        id="global-search"
        type="search"
        className="input"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  )
}
