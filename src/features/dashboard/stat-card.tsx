import { ArrowDownRight, ArrowUpRight, type LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

type Tone = 'emerald' | 'blue' | 'amber' | 'purple' | 'rose'

const TILE: Record<Tone, { bg: string; fg: string }> = {
  emerald: { bg: 'var(--emerald-bg)', fg: 'var(--emerald-fg)' },
  blue:    { bg: 'var(--blue-bg)',    fg: 'var(--blue-fg)' },
  amber:   { bg: 'var(--amber-bg)',   fg: 'var(--amber-fg)' },
  purple:  { bg: 'var(--purple-bg)',  fg: 'var(--purple-fg)' },
  rose:    { bg: 'var(--rose-bg)',    fg: 'var(--rose-fg)' },
}

export function StatCard({
  label,
  value,
  delta,
  deltaPositive = true,
  hint,
  icon: Icon,
  tone = 'blue',
  className,
}: {
  label: string
  value: string | number
  delta?: number
  deltaPositive?: boolean
  hint?: string
  icon: LucideIcon
  tone?: Tone
  className?: string
}) {
  const tile = TILE[tone]
  const TrendIcon = deltaPositive ? ArrowUpRight : ArrowDownRight
  return (
    <div
      className={cn(
        'rounded-xl p-6 transition-opacity hover:opacity-95',
        className,
      )}
      style={{
        background: tile.bg,
        border: `1px solid color-mix(in srgb, ${tile.fg} 18%, transparent)`,
      }}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-sm font-medium" style={{ color: tile.fg }}>{label}</span>
        <span
          className="inline-flex items-center justify-center"
          style={{
            width: 32, height: 32, borderRadius: 8,
            background: `color-mix(in srgb, ${tile.fg} 14%, transparent)`,
            color: tile.fg,
          }}
        >
          <Icon size={16} strokeWidth={1.75} />
        </span>
      </div>

      <div
        className="mt-4 text-[28px] font-semibold tabular tracking-tight leading-none"
        style={{ color: tile.fg }}
      >
        {typeof value === 'number' ? value.toLocaleString('fr-FR').replace(/,/g, ' ') : value}
      </div>

      {(delta !== undefined || hint) && (
        <div className="mt-3 flex items-center gap-2">
          {delta !== undefined && (
            <span
              className="inline-flex items-center gap-0.5 text-[13px] font-medium tabular"
              style={{ color: tile.fg, opacity: 0.85 }}
            >
              <TrendIcon size={13} strokeWidth={2} />
              {deltaPositive ? '+' : ''}{delta}%
            </span>
          )}
          {hint && (
            <span className="text-[13px]" style={{ color: tile.fg, opacity: 0.7 }}>
              {hint}
            </span>
          )}
        </div>
      )}
    </div>
  )
}
