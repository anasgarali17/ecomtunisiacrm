import { type ClassValue, clsx } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatDT(amount: number | null | undefined): string {
  if (amount == null || isNaN(amount)) return '—'
  return `${amount.toLocaleString('fr-FR').replace(/,/g, ' ')} DT`
}

export function formatNumber(n: number | null | undefined): string {
  if (n == null || isNaN(n)) return '—'
  return n.toLocaleString('fr-FR').replace(/,/g, ' ')
}

export function timeAgo(date: string | Date | null | undefined): string {
  if (!date) return '—'
  const ms = Date.now() - new Date(date).getTime()
  const s = ms / 1000
  if (s < 60) return 'à l\'instant'
  if (s < 3600) return `il y a ${Math.floor(s / 60)} min`
  if (s < 86400) return `il y a ${Math.floor(s / 3600)} h`
  return `il y a ${Math.floor(s / 86400)} j`
}

export function safeName(name: string | null | undefined, fallback = 'Client anonyme'): string {
  if (!name) return fallback
  // Strip "null" tokens and trim
  const cleaned = String(name).replace(/\bnull\b/gi, '').replace(/\s+/g, ' ').trim()
  return cleaned || fallback
}

export function initials(name: string | null | undefined): string {
  const n = safeName(name)
  if (n === 'Client anonyme') return '?'
  const parts = n.trim().split(/\s+/)
  return (parts[0]?.[0] || '?').toUpperCase()
}
