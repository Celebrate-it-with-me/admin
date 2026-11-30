import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mountUi } from '@/test/mount'

const push = vi.hoisted(() => vi.fn())
vi.mock('vue-router', () => ({ useRouter: () => ({ push }) }))

import UpcomingEventsTable from './UpcomingEventsTable.vue'

const RouterLink = { props: ['to'], template: '<a :data-to="JSON.stringify(to)" @click.prevent><slot /></a>' }
const item = (over: Record<string, unknown> = {}) => ({ id: 1, name: 'XV de Valentina', startDate: '2026-12-05T23:00:00Z', timezone: 'America/New_York', plan: { slug: 'complete', name: 'Completo' }, guests: 180, answered: 142, status: 'published', ...over })
const table = (upcoming: unknown, state = 'ready') => mountUi(UpcomingEventsTable, { props: { upcoming: upcoming as never, state: state as 'ready' }, global: { stubs: { RouterLink } } })

beforeEach(() => push.mockReset())

describe('UpcomingEventsTable', () => {
  it('lists the events with the day in their zone, plan, replies and a status tag', () => {
    const w = table({ from: '', to: '', total: 3, items: [item(), item({ id: 2, status: 'draft', plan: null, answered: 0 }), item({ id: 3, status: 'payment_pending' })] })
    const rows = w.findAll('tbody tr')
    expect(rows).toHaveLength(3)
    expect(rows[0].text()).toContain('XV de Valentina')
    expect(rows[0].text()).toContain('sáb 5 dic')
    expect(rows[0].text()).toContain('142 / 180')
    expect(rows[0].find('.tag').text()).toBe('Publicado')
    expect(rows[1].find('.tag').text()).toBe('Borrador')
    expect(rows[1].text()).toContain('—')
    expect(rows[2].find('.tag').text()).toBe('Sin pagar')
  })

  it('is a scrollable region reachable with the keyboard, with real column headers', () => {
    const w = table({ from: '', to: '', total: 1, items: [item()] })
    expect(w.find('.scroll').attributes('tabindex')).toBe('0')
    expect(w.find('.scroll').attributes('role')).toBe('region')
    expect(w.findAll('th').map(t => t.attributes('scope'))).toEqual(Array(5).fill('col'))
  })

  it('opens the event from the whole row, and from the name link without doing it twice', async () => {
    const w = table({ from: '', to: '', total: 1, items: [item({ id: 9 })] })
    await w.find('tbody tr').trigger('click')
    expect(push).toHaveBeenCalledWith({ name: 'EventDetail', params: { id: 9 } })
    expect(w.find('.name a').attributes('data-to')).toBe(JSON.stringify({ name: 'EventDetail', params: { id: 9 } }))
    push.mockReset()
    await w.find('.name a').trigger('click')
    expect(push).not.toHaveBeenCalled()
  })

  it('links "Ver todos" and says how many more there are', () => {
    const w = table({ from: '', to: '', total: 9, items: [item()] })
    expect(w.findAll('a').some(a => a.text() === 'Ver todos' && a.attributes('data-to') === JSON.stringify({ name: 'Events' }))).toBe(true)
    expect(w.find('.more').text()).toContain('Y 8 eventos más esta semana')
    expect(table({ from: '', to: '', total: 2, items: [item()] }).find('.more').text()).toContain('Y 1 evento más')
  })

  it('keeps long names to one line with the full name as a tooltip', () => {
    const long = 'Celebración de los quince años de María Fernanda de los Ángeles Rodríguez-Hernández'
    expect(table({ from: '', to: '', total: 1, items: [item({ name: long })] }).find('.name a').attributes('title')).toBe(long)
  })

  it('shows an empty message, and error and loading states', async () => {
    expect(table({ from: '', to: '', total: 0, items: [] }).text()).toContain('Sin eventos en los próximos 7 días')
    expect(table(null).text()).toContain('Sin eventos en los próximos 7 días')
    expect(table(null, 'loading').find('.skeleton').exists()).toBe(true)
    const w = table(null, 'error')
    await w.find('button').trigger('click')
    expect(w.emitted('retry')).toHaveLength(1)
  })
  it('copes with an unknown status and a missing total', () => {
    const w = table({ items: [item({ status: 'mystery' })] })
    expect(w.find('.tag').text()).toBe('Borrador')
    expect(w.find('.more').exists()).toBe(false)
  })
})
