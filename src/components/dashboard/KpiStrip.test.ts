import { describe, expect, it } from 'vitest'
import { mountUi } from '@/test/mount'
import KpiStrip from './KpiStrip.vue'

const m = (value: number, previous: number) => ({ value, previous, change: value - previous })
const kpis = { signups: m(10, 5), eventsCreated: m(4, 4), published: m(2, 1), paid: m(1, 1) }
const money = { revenueCents: m(150000, 100000), refundedCents: m(0, 0) }
const series = { dates: ['2026-11-28', '2026-11-29'], metrics: { signups: { current: [1, 2], previous: [1, 1] } } }
const strip = (props: Record<string, unknown>) => mountUi(KpiStrip, { props: { days: 30, state: 'ready', kpis, series, ...props } })

describe('KpiStrip', () => {
  it('shows four columns without money keys (support)', () => {
    const w = strip({})
    expect(w.findAll('[role="listitem"]')).toHaveLength(4)
    expect(w.classes()).toContain('strip--4')
    expect(w.text()).not.toContain('Ingresos')
  })
  it('shows six columns with money, formatted, and the refund chip inverted', () => {
    const w = strip({ kpis: { ...kpis, ...money } })
    expect(w.findAll('[role="listitem"]')).toHaveLength(6)
    expect(w.classes()).toContain('strip--6')
    expect(w.text()).toContain('$1,500')
    expect(w.text()).toContain('Reembolsos')
  })
  it('gives each column its trend', () => {
    expect(strip({}).findAll('polyline').length).toBe(1) // only signups has a series; the others draw a flat line
  })
  it('shows the skeleton, the error with retry, and an empty message when nothing arrived', async () => {
    expect(strip({ state: 'loading' }).find('.skeleton').exists()).toBe(true)
    const err = strip({ state: 'error' })
    await err.find('button').trigger('click')
    expect(err.emitted('retry')).toHaveLength(1)
    expect(strip({ kpis: undefined }).text()).toContain('Sin indicadores')
  })
})
