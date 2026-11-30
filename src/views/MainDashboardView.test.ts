import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { mountUi } from '@/test/mount'

const http = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/services/axios', () => ({ API: http }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))
const me = vi.hoisted(() => ({ perms: new Set<string>(), name: 'Ana' }))
vi.mock('@/store/currentUser', () => ({ useCurrentUserStore: () => ({ user: { name: me.name }, can: (p?: string) => !p || me.perms.has(p) }) }))
const pending = vi.hoisted(() => ({ load: vi.fn() }))
const pendingState = reactive({ pending: {} as object, status: 'ok', health: null, healthStatus: 'idle', load: pending.load })
vi.mock('@/store/pending', () => ({ usePendingStore: () => pendingState }))

import MainDashboardView from './MainDashboardView.vue'

const m = (value: number, previous: number) => ({ value, previous, change: value - previous })
const dashboard = (over: Record<string, unknown> = {}) => ({
  days: 30, includeInternal: false, generatedAt: '2026-11-30T01:58:00Z', timezone: 'America/New_York',
  kpis: { signups: m(10, 5), eventsCreated: m(4, 4), published: m(2, 1), paid: m(1, 1) },
  series: { dates: ['2026-11-28', '2026-11-29'], metrics: { signups: { current: [1, 2], previous: [1, 1] } } },
  funnel: [{ key: 'signups', count: 10 }, { key: 'event', count: 5 }, { key: 'guests', count: 3 }, { key: 'published', count: 2 }, { key: 'paid', count: 1 }],
  mix: { type: [{ key: 'wedding', count: 2 }], plan: [{ key: 'basic', count: 2 }], stage: [{ key: 'draft', count: 2 }] },
  upcomingWeeks: [{ weekStart: '2026-11-30', published: 1, draft: 1 }, { weekStart: '2026-12-07', published: 0, draft: 0 }],
  usage: { guests: 5, attending: 1, answered: 2, answerRate: 40, upcoming: 1, upcomingDraft: 0, liveEvents: 1 },
  attention: [], errors: {}, ...over,
})
const upcoming = { from: '', to: '', total: 1, items: [{ id: 1, name: 'XV de Valentina', startDate: '2026-12-05T23:00:00Z', timezone: 'America/New_York', plan: null, guests: 10, answered: 4, status: 'draft' }] }

const reply = (over: Record<string, unknown> = {}) => (url: string) => {
  if (url === 'dashboard') return Promise.resolve({ data: { data: dashboard(over) } })
  return Promise.resolve({ data: { data: upcoming } })
}
const RouterLink = { props: ['to'], template: '<a><slot /></a>' }
const render = async () => { const w = mountUi(MainDashboardView, { global: { stubs: { RouterLink } } }); await flushPromises(); return w }
const calls = (url: string) => http.get.mock.calls.filter(c => c[0] === url)

beforeEach(() => {
  http.get.mockReset().mockImplementation(reply())
  pending.load.mockReset()
  pendingState.status = 'ok'
  me.perms = new Set(['admin.events.view'])
  me.name = 'Ana'
  vi.stubEnv('DEV', false)
})

describe('MainDashboardView', () => {
  it('greets, says when it was updated and what it compares with, and shows every section', async () => {
    const w = await render()
    expect(w.find('h1.greeting').text()).toBe('Hola, Ana')
    expect(w.find('.lead').text()).toMatch(/^Así va Quinvite · actualizado a las \d{1,2}:58 .* · comparado con los 30 días anteriores$/)
    const titles = w.findAll('h2.block__title').map(t => t.text())
    expect(titles).toEqual(['Indicadores', 'Actividad por día', 'Necesita atención', 'Embudo de activación', 'Próximos eventos', 'Carga de las próximas 8 semanas', 'Eventos por etapa', 'Uso real'])
    expect(w.text()).toContain('XV de Valentina')
  })

  it('greets without a name', async () => {
    me.name = ''
    expect((await render()).find('h1.greeting').text()).toBe('Hola')
  })

  it('asks for the dashboard, the next seven days and the pending counters', async () => {
    await render()
    expect(http.get).toHaveBeenCalledWith('dashboard', { params: { days: 30, internal: 0 } })
    expect(http.get).toHaveBeenCalledWith('dashboard/upcoming', { params: { internal: 0 } })
    expect(pending.load).toHaveBeenCalled()
  })

  it('reloads for another period and says it in the sentence', async () => {
    const w = await render()
    await w.findAll('.seg__btn')[2].trigger('click')
    await flushPromises()
    expect(http.get).toHaveBeenCalledWith('dashboard', { params: { days: 90, internal: 0 } })
    expect(w.find('.lead').text()).toContain('comparado con los 90 días anteriores')
    expect(calls('dashboard/upcoming')).toHaveLength(1) // the next seven days do not depend on the period
  })

  it('ignores the answer of an older choice', async () => {
    const pendingReplies: ((v: unknown) => void)[] = []
    http.get.mockImplementation((url: string) => (url === 'dashboard' ? new Promise(r => pendingReplies.push(r)) : Promise.resolve({ data: { data: upcoming } })))
    const w = mountUi(MainDashboardView, { global: { stubs: { RouterLink } } })
    await flushPromises()
    await w.findAll('.seg__btn')[0].trigger('click')
    pendingReplies[1]({ data: { data: dashboard({ days: 7, kpis: { ...dashboard().kpis, signups: m(77, 1) } }) } })
    await flushPromises()
    pendingReplies[0]({ data: { data: dashboard({ kpis: { ...dashboard().kpis, signups: m(99, 1) } }) } })
    await flushPromises()
    expect(w.text()).toContain('77')
    expect(w.text()).not.toContain('99')
  })

  it('shows the skeletons while the first answer is on its way', () => {
    http.get.mockImplementation(() => new Promise(() => {}))
    const w = mountUi(MainDashboardView, { global: { stubs: { RouterLink } } })
    expect(w.findAll('.skeleton').length).toBeGreaterThanOrEqual(7)
    expect(w.find('.lead').text()).toBe('Así va Quinvite · comparado con los 30 días anteriores')
  })

  it('puts an error only in the block that failed, and retries it', async () => {
    http.get.mockImplementation(reply({ funnel: null, usage: null, errors: { funnel: 'block_failed', usage: 'block_failed' } }))
    const w = await render()
    expect(w.findAll('[role="alert"]')).toHaveLength(2)
    expect(w.text()).toContain('Actividad por día')
    http.get.mockImplementation(reply())
    await w.find('[role="alert"] button').trigger('click')
    await flushPromises()
    expect(w.findAll('[role="alert"]')).toHaveLength(0)
  })

  it('treats an errors entry like a null block', async () => {
    http.get.mockImplementation(reply({ mix: dashboard().mix, errors: { mix: 'block_failed' } }))
    expect((await render()).findAll('[role="alert"]')).toHaveLength(1)
  })

  it('shows an error in every dashboard block when the request fails (old API, server down), but not in the independent ones', async () => {
    http.get.mockImplementation((url: string) => (url === 'dashboard' ? Promise.reject(new Error('404')) : Promise.resolve({ data: { data: upcoming } })))
    const w = await render()
    expect(w.findAll('[role="alert"]')).toHaveLength(6) // kpis, chart, funnel, weeks, mix, usage
    expect(w.text()).toContain('XV de Valentina')
  })

  it('survives an older API that omits blocks and the new endpoints', async () => {
    http.get.mockImplementation((url: string) => (url === 'dashboard'
      ? Promise.resolve({ data: { data: { days: 30, includeInternal: false, generatedAt: '2026-11-30T01:58:00Z', kpis: dashboard().kpis } } })
      : Promise.reject(new Error('404'))))
    pendingState.status = 'error'
    const w = await render()
    expect(w.findAll('[role="alert"]')).toHaveLength(2) // upcoming + attention
    expect(w.text()).toContain('Sin eventos programados')
    expect(w.text()).toContain('Todavía no hay eventos')
    expect(w.text()).toContain('Todavía no hay uso real')
  })

  it('with the next-seven-days endpoint answering 500, only that block shows an error with "Reintentar"', async () => {
    http.get.mockImplementation((url: string) => (url === 'dashboard'
      ? Promise.resolve({ data: { data: dashboard() } })
      : Promise.reject({ response: { status: 500 } })))
    const w = await render()
    const alerts = w.findAll('[role="alert"]')
    expect(alerts).toHaveLength(1)
    expect(alerts[0].text()).toContain('Reintentar')
    expect(alerts[0].element.closest('section')!.querySelector('h2')!.textContent).toBe('Próximos eventos')
    // everything else keeps its content
    expect(w.text()).toContain('Actividad por día')
    expect(w.findAll('.skeleton')).toHaveLength(0)
    expect(w.text()).toContain('Cuentas nuevas')
    http.get.mockImplementation(reply())
    await alerts[0].find('button').trigger('click')
    await flushPromises()
    expect(w.findAll('[role="alert"]')).toHaveLength(0)
    expect(w.text()).toContain('XV de Valentina')
  })

  it('retries the next seven days and the pending counters on their own', async () => {
    http.get.mockImplementation((url: string) => (url === 'dashboard' ? Promise.resolve({ data: { data: dashboard() } }) : Promise.reject(new Error('x'))))
    pendingState.status = 'error'
    const w = await render()
    http.get.mockImplementation(reply())
    const buttons = w.findAll('[role="alert"] button')
    await buttons[0].trigger('click')
    await buttons[1].trigger('click')
    await flushPromises()
    expect(pending.load).toHaveBeenLastCalledWith(true)
    expect(calls('dashboard/upcoming')).toHaveLength(2)
    expect(calls('dashboard')).toHaveLength(1)
  })

  it('ignores late answers (success or failure) of an older choice, for the dashboard and the next seven days', async () => {
    vi.stubEnv('DEV', true)
    const dash: { ok: (v: unknown) => void; no: (e: unknown) => void }[] = []
    const next: { ok: (v: unknown) => void; no: (e: unknown) => void }[] = []
    http.get.mockImplementation((url: string) => new Promise((ok, no) => (url === 'dashboard' ? dash : next).push({ ok, no })))
    const w = mountUi(MainDashboardView, { global: { stubs: { RouterLink } } })
    await flushPromises()
    await w.find('input[type="checkbox"]').setValue(true)
    await flushPromises()
    expect(dash).toHaveLength(2)
    expect(next).toHaveLength(2)
    dash[1].ok({ data: { data: dashboard() } }); next[1].ok({ data: { data: upcoming } })
    await flushPromises()
    dash[0].no(new Error('late')); next[0].no(new Error('late'))
    await flushPromises()
    expect(w.findAll('[role="alert"]')).toHaveLength(0)
    expect(w.text()).toContain('XV de Valentina')
    // a late success is ignored too
    await w.find('input[type="checkbox"]').setValue(false)
    await w.find('input[type="checkbox"]').setValue(true)
    await flushPromises()
    dash[3].ok({ data: { data: dashboard({ kpis: { ...dashboard().kpis, signups: m(55, 1) } }) } }); next[3].ok({ data: { data: upcoming } })
    await flushPromises()
    dash[2].ok({ data: { data: dashboard({ kpis: { ...dashboard().kpis, signups: m(88, 1) } }) } }); next[2].ok({ data: { data: { ...upcoming, items: [] } } })
    await flushPromises()
    expect(w.text()).toContain('55')
    expect(w.text()).not.toContain('88')
    expect(w.text()).toContain('XV de Valentina')
  })

  it('hides the next-seven-days block without the events permission and gives the funnel the full row', async () => {
    me.perms = new Set()
    const w = await render()
    expect(calls('dashboard/upcoming')).toHaveLength(0)
    expect(w.text()).not.toContain('Próximos eventos')
    expect(w.find('.row--b').classes()).toContain('row--solo')
  })

  describe('internal accounts (dev only)', () => {
    it('is not offered outside development and never sent', async () => {
      const w = await render()
      expect(w.text()).not.toContain('Incluir cuentas internas')
    })
    it('reloads both requests when toggled in development', async () => {
      vi.stubEnv('DEV', true)
      const w = await render()
      await w.find('input[type="checkbox"]').setValue(true)
      await flushPromises()
      expect(http.get).toHaveBeenCalledWith('dashboard', { params: { days: 30, internal: 1 } })
      expect(http.get).toHaveBeenCalledWith('dashboard/upcoming', { params: { internal: 1 } })
    })
  })
})
