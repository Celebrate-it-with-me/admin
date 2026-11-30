import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const api = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/services/axios', () => ({ API: api }))
const user = vi.hoisted(() => ({ isLoaded: true, can: vi.fn(() => true) }))
vi.mock('@/store/currentUser', () => ({ useCurrentUserStore: () => user }))

import { usePendingStore, REFRESH_MS } from './pending'

const reply = (url: string) => {
  if (url === 'pending') return Promise.resolve({ data: { data: { supportNew: { count: 3, oldestAt: null }, draftsSoon: { count: 4, from: 'a', to: 'b' } } } })
  return Promise.resolve({ data: { data: { status: 'ok', checkedAt: 'x', items: [] } } })
}

beforeEach(() => {
  vi.useFakeTimers()
  setActivePinia(createPinia())
  api.get.mockReset().mockImplementation(reply)
  user.isLoaded = true
  user.can.mockReset().mockReturnValue(true)
})
afterEach(() => vi.useRealTimers())

describe('pending store', () => {
  it('loads the counters and the health, and sums them', async () => {
    const s = usePendingStore()
    await s.load()
    expect(s.status).toBe('ok')
    expect(s.healthStatus).toBe('ok')
    expect(s.supportNew).toBe(3)
    expect(s.total).toBe(7)
    expect(s.health?.status).toBe('ok')
  })

  it('does not ask without a session, nor for health without the permission', async () => {
    user.isLoaded = false
    const s = usePendingStore()
    await s.load()
    expect(api.get).not.toHaveBeenCalled()
    user.isLoaded = true
    user.can.mockReturnValue(false)
    await s.load()
    expect(api.get).toHaveBeenCalledTimes(1)
    expect(api.get).toHaveBeenCalledWith('pending')
    expect(s.healthStatus).toBe('idle')
  })

  it('asks at most once per two minutes unless forced', async () => {
    const s = usePendingStore()
    await s.load()
    await s.load()
    expect(api.get).toHaveBeenCalledTimes(2) // pending + health, once
    vi.setSystemTime(Date.now() + REFRESH_MS + 1)
    await s.load()
    expect(api.get).toHaveBeenCalledTimes(4)
    await s.load(true)
    expect(api.get).toHaveBeenCalledTimes(6)
  })

  it('shows an error only when nothing was ever loaded, and keeps the last data after a failed refresh', async () => {
    api.get.mockRejectedValue(new Error('down'))
    const s = usePendingStore()
    await s.load()
    expect(s.status).toBe('error')
    expect(s.healthStatus).toBe('error')

    api.get.mockImplementation(reply)
    await s.load(true)
    expect(s.status).toBe('ok')
    api.get.mockRejectedValue(new Error('down'))
    await s.load(true)
    expect(s.status).toBe('ok')
    expect(s.healthStatus).toBe('ok')
    expect(s.supportNew).toBe(3)
  })

  it('treats a health answer without data as a failure', async () => {
    api.get.mockImplementation((url: string) => (url === 'pending' ? reply(url) : Promise.resolve({ data: {} })))
    const s = usePendingStore()
    await s.load()
    expect(s.healthStatus).toBe('error')
  })

  it('ignores an answer that a newer round has overtaken', async () => {
    let release: (v: unknown) => void = () => {}
    api.get.mockImplementationOnce(() => new Promise(r => { release = r })).mockImplementation(reply)
    const s = usePendingStore()
    const first = s.load()
    await s.load(true)
    release({ data: { data: { supportNew: { count: 99, oldestAt: null } } } })
    await first
    expect(s.supportNew).toBe(3)
  })

  it('refreshes when the tab comes back and every two minutes, and stops', async () => {
    const s = usePendingStore()
    s.start()
    await vi.advanceTimersByTimeAsync(0)
    expect(api.get).toHaveBeenCalledTimes(2)

    vi.setSystemTime(Date.now() + REFRESH_MS + 1)
    document.dispatchEvent(new Event('visibilitychange'))
    await vi.advanceTimersByTimeAsync(0)
    expect(api.get).toHaveBeenCalledTimes(4)

    await vi.advanceTimersByTimeAsync(REFRESH_MS + 1)
    expect(api.get).toHaveBeenCalledTimes(6)

    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    await vi.advanceTimersByTimeAsync(REFRESH_MS + 1)
    expect(api.get).toHaveBeenCalledTimes(6)

    s.stop()
    s.stop()
  })

  it('resets everything', async () => {
    const s = usePendingStore()
    await s.load()
    s.reset()
    expect(s.total).toBe(0)
    expect(s.health).toBeNull()
    expect(s.status).toBe('idle')
  })

  it('copes with answers that carry no data', async () => {
    api.get.mockResolvedValue({ data: {} })
    const s = usePendingStore()
    await s.load()
    expect(s.status).toBe('ok')
    expect(s.total).toBe(0)
    expect(s.supportNew).toBe(0)
    s.pending.supportNew = undefined
    expect(s.total).toBe(0)
    api.get.mockResolvedValue({})
    await s.load(true)
    expect(s.status).toBe('ok')
  })

  it('keeps the last health when a refresh returns nothing', async () => {
    const s = usePendingStore()
    await s.load()
    api.get.mockImplementation((url: string) => (url === 'pending' ? reply(url) : Promise.resolve({ data: {} })))
    await s.load(true)
    expect(s.healthStatus).toBe('ok')
    expect(s.health?.status).toBe('ok')
  })
})
