import { cloneElement, isValidElement, useId } from 'react'
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from 'react'
import { X } from 'lucide-react'
import { label, statusTone, type Tone } from '../../lib/format'

export function Card({
  title,
  subtitle,
  action,
  children,
  className = '',
  bodyClassName = '',
}: {
  title?: string
  subtitle?: string
  action?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
}) {
  return (
    <section className={`card ${className}`}>
      {(title || action) && (
        <div className="card-header">
          <div>
            {title && <h2 className="card-title">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
          </div>
          {action}
        </div>
      )}
      <div
        className={title || action ? `card-body ${bodyClassName}` : bodyClassName || 'card-body'}
      >
        {children}
      </div>
    </section>
  )
}

export function Badge({
  value,
  tone,
  text,
  dot = false,
}: {
  value: string
  tone?: Tone
  text?: string
  dot?: boolean
}) {
  const resolved = tone ?? statusTone(value)
  const classes: Record<Tone, string> = {
    neutral: 'border-line bg-canvas text-charcoal',
    accent: 'border-accent/20 bg-accent-soft text-accent',
    success: 'border-success/20 bg-success-soft text-success',
    warning: 'border-warning/25 bg-warning-soft text-warning',
    danger: 'border-danger/20 bg-danger-soft text-danger',
  }
  const dotClasses: Record<Tone, string> = {
    neutral: 'bg-muted',
    accent: 'bg-accent',
    success: 'bg-success',
    warning: 'bg-warning',
    danger: 'bg-danger',
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${classes[resolved]}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${dotClasses[resolved]}`} />}
      {text ?? label(value)}
    </span>
  )
}

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger'
  size?: 'sm' | 'md'
  loading?: boolean
}

export function Button({
  variant = 'secondary',
  size = 'md',
  loading = false,
  className = '',
  children,
  disabled,
  ...rest
}: ButtonProps) {
  const variants = {
    primary: 'btn-primary',
    secondary: 'btn-secondary',
    ghost: 'btn-ghost',
    danger: 'btn-danger',
  }
  return (
    <button
      className={`${variants[variant]} ${size === 'sm' ? 'btn-sm' : ''} ${className}`}
      disabled={disabled || loading}
      {...rest}
    >
      {loading && (
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      )}
      {children}
    </button>
  )
}

export function Field({
  labelText,
  hint,
  error,
  children,
}: {
  labelText: string
  hint?: string
  error?: string
  children: ReactNode
}) {
  const generatedId = useId()
  const descriptionId = `${generatedId}-description`
  const control =
    isValidElement<{ id?: string; 'aria-describedby'?: string }>(children) &&
    (children.type === Input || children.type === Select)
      ? cloneElement(children, {
          id: children.props.id ?? generatedId,
          'aria-describedby': hint || error ? descriptionId : children.props['aria-describedby'],
        })
      : children
  return (
    <div>
      <label className="label" htmlFor={generatedId}>
        {labelText}
      </label>
      {control}
      {error ? (
        <p id={descriptionId} className="mt-1 text-xs text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={descriptionId} className="field-hint">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...props} className={`input ${props.className ?? ''}`} />
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...props} className={`input ${props.className ?? ''}`} />
}

export function Modal({
  open,
  title,
  onClose,
  children,
  footer,
  width = 'max-w-lg',
}: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  width?: string
}) {
  if (!open) return null
  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-ink/40 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className={`w-full ${width} rounded-lg border border-line bg-surface shadow-popover`}>
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h3 className="text-sm font-semibold text-ink">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="text-muted hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto p-5 scrollbar-thin">{children}</div>
        {footer && (
          <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>
        )}
      </div>
    </div>
  )
}

export function StatCard({
  title,
  value,
  caption,
  icon,
  tone = 'neutral',
}: {
  title: string
  value: string | number
  caption?: string
  icon?: ReactNode
  tone?: Tone
}) {
  const accents: Record<Tone, string> = {
    neutral: 'text-ink',
    accent: 'text-accent',
    success: 'text-success',
    warning: 'text-warning',
    danger: 'text-danger',
  }
  return (
    <div className="card p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-wide text-muted">{title}</p>
        {icon && <span className={`${accents[tone]}`}>{icon}</span>}
      </div>
      <p className="mono mt-2 text-2xl font-semibold tracking-tight text-ink">{value}</p>
      {caption && <p className="mt-1 text-xs text-muted">{caption}</p>}
    </div>
  )
}

export function EmptyState({
  title,
  description,
  icon,
  action,
}: {
  title: string
  description?: string
  icon?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
      {icon && <div className="mb-3 text-muted">{icon}</div>}
      <p className="text-sm font-medium text-ink">{title}</p>
      {description && <p className="mt-1 max-w-sm text-xs text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted" role="status">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-line-strong border-t-accent" />
      {label}
    </div>
  )
}

export function Alert({
  type = 'info',
  children,
}: {
  type?: 'info' | 'success' | 'warning' | 'error'
  children: ReactNode
}) {
  const styles = {
    info: 'border-accent/20 bg-accent-soft text-accent',
    success: 'border-success/20 bg-success-soft text-success',
    warning: 'border-warning/25 bg-warning-soft text-warning',
    error: 'border-danger/20 bg-danger-soft text-danger',
  }
  return <div className={`rounded-md border px-3.5 py-2.5 text-sm ${styles[type]}`}>{children}</div>
}

export function Tabs<T extends string>({
  items,
  active,
  onChange,
}: {
  items: { value: T; label: string; count?: number }[]
  active: T
  onChange: (value: T) => void
}) {
  return (
    <div className="flex gap-1 border-b border-line" role="tablist">
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          role="tab"
          aria-selected={active === item.value}
          onClick={() => onChange(item.value)}
          className={`border-b-2 px-3.5 py-2 text-sm font-medium transition-colors ${
            active === item.value
              ? 'border-accent text-ink'
              : 'border-transparent text-muted hover:text-charcoal'
          }`}
        >
          {item.label}
          {item.count !== undefined && (
            <span className="mono ml-2 rounded bg-canvas px-1.5 py-0.5 text-xs text-muted">
              {item.count}
            </span>
          )}
        </button>
      ))}
    </div>
  )
}

export function DataTable({
  headers,
  children,
  empty,
}: {
  headers: string[]
  children: ReactNode
  empty?: boolean
}) {
  return (
    <div className="overflow-x-auto scrollbar-thin">
      <table className="table">
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header}>{header}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {empty ? (
            <tr>
              <td colSpan={headers.length} className="py-10 text-center text-sm text-muted">
                No records found
              </td>
            </tr>
          ) : (
            children
          )}
        </tbody>
      </table>
    </div>
  )
}

export function KeyValue({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">
      {items.map((item) => (
        <div key={item.label}>
          <dt className="text-xs text-muted">{item.label}</dt>
          <dd className="mt-0.5 text-sm font-medium text-ink">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}
