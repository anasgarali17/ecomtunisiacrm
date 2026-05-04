import { ArrowDownRight, ArrowUpRight, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

export type KpiTone = 'emerald' | 'blue' | 'amber' | 'purple' | 'rose'

const TONE: Record<KpiTone, { bg: string; fg: string }> = {
  emerald: { bg: 'var(--emerald-bg)', fg: 'var(--emerald-fg)' },
  blue:    { bg: 'var(--blue-bg)',    fg: 'var(--blue-fg)' },
  amber:   { bg: 'var(--amber-bg)',   fg: 'var(--amber-fg)' },
  purple:  { bg: 'var(--purple-bg)',  fg: 'var(--purple-fg)' },
  rose:    { bg: 'var(--rose-bg)',    fg: 'var(--rose-fg)' },
}

interface KpiCardProps {
  tone: KpiTone
  icon: LucideIcon
  label: string
  value: string | number
  delta?: number
  deltaPositive?: boolean
  hint?: string
  className?: string
}

export function KpiCard({
  tone, icon: Icon, label, value, delta, deltaPositive = true, hint, className,
}: KpiCardProps) {
  const t = TONE[tone]
  const Trend = deltaPositive ? ArrowUpRight : ArrowDownRight
  return (
    <div
      className={cn('rounded-xl p-5 transition-opacity hover:opacity-95', className)}
      style={{
        background: t.bg,
        border: `1px solid color-mix(in srgb, ${t.fg} 18%, transparent)`,
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-[11px] uppercase tracking-wide font-medium" style={{ color: t.fg }}>
          {label}
        </span>
        <span
          className="inline-flex items-center justify-center shrink-0"
          style={{
            width: 32, height: 32, borderRadius: 8,
            background: `color-mix(in srgb, ${t.fg} 14%, transparent)`,
            color: t.fg,
          }}
        >
          <Icon size={16} strokeWidth={1.75} />
        </span>
      </div>

      <div
        className="mt-3 text-[26px] font-semibold tabular tracking-tight leading-none"
        style={{ color: t.fg }}
      >
        {typeof value === 'number' ? value.toLocaleString('fr-FR').replace(/,/g, ' ') : value}
      </div>

      {(delta !== undefined || hint) && (
        <div className="mt-2 flex items-center gap-2">
          {delta !== undefined && (
            <span
              className="inline-flex items-center gap-0.5 text-[12px] font-medium tabular"
              style={{ color: t.fg, opacity: 0.85 }}
            >
              <Trend size={12} strokeWidth={2} />
              {deltaPositive ? '+' : ''}{delta}%
            </span>
          )}
          {hint && (
            <span className="text-[12px]" style={{ color: t.fg, opacity: 0.7 }}>{hint}</span>
          )}
        </div>
      )}
    </div>
  )
}
