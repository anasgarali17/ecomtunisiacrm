import { useState } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { weeklyTrend } from '@/data/mock'
import { cn } from '@/lib/utils'

export function TrendChart() {
  const [period, setPeriod] = useState<'7' | '30'>('7')

  return (
    <Card className="overflow-hidden">
      <CardHeader>
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <CardTitle>Total des conversations</CardTitle>
            <CardDescription>Aperçu de l'activité sur la période sélectionnée</CardDescription>
          </div>
          {/* Segmented period toggle */}
          <div
            className="inline-flex items-center"
            style={{
              background: 'var(--surface-2)',
              borderRadius: 8,
              padding: 3,
              gap: 2,
            }}
          >
            {(['7', '30'] as const).map(p => (
              <button
                key={p}
                onClick={() => setPeriod(p)}
                className={cn(
                  'px-3 h-7 rounded-md text-xs font-medium transition-colors',
                )}
                style={
                  period === p
                    ? { background: 'var(--surface)', color: 'var(--text-primary)', boxShadow: 'var(--shadow-sm)' }
                    : { background: 'transparent', color: 'var(--text-secondary)' }
                }
              >
                {p} jours
              </button>
            ))}
          </div>
        </div>
      </CardHeader>

      <div className="px-2 pb-4">
        <ResponsiveContainer width="100%" height={280}>
          <AreaChart data={weeklyTrend}>
            <defs>
              <linearGradient id="convFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%"  stopColor="var(--brand)" stopOpacity={0.18} />
                <stop offset="100%" stopColor="var(--brand)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="4 4" stroke="var(--border)" vertical={false} />
            <XAxis
              dataKey="day"
              tick={{ fill: 'var(--text-muted)', fontSize: 12, fontFamily: 'Inter' }}
              axisLine={false}
              tickLine={false}
              dy={8}
            />
            <YAxis
              tick={{ fill: 'var(--text-muted)', fontSize: 12, fontFamily: 'Inter' }}
              axisLine={false}
              tickLine={false}
              dx={-4}
            />
            <Tooltip
              cursor={{ stroke: 'var(--brand)', strokeWidth: 1, strokeDasharray: '3 3' }}
              contentStyle={{
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                borderRadius: 8,
                fontSize: 12,
                fontFamily: 'Inter',
                padding: '8px 12px',
                boxShadow: 'var(--shadow-md)',
              }}
              labelStyle={{ color: 'var(--text-primary)', fontWeight: 600, marginBottom: 4 }}
              itemStyle={{ color: 'var(--text-secondary)' }}
            />
            <Area
              type="monotone"
              dataKey="conversations"
              stroke="var(--brand)"
              strokeWidth={2}
              fill="url(#convFill)"
              dot={false}
              activeDot={{ r: 5, fill: 'var(--brand)', stroke: 'var(--surface)', strokeWidth: 2 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}
