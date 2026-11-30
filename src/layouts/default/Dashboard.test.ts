import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, reactive } from 'vue'
import { VApp } from 'vuetify/components'
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { mountUi } from '@/test/mount'

const display = vi.hoisted(() => ({ mdAndUp: null as unknown as { value: boolean } }))
vi.mock('vuetify', async orig => {
  const { ref } = await import('vue')
  display.mdAndUp = ref(true)
  const real = await orig<typeof import('vuetify')>()
  return { ...real, useDisplay: () => ({ ...real.useDisplay(), mdAndUp: display.mdAndUp }) }
})
const route = reactive({ name: 'MainDashboard', path: '/dashboard', meta: { pageTitle: 'Inicio' } as Record<string, unknown> })
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ push: me.push }) }))
vi.mock('@/services/axios', () => ({ API: { get: vi.fn() } }))
vi.mock('@/modules', () => ({ builtKeys: new Set(['Support', 'Health', 'Events']) }))
const me = vi.hoisted(() => ({ perms: new Set<string>(), email: 'a@b.co' as string | undefined, logout: vi.fn(), push: vi.fn() }))
vi.mock('@/store/currentUser', () => ({ useCurrentUserStore: () => ({ get user() { return { email: me.email } }, can: (p?: string) => !p || me.perms.has(p), logout: me.logout }) }))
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
  display.mdAndUp.value = true
  me.email = 'a@b.co'
  me.perms = new Set(['admin.dashboard.view', 'admin.events.view', 'admin.support.manage', 'admin.system.health', 'admin.users.view'])
  pending.supportNew = 0
  pending.health = null
  pending.start.mockReset()
  pending.stop.mockReset()
  document.body.innerHTML = ''
})

describe('Dashboard layout', () => {
  it('on Inicio the last crumb is plain text (the greeting is the h1) and the search is there', async () => {
    const w = await render()
    expect(w.find('nav[aria-label="Ruta"]').text()).toContain('Admin /')
    expect(w.find('.crumbs__current').text()).toBe('Inicio')
    expect(w.find('.crumbs__current').attributes('aria-current')).toBe('page')
    expect(w.find('h1').exists()).toBe(false)
    expect(w.find('global-search-stub').exists()).toBe(true)
  })

  it('on every other page the title stays the h1', async () => {
    route.name = 'Users'
    route.meta = { pageTitle: 'Usuarios' }
    const w = await render()
    expect(w.findAll('h1')).toHaveLength(1)
    expect(w.find('h1').text()).toBe('Usuarios')
    expect(w.find('.crumbs__current').exists()).toBe(false)
    route.name = 'MainDashboard'
    route.meta = { pageTitle: 'Inicio' }
  })

  it('shows every section as a heading with its items, nothing folds', async () => {
    const w = await render()
    const titles = w.findAll('.section__title').map(t => t.text())
    expect(titles).toEqual(expect.arrayContaining(['Operación', 'Sistema']))
    expect(w.findAll('.v-list-group').length).toBe(0)
    expect(w.text()).toContain('Salud del sistema')
    expect(w.text()).toContain('Inicio')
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

  describe('on a phone', () => {
    it('has a button for the menu, starts closed and closes after choosing a page', async () => {
      display.mdAndUp.value = false
      const { useAppStore } = await import('@/store/app')
      const w = await render()
      const store = useAppStore()
      expect(store.navigationDrawer).toBe(false)
      await w.find('button[aria-label="Abrir el menú"]').trigger('click')
      expect(store.navigationDrawer).toBe(true)
      route.path = '/dashboard/users'
      await flushPromises()
      expect(store.navigationDrawer).toBe(false)
      route.path = '/dashboard'
    })

    it('does not close the menu on a desktop when the page changes', async () => {
      const { useAppStore } = await import('@/store/app')
      await render()
      route.path = '/dashboard/events'
      await flushPromises()
      expect(useAppStore().navigationDrawer).toBe(true)
      route.path = '/dashboard'
    })
  })

  it('copes with a page without a title and a user without an email', async () => {
    route.meta = {}
    me.email = undefined
    const w = await render()
    expect(w.find('.crumbs__current').text()).toBe('')
    route.name = 'Users'
    await flushPromises()
    expect(w.find('h1').text()).toBe('')
    expect(w.find('.v-avatar').text()).toBe('?')
    route.name = 'MainDashboard'
    route.meta = { pageTitle: 'Inicio' }
  })
})
