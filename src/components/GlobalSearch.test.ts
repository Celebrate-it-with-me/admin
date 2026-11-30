import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountUi } from '@/test/mount'

const api = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/services/axios', () => ({ API: api }))
const push = vi.hoisted(() => vi.fn())
vi.mock('vue-router', () => ({ useRouter: () => ({ push }) }))
const store = vi.hoisted(() => ({ perms: ['admin.users.view', 'admin.events.view', 'admin.purchases.manage'] as string[] }))
vi.mock('@/store/currentUser', () => ({ useCurrentUserStore: () => ({ can: (p?: string) => !p || store.perms.includes(p) }) }))
const display = vi.hoisted(() => ({ xs: null as unknown as { value: boolean }, mdAndUp: null as unknown as { value: boolean } }))
vi.mock('vuetify', async orig => {
  const { ref } = await import('vue')
  display.xs = ref(false)
  display.mdAndUp = ref(true)
  return { ...(await orig<typeof import('vuetify')>()), useDisplay: () => ({ xs: display.xs, mdAndUp: display.mdAndUp }) }
})

import GlobalSearch from './GlobalSearch.vue'

const results = {
  users: [{ id: 7, name: 'Valentina Rojas', email: 'v@x.co' }, { id: 8, name: '', email: 'internal@x.co', internal: true }],
  events: [{ id: 3, name: 'XV de Valentina', owner: 'Marisol', startDate: '2026-12-05T23:00:00Z', status: 'published' }],
  purchases: [{ id: 9, eventId: 3, event: 'XV de Valentina', buyer: null, amountCents: 7900, currency: 'USD', status: 'paid', internal: true }],
}

const mountIt = () => mountUi(GlobalSearch)
const field = () => document.body.querySelector('input[role="combobox"]') as HTMLInputElement
const options = () => Array.from(document.body.querySelectorAll('[role="option"]')) as HTMLElement[]
const type = async (text: string) => { const f = field(); f.value = text; f.dispatchEvent(new Event('input')); await vi.advanceTimersByTimeAsync(300); await flushPromises() }
const press = async (key: string) => { field().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })); await flushPromises() }
const openIt = async (w: ReturnType<typeof mountIt>) => { await w.find('button.trigger').trigger('click'); await flushPromises() }

beforeEach(() => {
  vi.useFakeTimers()
  api.get.mockReset().mockResolvedValue({ data: { data: results } })
  push.mockReset()
  store.perms = ['admin.users.view', 'admin.events.view', 'admin.purchases.manage']
  display.xs.value = false
  display.mdAndUp.value = true
})
afterEach(() => { vi.useRealTimers(); document.body.innerHTML = '' })

describe('GlobalSearch', () => {
  it('is hidden for someone who can open no kind of result', () => {
    store.perms = ['admin.dashboard.view']
    expect(mountIt().find('button').exists()).toBe(false)
  })

  it('opens from the button and with Ctrl+K / Cmd+K, which also closes it', async () => {
    const w = mountIt()
    expect(field()).toBeNull()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))
    await flushPromises()
    expect(field()).not.toBeNull()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'K', metaKey: true }))
    await flushPromises()
    await vi.advanceTimersByTimeAsync(400)
    expect(document.body.querySelector('.search-overlay.v-overlay--active')).toBeNull()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k' }))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'j', ctrlKey: true }))
    await flushPromises()
    expect(document.body.querySelector('.search-overlay.v-overlay--active')).toBeNull()
    await openIt(w)
    expect(field()).not.toBeNull()
  })

  it('does not react to the shortcut without a permission', async () => {
    store.perms = []
    mountIt()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))
    await flushPromises()
    expect(field()).toBeNull()
  })

  it('shows a hint, asks for two letters, then groups the results', async () => {
    const w = mountIt()
    await openIt(w)
    expect(document.body.textContent).toContain('Escribe un nombre')
    await type('v')
    expect(document.body.textContent).toContain('Escribe al menos 2 letras')
    await type('va')
    expect(api.get).toHaveBeenCalledWith('search', { params: { q: 'va' } })
    expect(document.body.textContent).toContain('Cuentas')
    expect(document.body.textContent).toContain('Eventos')
    expect(document.body.textContent).toContain('Pagos')
    expect(options()).toHaveLength(4)
    expect(options()[0].getAttribute('aria-selected')).toBe('true')
    expect(field().getAttribute('aria-activedescendant')).toBe(options()[0].id)
    expect(document.body.textContent).toContain('$79 · XV de Valentina')
    expect(document.body.textContent).toContain('Pagado')
    expect(document.body.textContent).toContain('Publicado')
    expect(document.body.textContent).toContain('sáb 5 dic')
    expect(document.body.textContent).toContain('Interna')
  })

  it('moves with the arrows and opens with Enter: user, event, and the event of a purchase', async () => {
    const w = mountIt()
    await openIt(w)
    await type('va')
    await press('Enter')
    expect(push).toHaveBeenLastCalledWith({ name: 'UserDetail', params: { id: 7 } })

    await openIt(w)
    await type('va')
    await press('ArrowDown'); await press('ArrowDown'); await press('ArrowDown')
    expect(options()[3].getAttribute('aria-selected')).toBe('true')
    await press('ArrowUp'); await press('ArrowUp')
    await press('Enter')
    expect(push).toHaveBeenLastCalledWith({ name: 'UserDetail', params: { id: 8 } })

    await openIt(w)
    await type('va')
    await press('ArrowDown'); await press('ArrowDown')
    await press('Enter')
    expect(push).toHaveBeenLastCalledWith({ name: 'EventDetail', params: { id: 3 } })

    await openIt(w)
    await type('va')
    await press('ArrowUp')
    await press('Enter')
    expect(push).toHaveBeenLastCalledWith({ name: 'EventDetail', params: { id: 3 } })
  })

  it('opens a result by click and moves the highlight with the mouse', async () => {
    const w = mountIt()
    await openIt(w)
    await type('va')
    options()[1].dispatchEvent(new MouseEvent('mousemove', { bubbles: true }))
    await flushPromises()
    expect(options()[1].getAttribute('aria-selected')).toBe('true')
    options()[2].click()
    expect(push).toHaveBeenCalledWith({ name: 'EventDetail', params: { id: 3 } })
  })

  it('Enter with nothing highlighted does nothing, other keys are ignored', async () => {
    const w = mountIt()
    await openIt(w)
    await press('Enter')
    await press('a')
    expect(push).not.toHaveBeenCalled()
  })

  it('says when nothing matched, and shows only the groups the API sent', async () => {
    api.get.mockResolvedValueOnce({ data: { data: {} } })
    const w = mountIt()
    await openIt(w)
    await type('zzz')
    expect(document.body.textContent).toContain('Sin resultados para «zzz»')
    api.get.mockResolvedValueOnce({ data: { data: { events: results.events } } })
    await type('zzzx')
    expect(document.body.textContent).not.toContain('Cuentas')
    expect(options()).toHaveLength(1)
  })

  it('explains errors and a rate limit, and retries', async () => {
    api.get.mockRejectedValueOnce(new Error('x'))
    const w = mountIt()
    await openIt(w)
    await type('ana')
    expect(document.body.textContent).toContain('No pudimos buscar')
    api.get.mockRejectedValueOnce({ response: { status: 429 } })
    await type('anab')
    expect(document.body.textContent).toContain('Demasiadas búsquedas seguidas')
    const retry = Array.from(document.body.querySelectorAll('button')).find(b => b.textContent?.includes('Reintentar')) as HTMLElement
    retry.click()
    await flushPromises()
    expect(options().length).toBe(4)
  })

  it('forgets the search when it closes', async () => {
    const w = mountIt()
    await openIt(w)
    await type('va')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))
    await flushPromises()
    await openIt(w)
    expect(field().value).toBe('')
    expect(options()).toHaveLength(0)
  })

  it('on a phone it is an icon button and a full-screen dialog with a close button', async () => {
    display.xs.value = true
    display.mdAndUp.value = false
    const w = mountIt()
    expect(w.find('button.trigger').exists()).toBe(false)
    await w.find('button[aria-label="Buscar"]').trigger('click')
    await flushPromises()
    expect(field()).not.toBeNull()
    ;(document.body.querySelector('button[aria-label="Cerrar la búsqueda"]') as HTMLElement).click()
    await flushPromises()
    await vi.advanceTimersByTimeAsync(400)
    expect(document.body.querySelector('.search-overlay.v-overlay--active')).toBeNull()
  })

  it('writes every kind of line, including the ones with missing data and unknown states', async () => {
    api.get.mockResolvedValue({ data: { data: {
      events: [{ id: 1, name: 'Sin fecha', owner: null, startDate: null, status: 'weird' }],
      purchases: [{ id: 2, eventId: 1, event: 'E', buyer: 'B', amountCents: 100, currency: 'USD', status: 'odd' }],
    } } })
    const w = mountIt()
    await openIt(w)
    await type('xx')
    expect(document.body.textContent).toContain('weird')
    expect(document.body.textContent).toContain('odd')
    expect(document.body.textContent).toContain('$1 · E')
  })

  it('closes with Escape (the dialog says so) and stops listening when unmounted', async () => {
    const w = mountIt()
    await openIt(w)
    document.body.querySelector('.search-overlay')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    await flushPromises()
    await vi.advanceTimersByTimeAsync(400)
    expect(document.body.querySelector('.search-overlay.v-overlay--active')).toBeNull()
    w.unmount()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'k', ctrlKey: true }))
    await flushPromises()
    expect(field()).toBeNull()
  })

  it('shows the Mac shortcut on Apple devices', () => {
    const spy = vi.spyOn(navigator, 'platform', 'get').mockReturnValue('MacIntel')
    expect(mountIt().find('.kbd').text()).toBe('⌘K')
    spy.mockRestore()
  })

  it('on a tablet it is an icon button too, but the dialog is not full screen', async () => {
    display.mdAndUp.value = false
    const w = mountIt()
    expect(w.find('button.trigger').exists()).toBe(false)
    await w.find('button[aria-label="Buscar"]').trigger('click')
    await flushPromises()
    expect(field()).not.toBeNull()
    expect(document.body.querySelector('.v-dialog--fullscreen')).toBeNull()
  })
})

