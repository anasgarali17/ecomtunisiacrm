import { Plus, Mail, Shield, MoreHorizontal } from 'lucide-react'
import { useI18n } from '@/context/i18n-context'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { initials, timeAgo } from '@/lib/utils'

interface UserEntry {
  id: string
  name: string
  email: string
  role: 'owner' | 'admin' | 'agent' | 'viewer'
  status: 'active' | 'invited' | 'inactive'
  lastSeen: string
}

const USERS: UserEntry[] = [
  { id: 'u1', name: 'Anas Gharbi',     email: 'anas@variomarketing.com',    role: 'owner',  status: 'active',   lastSeen: new Date().toISOString() },
  { id: 'u2', name: 'Sami Khelifi',    email: 'sami.k@variomarketing.com',  role: 'admin',  status: 'active',   lastSeen: new Date(Date.now() - 1800e3).toISOString() },
  { id: 'u3', name: 'Yasmine Trabelsi', email: 'yasmine@variomarketing.com', role: 'agent',  status: 'active',   lastSeen: new Date(Date.now() - 3600e3 * 5).toISOString() },
  { id: 'u4', name: 'Marwen Saidi',    email: 'marwen@variomarketing.com',  role: 'agent',  status: 'invited',  lastSeen: new Date(Date.now() - 86400e3).toISOString() },
  { id: 'u5', name: 'Rim Belhaj',      email: 'rim.b@variomarketing.com',   role: 'viewer', status: 'inactive', lastSeen: new Date(Date.now() - 86400e3 * 14).toISOString() },
]

const ROLE_TONE: Record<UserEntry['role'], 'purple' | 'blue' | 'emerald' | 'amber'> = {
  owner: 'purple', admin: 'blue', agent: 'emerald', viewer: 'amber',
}
const ROLE_LABEL: Record<UserEntry['role'], string> = {
  owner: 'Propriétaire', admin: 'Admin', agent: 'Agent', viewer: 'Lecteur',
}
const STATUS_TONE: Record<UserEntry['status'], 'emerald' | 'amber' | 'rose'> = {
  active: 'emerald', invited: 'amber', inactive: 'rose',
}
const STATUS_LABEL: Record<UserEntry['status'], string> = {
  active: 'Actif', invited: 'Invité', inactive: 'Inactif',
}

export default function UsersPage() {
  const { t } = useI18n()
  const counts = {
    total: USERS.length,
    active: USERS.filter((u) => u.status === 'active').length,
    invited: USERS.filter((u) => u.status === 'invited').length,
  }

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6 sm:py-8 space-y-5 sm:space-y-6 fade-up">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-[22px] font-semibold tracking-tight text-foreground">{t('users.title')}</h1>
          <p className="text-sm text-muted-foreground mt-1">{t('users.subtitle')}</p>
        </div>
        <Button variant="default" size="sm">
          <Plus size={14} strokeWidth={1.75} />
          Inviter un utilisateur
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <RoleCard tone="blue"    label="Total membres"    value={counts.total} hint="dans l'organisation" />
        <RoleCard tone="emerald" label="Actifs"           value={counts.active} hint="connectés récemment" />
        <RoleCard tone="amber"   label="Invitations"      value={counts.invited} hint="en attente d'acceptation" />
      </div>

      <Card>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-[var(--border)]">
                {['Membre', 'Rôle', 'Statut', 'Dernière activité', ''].map((h) => (
                  <th key={h} className="px-5 py-3 text-left text-[11px] font-medium uppercase tracking-wider text-[var(--text-muted)]">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {USERS.map((u, i) => (
                <tr
                  key={u.id}
                  className={`hover:bg-[var(--surface-2)] transition-colors ${
                    i === USERS.length - 1 ? '' : 'border-b border-[var(--border)]'
                  }`}
                >
                  <td className="px-5 py-4">
                    <div className="flex items-center gap-3">
                      <div
                        className="flex items-center justify-center text-[12px] font-semibold text-foreground shrink-0"
                        style={{ width: 36, height: 36, borderRadius: 999, background: 'var(--surface-2)' }}
                      >
                        {initials(u.name)}
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-foreground truncate">{u.name}</div>
                        <div className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Mail size={11} /> {u.email}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <Badge tone={ROLE_TONE[u.role]}>
                      <Shield size={10} /> {ROLE_LABEL[u.role]}
                    </Badge>
                  </td>
                  <td className="px-5 py-4">
                    <Badge tone={STATUS_TONE[u.status]} dot>{STATUS_LABEL[u.status]}</Badge>
                  </td>
                  <td className="px-5 py-4 text-xs text-muted-foreground tabular">{timeAgo(u.lastSeen)}</td>
                  <td className="px-5 py-4">
                    <Button variant="ghost" size="icon">
                      <MoreHorizontal size={16} strokeWidth={1.75} />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}

function RoleCard({
  tone, label, value, hint,
}: { tone: 'blue' | 'emerald' | 'amber'; label: string; value: number; hint: string }) {
  return (
    <Card>
      <CardContent className="p-5">
        <div className="text-[11px] uppercase tracking-wide text-muted-foreground font-medium">{label}</div>
        <div className="flex items-baseline gap-2 mt-1">
          <span className="text-[28px] font-semibold tabular text-foreground">{value}</span>
          <span className="text-xs text-muted-foreground">{hint}</span>
        </div>
        <div
          className="mt-3 h-1 rounded-full overflow-hidden"
          style={{ background: 'var(--surface-2)' }}
        >
          <div className="h-full" style={{ width: '60%', background: `var(--${tone}-fg)` }} />
        </div>
      </CardContent>
    </Card>
  )
}
