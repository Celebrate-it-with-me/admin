import { describe, expect, it } from 'vitest'
import { mountUi } from '@/test/mount'
import UpcomingWeeks from './UpcomingWeeks.vue'

const weeks = Array.from({ length: 8 }, (_, i) => ({ weekStart: `2026-12-${String(7 + i).padStart(2, '0')}`, published: i % 3, draft: i % 2 }))
const card = (props: Record<string, unknown> = {}) => mountUi(UpcomingWeeks, { props: { weeks, state: 'ready', ...props } })

describe('UpcomingWeeks', () => {
  it('draws a focusable column per week with a spoken description', () => {
    const w = card()
    const cols = w.findAll('.col')
    expect(cols).toHaveLength(8)
    expect(cols[0].attributes('tabindex')).toBe('0')
    expect(cols[1].attributes('aria-label')).toBe('Semana del 8 dic: 1 publicados, 1 en borrador')
  })
  it('shows the tooltip on focus and pointer and hides it on blur and leave', async () => {
    const w = card()
    await w.findAll('.col')[1].trigger('focus')
    expect(w.find('.tip').text()).toContain('Semana del 8 dic')
    await w.findAll('.col')[1].trigger('blur')
    expect(w.find('.tip').exists()).toBe(false)
    await w.findAll('.col')[6].trigger('pointerenter')
    expect(w.find('.tip').classes()).toContain('tip--flip')
    await w.findAll('.col')[6].trigger('pointerleave')
    expect(w.find('.tip').exists()).toBe(false)
  })
  it('shows a message, not loose axes, when there are no events', () => {
    const none = weeks.map(x => ({ ...x, published: 0, draft: 0 }))
    expect(card({ weeks: none }).find('svg').exists()).toBe(false)
    expect(card({ weeks: none }).text()).toContain('Sin eventos programados')
    expect(card({ weeks: undefined }).text()).toContain('Sin eventos programados')
  })
  it('shows error and loading', async () => {
    expect(card({ state: 'loading' }).find('.skeleton').exists()).toBe(true)
    const w = card({ state: 'error' })
    await w.find('button').trigger('click')
    expect(w.emitted('retry')).toHaveLength(1)
  })
  it('keeps a date under every other week in a narrow box', async () => {
    Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, value: 300 })
    const w = card()
    await w.vm.$nextTick()
    expect(w.findAll('.xlabel')).toHaveLength(4)
    delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientWidth
  })
  it('has whole-number ticks for a few events', () => {
    const few = weeks.map((x, i) => ({ ...x, published: i === 0 ? 1 : 0, draft: 0 }))
    expect(card({ weeks: few }).findAll('.grid text').map(t => t.text())).toEqual(['0', '1', '2', '3'])
  })
})
