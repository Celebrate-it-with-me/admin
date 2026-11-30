import { describe, expect, it } from 'vitest'
import { mountUi } from '@/test/mount'
import KpiCard from './KpiCard.vue'

const mountKpi = (metric: { value: number; previous: number; change: number }, props: Record<string, unknown> = {}) =>
  mountUi(KpiCard, { props: { label: 'Ventas', metric, days: 30, ...props } })
const NB = ' '

describe('KpiCard', () => {
  it('shows the label and the value', () => {
    const w = mountKpi({ value: 6420, previous: 40, change: 2 })
    expect(w.text()).toContain('Ventas')
    expect(w.find('.kpi__value').text()).toBe('6,420')
  })

  it('formats with the given function and shrinks long numbers', () => {
    const f = (n: number) => `$${(n / 100).toLocaleString('en-US', { minimumFractionDigits: 2 })}`
    expect(mountKpi({ value: 9900, previous: 9000, change: 900 }, { format: f }).find('.kpi__value').classes()).toContain('kpi__value--sm')
    expect(mountKpi({ value: 12345678, previous: 1, change: 1 }, { format: f }).find('.kpi__value').classes()).toContain('kpi__value--xs')
    expect(mountKpi({ value: 5, previous: 1, change: 4 }).find('.kpi__value').classes()).toContain('kpi__value--md')
  })

  it('shows the percentage chip, good for a rise, and says it for screen readers', () => {
    const w = mountKpi({ value: 118, previous: 100, change: 18 })
    expect(w.find('.kpi__delta').text()).toBe(`+18${NB}%`)
    expect(w.find('.kpi__delta').classes()).toContain('kpi__delta--good')
    expect(w.find('.sr-only').text()).toBe('Subió 18 frente a los 30 días anteriores (100)')
  })

  it('marks a fall as bad', () => {
    const w = mountKpi({ value: 98, previous: 100, change: -2 })
    expect(w.find('.kpi__delta').text()).toBe(`−2${NB}%`)
    expect(w.find('.kpi__delta').classes()).toContain('kpi__delta--bad')
    expect(w.find('.sr-only').text()).toContain('Bajó 2')
  })

  it('flips the colours when more is worse (refunds) and mutes the line', () => {
    expect(mountKpi({ value: 120, previous: 100, change: 20 }, { inverse: true }).find('.kpi__delta').classes()).toContain('kpi__delta--bad')
    const w = mountKpi({ value: 80, previous: 100, change: -20 }, { inverse: true, trend: [1, 2, 3] })
    expect(w.find('.kpi__delta').classes()).toContain('kpi__delta--good')
    expect(w.find('.spark__line--muted').exists()).toBe(true)
  })

  it('is neutral with no change', () => {
    const w = mountKpi({ value: 5, previous: 5, change: 0 })
    expect(w.find('.kpi__delta').classes()).toContain('kpi__delta--neutral')
    expect(w.find('.sr-only').text()).toBe('Igual que los 30 días anteriores (5)')
  })

  it('says "Nuevo" with no previous value (D5) and no chip when both are zero', () => {
    const fresh = mountKpi({ value: 12, previous: 0, change: 12 })
    expect(fresh.find('.kpi__delta').text()).toBe('Nuevo')
    expect(fresh.find('.sr-only').text()).toBe('Nuevo: no había datos en los 30 días anteriores')
    const none = mountKpi({ value: 0, previous: 0, change: 0 })
    expect(none.find('.kpi__delta').exists()).toBe(false)
    expect(none.find('.sr-only').text()).toContain('Sin datos')
  })

  it('draws the trend', () => {
    expect(mountKpi({ value: 5, previous: 5, change: 0 }, { trend: [1, 3, 2] }).find('polyline').exists()).toBe(true)
  })
})
