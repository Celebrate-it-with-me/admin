import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountUi } from '@/test/mount'
import MainDashboardView from '@/views/MainDashboardView.vue'
import UsersListView from '@/modules/users/views/UsersListView.vue'
import EventsListView from '@/modules/events/views/EventsListView.vue'

const http = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/services/axios', () => ({ API: http }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/store/pending', () => ({ usePendingStore: () => ({ pending: {}, status: 'ok', health: null, healthStatus: 'idle', load: vi.fn() }) }))
vi.mock('@/store/currentUser', () => ({ useCurrentUserStore: () => ({ user: { name: 'Ana' }, can: () => true }) }))
const display = vi.hoisted(() => ({ small: null as unknown as { value: boolean } }))
vi.mock('vuetify', async orig => {
  const { ref } = await import('vue')
  display.small = ref(false)
  return { ...(await orig<typeof import('vuetify')>()), useDisplay: () => ({ smAndDown: display.small }) }
})

const LABEL = 'Incluir cuentas internas'
const stubs = { UserFormDialog: true, EventChips: true, KpiStrip: true, FunnelCard: true, AttentionCard: true, ActivityChart: true, MixCard: true, UpcomingWeeks: true, UpcomingEventsTable: true, UsageCard: true, RouterLink: true }
const listReply = (hidden: number) => ({ data: { data: [], meta: { total: 0, hiddenInternal: hidden } } })
const sent = () => http.get.mock.calls.map(c => (c[1] as { params: Record<string, unknown> }).params)

beforeEach(() => { http.get.mockReset(); display.small.value = false })
afterEach(() => vi.unstubAllEnvs())

const render = async (c: object, hidden = 3) => {
  http.get.mockResolvedValue(c === MainDashboardView ? { data: { data: null } } : listReply(hidden))
  const w = mountUi(c, { global: { stubs } })
  await flushPromises()
  return w
}

describe.each([['Dashboard', MainDashboardView], ['Users', UsersListView], ['Events', EventsListView]])('%s internal-accounts control', (_n, view) => {
  it('is shown in dev', async () => {
    vi.stubEnv('DEV', true)
    const w = await render(view)
    expect(w.text()).toContain(LABEL)
  })
  it('is hidden outside dev and never sends internal=1', async () => {
    vi.stubEnv('DEV', false)
    const w = await render(view)
    expect(w.text()).not.toContain(LABEL)
    expect(w.text()).not.toContain('Mostrarlos')
    expect(sent().every(p => !p.internal)).toBe(true)
  })
})

describe('hidden-accounts alert and empty states', () => {
  it.each([['Users', UsersListView], ['Events', EventsListView]])('%s: alert only in dev', async (_n, view) => {
    vi.stubEnv('DEV', true)
    expect((await render(view)).text()).toContain('Mostrarlos')
    vi.stubEnv('DEV', false)
    expect((await render(view)).text()).not.toContain('Mostrarlos')
  })
  it('Events empty text points to the control only in dev', async () => {
    vi.stubEnv('DEV', true)
    expect((await render(EventsListView)).text()).toContain('puedes mostrar los de cuentas internas')
    vi.stubEnv('DEV', false)
    const t = (await render(EventsListView)).text()
    expect(t).toContain('Todavía no hay eventos.')
    expect(t).not.toContain('cuentas internas')
  })
  it('Events phone empty state is plain', async () => {
    vi.stubEnv('DEV', false)
    display.small.value = true
    expect((await render(EventsListView)).text()).toContain('Todavía no hay eventos.')
  })
  it('Dashboard sends internal=0 outside dev', async () => {
    vi.stubEnv('DEV', false)
    await render(MainDashboardView)
    expect(sent()[0].internal).toBe(0)
  })
})

describe('the "include internal accounts" checkbox of the list filters (dev)', () => {
  const internalBox = (w: Awaited<ReturnType<typeof render>>) => w.findAll('.v-checkbox').find(c => c.text().includes(LABEL))!.find('input')

  it('Events: ticking it asks again including them', async () => {
    vi.stubEnv('DEV', true)
    const w = await render(EventsListView)
    http.get.mockClear()
    await internalBox(w).setValue(true)
    await flushPromises()
    expect(sent().some(p => p.internal === 1)).toBe(true)
  })

  it('Events: the payment-pending box filters too', async () => {
    vi.stubEnv('DEV', true)
    const w = await render(EventsListView)
    http.get.mockClear()
    await w.findAll('.v-checkbox').find(c => c.text().includes('pago pendiente'))!.find('input').setValue(true)
    await flushPromises()
    expect(sent().some(p => p.paymentPending === 1 || p.paymentPending === true)).toBe(true)
  })

  it('Users: ticking it shows "Quitar filtros", which clears it', async () => {
    vi.stubEnv('DEV', true)
    const w = await render(UsersListView)
    expect(w.text()).not.toContain('Quitar filtros')
    await internalBox(w).setValue(true)
    await flushPromises()
    expect(w.text()).toContain('Quitar filtros')
    await w.findAll('button').find(b => b.text().includes('Quitar filtros'))!.trigger('click')
    await flushPromises()
    expect(w.text()).not.toContain('Quitar filtros')
    expect(internalBox(w).element.checked).toBe(false)
  })
})

