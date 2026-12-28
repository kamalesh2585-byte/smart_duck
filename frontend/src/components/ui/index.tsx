import { cloneElement, isValidElement, useEffect, useId, useRef } from 'react'
import { createPortal } from 'react-dom'
import type {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  CSSProperties,
  SelectHTMLAttributes,
} from 'react'
import { X } from 'lucide-react'
import { initials, label, statusTone, type Tone } from '../../lib/format'

export function BrandMark({
  className = 'h-8 w-8',
  inverted = false,
}: {
  className?: string
  inverted?: boolean
}) {
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-md ${
        inverted
          ? 'border border-white/15 bg-white/10 text-white'
          : 'bg-accent text-white shadow-control'
      } ${className}`}
      aria-hidden="true"
    >
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none">
        <path
          d="M3.5 9.5L12 4.5l8.5 5v10h-17v-10z"
          stroke="currentColor"
          strokeWidth="1.75"
          strokeLinejoin="round"
        />
        <rect x="6.75" y="12.5" width="3.5" height="7" rx="0.75" fill="currentColor" />
        <rect
          x="13.75"
          y="12.5"
          width="3.5"
          height="7"
          rx="0.75"
          fill="currentColor"
          opacity="0.55"
        />
      </svg>
    </span>
  )
}

export function Card({
  title,
  subtitle,
  eyebrow,
  action,
  children,
  className = '',
  bodyClassName = '',
  padded = true,
}: {
  title?: string
  subtitle?: string
  eyebrow?: string
  action?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
  padded?: boolean
}) {
  const hasHeader = Boolean(title || action || eyebrow)
  const innerClass = padded ? `card-body ${bodyClassName}` : bodyClassName
  return (
    <section className={`card ${className}`}>
      {hasHeader && (
        <div className="card-header">
          <div className="min-w-0">
            {eyebrow && <p className="mb-0.5 text-[11px] font-medium text-muted">{eyebrow}</p>}
            {title && <h2 className="card-title">{title}</h2>}
            {subtitle && <p className="mt-0.5 text-[12.5px] text-muted">{subtitle}</p>}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      <div className={hasHeader ? innerClass : bodyClassName || innerClass}>{children}</div>
    </section>
  )
}

const BADGE_STYLES: Record<Tone, string> = {
  neutral: 'bg-gray-100 text-gray-700 ring-gray-200',
  accent: 'bg-accent-soft text-accent ring-orange-200/80',
  success: 'bg-success-soft text-success ring-emerald-200/80',
  warning: 'bg-warning-soft text-warning ring-amber-200/90',
  danger: 'bg-danger-soft text-danger ring-red-200/80',
}

const DOT_STYLES: Record<Tone, string> = {
  neutral: 'bg-gray-400',
  accent: 'bg-accent',
  success: 'bg-success',
  warning: 'bg-amber-600',
  danger: 'bg-danger',
}

const BAR_STYLES: Record<Tone, string> = {
  neutral: 'bg-gray-400',
  accent: 'bg-accent',
  success: 'bg-success',
  warning: 'bg-amber-500',
  danger: 'bg-danger',
}

export function StatusDot({ tone = 'neutral', pulse = false }: { tone?: Tone; pulse?: boolean }) {
  return (
    <span
      className={`inline-block h-1.5 w-1.5 shrink-0 rounded-full ${DOT_STYLES[tone]} ${pulse ? 'animate-pulse-ring' : ''}`}
    />
  )
}

export function Badge({
  value,
  tone,
  text,
  dot = false,
  className = '',
}: {
  value: string
  tone?: Tone
  text?: string
  dot?: boolean
  className?: string
}) {
  const resolved = tone ?? statusTone(value)
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11.5px] font-medium leading-[18px] whitespace-nowrap ring-1 ring-inset ${BADGE_STYLES[resolved]} ${className}`}
    >
      {dot && <StatusDot tone={resolved} />}
      {text ?? label(value)}
    </span>
  )
}

export function Progress({
  value,
  tone = 'accent',
  className = '',
}: {
  value: number
  tone?: Tone
  className?: string
}) {
  const clamped = Math.max(0, Math.min(100, value))
  return (
    <div
      className={`h-1.5 w-full overflow-hidden rounded-full bg-gray-100 ${className}`}
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={`h-full rounded-full transition-[width] duration-300 ${BAR_STYLES[tone]}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  )
}

export function StepBadge({ children, done = false }: { children: ReactNode; done?: boolean }) {
  return (
    <span
      className={`tabular inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold ${
        done ? 'bg-success-soft text-success' : 'bg-accent-soft text-accent'
      }`}
    >
      {children}
    </span>
  )
}

export function Avatar({
  name,
  size = 'md',
  tone = 'light',
}: {
  name: string
  size?: 'sm' | 'md'
  tone?: 'light' | 'dark'
}) {
  const colors =
    tone === 'dark' ? 'border-white/15 bg-white/10 text-white' : 'border-line bg-gray-100 text-ink'
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full border font-semibold tracking-tight ${colors} ${
        size === 'sm' ? 'h-7 w-7 text-[11px]' : 'h-8 w-8 text-xs'
      }`}
    >
      {initials(name)}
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
      aria-busy={loading || undefined}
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
      <label
        className="label"
        htmlFor={
          isValidElement<{ id?: string }>(children)
            ? (children.props.id ?? generatedId)
            : generatedId
        }
      >
        {labelText}
      </label>
      {control}
      {error ? (
        <p id={descriptionId} className="mt-1.5 text-xs text-danger">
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
  const titleId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  useEffect(() => {
    if (!open) return
    const previousFocus = document.activeElement as HTMLElement | null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const dialog = dialogRef.current
    const focusable = () =>
      Array.from(
        dialog?.querySelectorAll<HTMLElement>(
          'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex="0"]',
        ) ?? [],
      ).filter((element) => element.getClientRects().length > 0)
    const firstControl = dialog?.querySelector<HTMLElement>(
      'input:not(:disabled), select:not(:disabled), textarea:not(:disabled)',
    )
    ;(firstControl ?? dialog)?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        closeRef.current()
        return
      }
      if (event.key !== 'Tab') return
      const controls = focusable()
      const first = controls[0]
      const last = controls[controls.length - 1]
      if (!first) {
        event.preventDefault()
        dialog?.focus()
        return
      }
      if (
        event.shiftKey &&
        (document.activeElement === first || document.activeElement === dialog)
      ) {
        event.preventDefault()
        last?.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previousOverflow
      previousFocus?.focus()
    }
  }, [open])
  if (!open) return null
  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4 backdrop-blur-[3px] animate-fade-in"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={`w-full ${width} overflow-hidden rounded-2xl border border-line bg-surface shadow-popover outline-none`}
      >
        <div className="flex items-center justify-between border-b border-line px-6 py-5">
          <div>
            <p className="overline mb-1">Dockline workspace</p>
            <h3 id={titleId} className="text-[17px] font-semibold tracking-tight text-ink">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="rounded-full bg-subtle p-2 text-muted transition-colors hover:bg-gray-100 hover:text-ink"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[65vh] overflow-y-auto p-6 scrollbar-thin">{children}</div>
        {footer && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-line bg-subtle px-6 py-4">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body,
  )
}

const STAT_ICON_STYLES: Record<Tone, string> = {
  neutral: 'text-muted',
  accent: 'text-accent',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
}

export function StatCard({
  title,
  value,
  caption,
  icon,
  tone = 'neutral',
  progress,
}: {
  title: string
  value: string | number
  caption?: string
  icon?: ReactNode
  tone?: Tone
  progress?: number
}) {
  return (
    <div
      className="stat-card card flex flex-col justify-between p-5 transition-colors duration-150"
      style={
        {
          '--stat-color':
            tone === 'accent'
              ? '#C64B16'
              : tone === 'success'
                ? '#0F7A52'
                : tone === 'warning'
                  ? '#B45309'
                  : '#cdd2c4',
        } as CSSProperties
      }
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-[12.5px] font-medium text-muted">{title}</p>
        {icon && <span className={`stat-icon shrink-0 ${STAT_ICON_STYLES[tone]}`}>{icon}</span>}
      </div>
      <div className="mt-3">
        <p className="tabular text-[32px] font-semibold leading-none tracking-[-0.03em] text-ink">
          {value}
        </p>
        {caption && <p className="mt-2 truncate text-xs text-muted">{caption}</p>}
        {progress !== undefined && <Progress value={progress} tone={tone} className="mt-3" />}
      </div>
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
      {icon && (
        <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg border border-line bg-subtle text-muted">
          {icon}
        </div>
      )}
      <p className="text-[13.5px] font-medium text-ink">{title}</p>
      {description && <p className="mt-1 max-w-sm text-[12.5px] text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Skeleton({ className = 'h-4 w-full' }: { className?: string }) {
  return <div className={`animate-pulse rounded bg-gray-200/70 ${className}`} aria-hidden="true" />
}

export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <div
      className="flex items-center justify-center gap-2.5 py-12 text-[13px] text-muted"
      role="status"
    >
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-gray-200 border-t-accent" />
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
    info: 'border-orange-200/80 bg-accent-soft text-orange-900',
    success: 'border-emerald-200/80 bg-success-soft text-emerald-900',
    warning: 'border-amber-200/90 bg-warning-soft text-amber-900',
    error: 'border-red-200/80 bg-danger-soft text-red-900',
  }
  return (
    <div className={`rounded-md border px-3.5 py-2.5 text-[13px] leading-relaxed ${styles[type]}`}>
      {children}
    </div>
  )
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
    <div className="segmented-tabs" role="tablist">
      {items.map((item) => {
        const isActive = active === item.value
        return (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(item.value)}
            className={`segmented-tab flex items-center gap-2 ${
              isActive ? 'text-ink' : 'hover:text-charcoal'
            }`}
          >
            {item.label}
            {item.count !== undefined && (
              <span
                className={`tabular rounded-full px-1.5 py-px text-[11px] font-medium ${
                  isActive ? 'bg-gray-900/10 text-ink' : 'bg-gray-100 text-muted'
                }`}
              >
                {item.count}
              </span>
            )}
          </button>
        )
      })}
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
    <div className="table-wrap overflow-x-auto scrollbar-thin">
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
              <td colSpan={headers.length} className="py-12 text-center text-[13px] text-muted">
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
    <dl className="grid grid-cols-1 gap-x-6 gap-y-3.5 sm:grid-cols-2">
      {items.map((item) => (
        <div key={item.label}>
          <dt className="text-xs text-muted">{item.label}</dt>
          <dd className="mt-0.5 text-[13px] font-medium text-ink">{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}
