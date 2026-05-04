import { cva, type VariantProps } from 'class-variance-authority'
import { type HTMLAttributes } from 'react'
import { cn } from '@/lib/utils'

const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium leading-none whitespace-nowrap',
  {
    variants: {
      tone: {
        neutral:  'bg-surface-2 text-muted-foreground',
        emerald:  '',
        blue:     '',
        amber:    '',
        purple:   '',
        rose:     '',
      },
    },
    defaultVariants: { tone: 'neutral' },
  },
)

const TONE_STYLES: Record<string, React.CSSProperties> = {
  emerald: { background: 'var(--emerald-bg)', color: 'var(--emerald-fg)' },
  blue:    { background: 'var(--blue-bg)',    color: 'var(--blue-fg)' },
  amber:   { background: 'var(--amber-bg)',   color: 'var(--amber-fg)' },
  purple:  { background: 'var(--purple-bg)',  color: 'var(--purple-fg)' },
  rose:    { background: 'var(--rose-bg)',    color: 'var(--rose-fg)' },
}

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  dot?: boolean
}

export function Badge({ className, tone = 'neutral', dot, style, children, ...props }: BadgeProps) {
  const toneStyle = tone && tone !== 'neutral' ? TONE_STYLES[tone] : {}
  return (
    <span
      className={cn(badgeVariants({ tone }), className)}
      style={{ ...toneStyle, ...style }}
      {...props}
    >
      {dot && (
        <span
          className="rounded-full"
          style={{ width: 6, height: 6, background: 'currentColor' }}
        />
      )}
      {children}
    </span>
  )
}
