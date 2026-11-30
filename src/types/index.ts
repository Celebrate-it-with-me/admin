// Shared types for the admin app.
import type { Member } from '@/modules/team/types'

export type StaffRole = 'superadmin' | 'support'

export interface CurrentUser {
  id?: number
  name?: string
  email?: string
  roles?: StaffRole[]
  permissions?: string[]
  /** `local | testing | staging | production`, from userInfo (the environment tag next to the logo). */
  environment?: string
  /** Two-factor flags from userInfo; `twoFactorSetupRequired`: the server forces her to enrol and has locked the rest. */
  security?: { twoFactorEnabled: boolean; twoFactorSetupRequired: boolean }
  [key: string]: unknown
}

/** A row of `GET team`: the contract's `Member` (statuses active, invited, suspended). */
export type TeamMember = Member

export interface AuditEntry {
  id: number
  action: string
  createdAt: string
  actor: { id: number; name: string; email: string } | null
  subjectType: string | null
  subjectId: number | null
  event: { id: number; name: string | null } | null
  user: { id: number; name: string | null; email: string | null } | null
  reason: string | null
  before: Record<string, unknown> | null
  after: Record<string, unknown> | null
  impersonatedBy: number | null
  ip: string | null
}

export interface MetricPair {
  value: number
  previous: number
  change: number
}

export interface AttentionItem {
  type: 'stuck_purchases' | 'over_free_limit' | 'upcoming_draft' | 'coupons_ending'
  count: number
  examples: { eventId?: number; label?: string; status?: string; used?: number; max?: number | null }[]
}

/** Blocks of `GET dashboard` that can fail on their own (`errors` lists the ones that did). */
export type DashboardBlockKey = 'kpis' | 'series' | 'funnel' | 'mix' | 'upcomingWeeks' | 'usage' | 'attention'

export type DashboardKpis = Record<'signups' | 'eventsCreated' | 'published' | 'paid', MetricPair> & Partial<Record<'revenueCents' | 'refundedCents', MetricPair>>

/**
 * `GET dashboard`. A block that failed travels as `null` (named in `errors`); a key that is absent is an older API.
 * The money keys are absent for support.
 */
export interface DashboardData {
  days: number
  includeInternal: boolean
  generatedAt: string
  /** Zone the days of the series are in. */
  timezone?: string
  kpis?: DashboardKpis | null
  series?: DashboardCharts['series'] | null
  mix?: DashboardCharts['mix'] | null
  upcomingWeeks?: DashboardCharts['upcomingWeeks'] | null
  funnel?: { key: 'signups' | 'event' | 'guests' | 'published' | 'paid'; count: number }[] | null
  usage?: DashboardUsage | null
  attention?: AttentionItem[] | null
  errors?: Partial<Record<DashboardBlockKey, string>>
}

export interface DashboardUsage { guests: number; attending: number; answered: number; answerRate: number; upcoming: number; upcomingDraft: number; liveEvents: number }

export type UpcomingStatus = 'published' | 'draft' | 'payment_pending'

/** `GET dashboard/upcoming`. */
export interface UpcomingEvents {
  from: string
  to: string
  total: number
  items: { id: number; name: string; startDate: string; timezone?: string | null; plan: { slug: string; name: string } | null; guests: number; answered: number; status: UpcomingStatus }[]
}

/** `GET pending`: a key is absent when the person lacks the permission for it. */
export interface PendingData {
  supportNew?: { count: number; oldestAt: string | null }
  draftsSoon?: { count: number; from: string; to: string }
  paymentsFailed?: { count: number; failed: number; needsReview: number }
  couponsEnding?: { count: number }
  overFreeLimit?: { count: number }
}

export type HealthState = 'ok' | 'warning' | 'error' | 'unknown'

/** `GET health/summary`. */
export interface HealthSummary {
  status: HealthState
  checkedAt: string
  items: { key: string; status: HealthState; detail?: string }[]
}

/** `GET search`: a group is absent without the permission for it. */
export interface SearchResults {
  users?: { id: number; name: string; email: string; internal?: boolean }[]
  events?: { id: number; name: string; owner: string | null; startDate: string | null; status: string; internal?: boolean }[]
  purchases?: { id: number; eventId: number; event: string; buyer: string | null; amountCents: number; currency: string; status: string; internal?: boolean }[]
}

export type SeriesKey = 'signups' | 'eventsCreated' | 'published' | 'paid' | 'revenueCents' | 'refundedCents'

export interface DashboardCharts {
  series: { dates: string[]; metrics: Partial<Record<SeriesKey, { current: number[]; previous: number[] }>> }
  mix: { type: { key: string; count: number }[]; plan: { key: string; count: number }[]; stage: { key: string; count: number }[] }
  upcomingWeeks: { weekStart: string; published: number; draft: number }[]
}
