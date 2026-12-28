import type { ReactNode } from 'react'

export function PageHeader({
  title,
  description,
  actions,
  meta,
  eyebrow,
}: {
  title: string
  description?: string
  actions?: ReactNode
  eyebrow?: string
  meta?: ReactNode
}) {
  return (
    <div className="mb-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="overline mb-2">{eyebrow ?? 'Your logistics workspace'}</p>
          <h1 className="text-[22px] font-semibold leading-tight tracking-[-0.025em] text-ink sm:text-[27px]">
            {title}
          </h1>
          {description && <p className="mt-1 text-[13.5px] text-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {meta && <div className="mt-4 flex flex-wrap items-center gap-2.5">{meta}</div>}
    </div>
  )
}
