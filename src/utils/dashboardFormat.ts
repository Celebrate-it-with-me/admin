import type { MetricPair } from '@/types'

const NBSP = ' '
const count = new Intl.NumberFormat('es-US')

/** 6420 -> "6,420" */
export const formatCount = (n: number): string => count.format(Number(n) || 0)

/** 58 -> "58 %" (non-breaking space: the sign never sits alone on the next line). */
export const formatPercent = (n: number): string => `${count.format(Math.round(n))}${NBSP}%`

/** 1 -> "1 pendiente", 3 -> "3 pendientes". */
export const plural = (n: number, one: string, many: string): string => `${formatCount(n)} ${n === 1 ? one : many}`

export interface Delta {
  /** "+18 %", "−2 %", "Nuevo", "0 %". */
  text: string
  tone: 'good' | 'bad' | 'neutral'
  direction: 'up' | 'down' | 'flat'
}

/**
 * The chip next to a KPI value (decision D5): no previous value -> "Nuevo"; both zero -> no chip.
 * `inverse` flips the colour for things where less is better (refunds).
 */
export function deltaOf(metric: MetricPair, inverse = false): Delta | null {
  const { value, previous } = metric
  if (!previous) return value ? { text: 'Nuevo', tone: 'neutral', direction: 'up' } : null
  const change = Math.round(((value - previous) / previous) * 100)
  if (change === 0) return { text: formatPercent(0), tone: 'neutral', direction: 'flat' }
  const up = change > 0
  return { text: `${up ? '+' : '−'}${formatPercent(Math.abs(change))}`, tone: up !== inverse ? 'good' : 'bad', direction: up ? 'up' : 'down' }
}

const zoneOk = (zone?: string | null): string | undefined => {
  if (!zone) return undefined
  try { new Intl.DateTimeFormat('es-US', { timeZone: zone }); return zone } catch { return undefined }
}

/** "sáb 5 dic", in the event's own zone (the browser's when it has none). */
export function formatDay(iso: string, zone?: string | null): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('es-US', { weekday: 'short', day: 'numeric', month: 'short', timeZone: zoneOk(zone) }).replace(/[.,]/g, '').replace(/ de /g, ' ')
}

/** "sáb 5 dic, 8:00 p. m." for tooltips. */
export function formatDayTime(iso: string, zone?: string | null): string {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return `${formatDay(iso, zone)}, ${d.toLocaleTimeString('es-US', { hour: 'numeric', minute: '2-digit', timeZone: zoneOk(zone) })}`
}

/** "8:58 p. m." in the browser's zone. */
export const formatClock = (iso: string): string => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleTimeString('es-US', { hour: 'numeric', minute: '2-digit' })
}

/** How long ago, short: "menos de 1 h", "6 h", "3 días". */
export function ago(iso: string, now = Date.now()): string {
  const hours = (now - new Date(iso).getTime()) / 3_600_000
  if (!Number.isFinite(hours) || hours < 1) return 'menos de 1 h'
  if (hours < 48) return `${Math.floor(hours)} h`
  const days = Math.floor(hours / 24)
  return `${days} días`
}
