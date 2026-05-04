import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Construction } from 'lucide-react'

export function Placeholder({ title, description }: { title: string; description: string }) {
  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-8 fade-up">
      <Card>
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          <CardDescription>{description}</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col items-center justify-center py-16 gap-3">
            <div
              className="flex items-center justify-center"
              style={{ width: 56, height: 56, borderRadius: 12, background: 'var(--brand-soft)', color: 'var(--brand)' }}
            >
              <Construction size={24} strokeWidth={1.75} />
            </div>
            <p className="text-sm text-muted-foreground">Cette section sera portée prochainement.</p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
