import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, reactive } from 'vue'
import { VApp } from 'vuetify/components'
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { mountUi } from '@/test/mount'

const route = reactive({ name: 'MainDashboard', path: '/dashboard', meta: { pageTitle: 'Inicio' } as Record<string, unknown> })
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ push: me.push }) }))
vi.mock('@/services/axios', () => ({ API: { get: vi.fn() } }))
vi.mock('@/modules', () => ({ builtKeys: new Set(['Support', 'Health', 'Events']) }))
const me = vi.hoisted(() => ({ perms: new Set<string>(), logout: vi.fn(), push: vi.fn() }))
vi.mock('@/store/currentUser', () => ({ useCurrentUserStore: () => ({ user: { email: 'a@b.co' }, can: (p?: string) => !p || me.perms.has(p), logout: me.logout }) }))
const pending = reactive({ supportNew: 0, health: null as null | { status: string }, start: vi.fn(), stop: vi.fn() })
vi.mock('@/store/pending', () => ({ usePendingStore: () => pending }))

import Dashboard from './Dashboard.vue'

const RouterLink = defineComponent({ props: ['to'], setup: (_p, { slots }) => () => h('a', {}, slots.default?.()) })
const render = async () => {
  const w = mountUi(defineComponent({ render: () => h(VApp, null, { default: () => h(Dashboard) }) }), { global: { stubs: { RouterLink, RouterView: true, GlobalSearch: true, TheLogo: true } } })
  await flushPromises()
  return w
}

beforeEach(() => {
  setActivePinia(createPinia())
  me.perms = new Set(['admin.dashboard.view', 'admin.events.view', 'admin.support.manage', 'admin.system.health', 'admin.users.view'])
  pending.supportNew = 0
  pending.health = null
  pending.start.mockReset()
  pending.stop.mockReset()
  document.body.innerHTML = ''
})

describe('Dashboard layout', () => {
  it('shows "Admin / <page>" with the page as the h1 and the search', async () => {
    const w = await render()
    expect(w.find('nav[aria-label="Ruta"]').text()).toContain('Admin /')
    expect(w.find('h1').text()).toBe('Inicio')
    expect(w.find('global-search-stub').exists()).toBe(true)
  })

  it('keeps every section open (D3), including Sistema', async () => {
    const w = await render()
    const open = w.findAll('.v-list-group--open > .v-list-item .v-list-item-title').map(t => t.text())
    expect(open).toEqual(expect.arrayContaining(['Operación', 'Sistema']))
    expect(open.length).toBe(w.findAll('.v-list-group').length)
  })

  it('starts the counters on entering and stops them on leaving', async () => {
    const w = await render()
    expect(pending.start).toHaveBeenCalledTimes(1)
    w.unmount()
    expect(pending.stop).toHaveBeenCalledTimes(1)
  })

  it('shows no badge and no dot without data', async () => {
    const w = await render()
    expect(w.find('.nav-badge').exists()).toBe(false)
    expect(w.find('.nav-dot').exists()).toBe(false)
  })

  it('badges Soporte with the unanswered requests, readable by a screen reader', async () => {
    pending.supportNew = 3
    const w = await render()
    expect(w.find('.nav-badge').text()).toContain('3')
    expect(w.find('.nav-badge .sr-only').text()).toBe('3 solicitudes sin responder')
    pending.supportNew = 1
    await flushPromises()
    expect(w.find('.nav-badge .sr-only').text()).toBe('1 solicitud sin responder')
  })

  it.each([['ok', 'Servicios operativos'], ['warning', 'Algún servicio con aviso'], ['error', 'Algún servicio con error']])('puts a %s dot with accessible text on Salud del sistema', async (status, text) => {
    pending.health = { status }
    const w = await render()
    const dot = w.find('.nav-dot')
    expect(dot.classes()).toContain(`nav-dot--${status}`)
    expect(dot.attributes('aria-label')).toBe(text)
    expect(dot.attributes('role')).toBe('img')
  })

  it('draws no dot for an unknown state', async () => {
    pending.health = { status: 'unknown' }
    expect((await render()).find('.nav-dot').exists()).toBe(false)
  })

  it('hides what the person cannot open', async () => {
    me.perms = new Set(['admin.dashboard.view'])
    const w = await render()
    expect(w.text()).not.toContain('Soporte')
    expect(w.text()).not.toContain('Salud del sistema')
  })

  it('marks the sections that are not built yet', async () => {
    me.perms = new Set(['admin.dashboard.view', 'admin.content.moderate'])
    const w = await render()
    expect(w.find('.soon-tag').text()).toBe('Pronto')
  })

  it('closes the session from the user menu and goes to the login', async () => {
    const w = await render()
    await w.find('.v-app-bar button.v-btn').trigger('click')
    await flushPromises()
    const item = Array.from(document.body.querySelectorAll('.v-list-item')).find(i => i.textContent?.includes('Cerrar sesión')) as HTMLElement
    item.click()
    expect(me.logout).toHaveBeenCalled()
    expect(me.push).toHaveBeenCalledWith({ name: 'Home' })
  })

  it('highlights the section of the page you are on', async () => {
    route.name = 'Users'
    const w = await render()
    expect(w.find('.group-head--active').text()).toContain('Operación')
    route.name = 'MainDashboard'
  })
})
