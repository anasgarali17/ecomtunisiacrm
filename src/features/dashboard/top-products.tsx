import { ArrowUpRight } from 'lucide-react'
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, CardHeader, CardTitle } from '@/components/ui/card'
import { topProducts } from '@/data/mock'

export function TopProducts() {
  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between">
          <CardTitle>Top produits</CardTitle>
          <button
            className="inline-flex items-center gap-1 text-sm font-medium transition-colors"
            style={{ color: 'var(--brand)' }}
          >
            Voir tout
            <ArrowUpRight size={13} strokeWidth={2} />
          </button>
        </div>
      </CardHeader>

      <div className="px-4 pb-6">
        <ResponsiveContainer width="100%" height={240}>
          <BarChart data={topProducts} layout="vertical" margin={{ left: 0, right: 16 }} barSize={10}>
            <XAxis type="number" hide />
            <YAxis
              dataKey="name"
              type="category"
              width={120}
              tick={{ fill: 'var(--text-secondary)', fontSize: 12, fontFamily: 'Inter' }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={{ fill: 'var(--surface-2)' }}
              contentStyle={{
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                borderRadius: 8,
                fontSize: 12,
                fontFamily: 'Inter',
                padding: '6px 10px',
                boxShadow: 'var(--shadow-md)',
              }}
              labelStyle={{ color: 'var(--text-primary)', fontWeight: 600 }}
              itemStyle={{ color: 'var(--brand)' }}
            />
            <Bar dataKey="sales" fill="var(--brand)" radius={[0, 4, 4, 0]} name="Ventes" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Card>
  )
}
