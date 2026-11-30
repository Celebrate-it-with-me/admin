import { describe, expect, it } from 'vitest'
import { mountUi } from '@/test/mount'
import ActivityChart from './ActivityChart.vue'

const dates = ['2026-11-27', '2026-11-28', '2026-11-29']
const metric = (current: number[], previous: number[]) => ({ current, previous })
const series = {
  dates,
  metrics: { signups: metric([1, 4, 2], [2, 2, 2]), eventsCreated: metric([0, 1, 0], [0, 0, 0]), revenueCents: metric([0, 15000, 5000], [0, 0, 0]) },
}
const chart = (props: Record<string, unknown> = {}) => mountUi(ActivityChart, { props: { series, days: 30, state: 'ready', ...props } })
const svg = (w: ReturnType<typeof chart>) => w.find('svg')

describe('ActivityChart', () => {
  it('shows the headline with both periods and one chip per metric the API sent', () => {
    const w = chart()
    expect(w.find('.headline').text()).toContain('7')
    expect(w.find('.headline').text()).toContain('cuentas nuevas en 30 días · 6 en los 30 anteriores')
    expect(w.findAll('.chip').map(c => c.text())).toEqual(['Cuentas', 'Eventos', 'Ingresos'])
    expect(w.findAll('.chip')[0].attributes('aria-pressed')).toBe('true')
  })

  it('switches metric, and money is formatted as money', async () => {
    const w = chart()
    await w.findAll('.chip')[2].trigger('click')
    expect(w.find('.headline').text()).toContain('$200')
    expect(w.find('.endlabel').text()).toBe('$50')
  })

  it('describes the chart for screen readers and draws the previous line dashed', () => {
    const w = chart()
    expect(svg(w).attributes('role')).toBe('img')
    expect(svg(w).attributes('aria-label')).toContain('Cuentas nuevas por día')
    expect(svg(w).attributes('aria-label')).toContain('flechas')
    expect(w.find('path.prev').exists()).toBe(true)
  })

  it('walks the days with the arrow keys and Escape (keyboard) and shows the previous day of the other period', async () => {
    const w = chart()
    await svg(w).trigger('keydown', { key: 'ArrowRight' })
    expect(w.find('.tip').text()).toContain('27 nov')
    await svg(w).trigger('keydown', { key: 'ArrowRight' })
    expect(w.find('.tip__date').text()).toBe('28 nov')
    expect(w.find('.tip').text()).toContain('29 oct') // 30 days earlier, same calendar day logic
    await svg(w).trigger('keydown', { key: 'ArrowLeft' })
    expect(w.find('.tip__date').text()).toBe('27 nov')
    await svg(w).trigger('keydown', { key: 'Escape' })
    expect(w.find('.tip').exists()).toBe(false)
    await svg(w).trigger('keydown', { key: 'ArrowLeft' })
    expect(w.find('.tip__date').text()).toBe('29 nov') // from nothing, left goes to the last day
    await svg(w).trigger('keydown', { key: 'a' })
    await svg(w).trigger('blur')
    expect(w.find('.tip').exists()).toBe(false)
  })

  it('follows the pointer', async () => {
    const w = chart()
    svg(w).element.getBoundingClientRect = () => ({ left: 0, top: 0, width: 640, height: 260, right: 640, bottom: 260, x: 0, y: 0, toJSON() {} })
    svg(w).element.dispatchEvent(new MouseEvent('pointermove', { clientX: 600 }))
    await w.vm.$nextTick()
    expect(w.find('.tip').classes()).toContain('tip--flip')
    await svg(w).trigger('pointerleave')
    expect(w.find('.tip').exists()).toBe(false)
  })

  it('swaps to an accessible table and back', async () => {
    const w = chart()
    await w.find('.link').trigger('click')
    expect(w.find('table').exists()).toBe(true)
    expect(w.find('.link').text()).toBe('Ver gráfica')
    expect(w.findAll('tbody tr')).toHaveLength(3)
    await w.find('.link').trigger('click')
    expect(w.find('table').exists()).toBe(false)
  })

  it('shows a message instead of an empty chart when nothing happened', () => {
    const quiet = { dates, metrics: { signups: metric([0, 0, 0], [0, 0, 0]) } }
    const w = chart({ series: quiet })
    expect(w.find('svg').exists()).toBe(false)
    expect(w.text()).toContain('Todavía no hay actividad en estos 30 días')
    expect(chart({ series: undefined }).text()).toContain('Todavía no hay actividad')
  })

  it('shows loading and error states and asks to retry', async () => {
    expect(chart({ state: 'loading' }).find('.skeleton').exists()).toBe(true)
    const w = chart({ state: 'error' })
    await w.find('button').trigger('click')
    expect(w.emitted('retry')).toHaveLength(1)
  })

  it('copes with a metric the API did not send and a narrow box (fewer date ticks)', async () => {
    const desc = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, value: 300 })
    const w = chart({ series: { dates, metrics: { eventsCreated: metric([0, 1, 0], [0, 0, 1]) } } })
    await w.vm.$nextTick()
    expect(w.find('.headline').text()).toContain('cuentas nuevas en 30 días')
    expect(w.findAll('.xlabel')).toHaveLength(3)
    if (desc) Object.defineProperty(HTMLElement.prototype, 'clientWidth', desc); else delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientWidth
  })

  it('has whole-number ticks for low counts and whole-dollar ticks for money', async () => {
    const low = { dates, metrics: { signups: metric([1, 3, 2], [0, 1, 1]), revenueCents: metric([0, 150, 50], [0, 0, 0]) } }
    const w = chart({ series: low })
    const ticks = () => w.findAll('.grid text').map(t => t.text())
    expect(ticks()).toEqual(['0', '1', '2', '3', '4'])
    await w.findAll('.chip')[1].trigger('click')
    expect(ticks()).toEqual(['$0', '$1', '$2', '$3', '$4'])
  })
})
