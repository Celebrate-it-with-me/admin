import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, nextTick } from 'vue'
import { mount } from '@vue/test-utils'

const api = vi.hoisted(() => ({ get: vi.fn() }))
vi.mock('@/services/axios', () => ({ API: api }))

import { useGlobalSearch, WAIT_MS } from './useGlobalSearch'

const setup = () => {
  let s!: ReturnType<typeof useGlobalSearch>
  const w = mount(defineComponent({ setup() { s = useGlobalSearch(); return () => null } }))
  return { s, w }
}
const answer = (data: object) => ({ data: { data } })
const typed = async (s: ReturnType<typeof useGlobalSearch>, text: string) => { s.q.value = text; await nextTick() }

beforeEach(() => { vi.useFakeTimers(); api.get.mockReset() })
afterEach(() => vi.useRealTimers())

describe('useGlobalSearch', () => {
  it('waits 250 ms after the last key and asks once', async () => {
    api.get.mockResolvedValue(answer({ users: [{ id: 1, name: 'Ana', email: 'a@b.c' }] }))
    const { s } = setup()
    await typed(s, 'an')
    await vi.advanceTimersByTimeAsync(WAIT_MS - 50)
    await typed(s, 'ana')
    await vi.advanceTimersByTimeAsync(WAIT_MS - 50)
    expect(api.get).not.toHaveBeenCalled()
    expect(s.status.value).toBe('loading')
    await vi.advanceTimersByTimeAsync(60)
    expect(api.get).toHaveBeenCalledTimes(1)
    expect(api.get).toHaveBeenCalledWith('search', { params: { q: 'ana' } })
    expect(s.status.value).toBe('ready')
    expect(s.options.value).toHaveLength(1)
    expect(s.active.value).toBe(0)
  })

  it('does not ask for fewer than two characters (trimmed) and clears what it had', async () => {
    api.get.mockResolvedValue(answer({ users: [{ id: 1, name: 'Ana', email: 'a@b.c' }] }))
    const { s } = setup()
    await typed(s, ' a ')
    await vi.advanceTimersByTimeAsync(500)
    expect(api.get).not.toHaveBeenCalled()
    expect(s.status.value).toBe('idle')
    await typed(s, 'ana')
    await vi.advanceTimersByTimeAsync(300)
    expect(s.options.value).toHaveLength(1)
    await typed(s, 'a')
    expect(s.options.value).toHaveLength(0)
    expect(s.status.value).toBe('idle')
  })

  it('throws away the answer of an older question', async () => {
    const pending: ((v: unknown) => void)[] = []
    api.get.mockImplementation(() => new Promise(r => pending.push(r)))
    const { s } = setup()
    await typed(s, 'ana')
    await vi.advanceTimersByTimeAsync(WAIT_MS)
    await typed(s, 'anabel')
    await vi.advanceTimersByTimeAsync(WAIT_MS)
    expect(pending).toHaveLength(2)
    pending[1](answer({ users: [{ id: 2, name: 'Anabel', email: 'x@y.z' }] }))
    await vi.advanceTimersByTimeAsync(0)
    pending[0](answer({ users: [{ id: 1, name: 'Ana', email: 'a@b.c' }] }))
    await vi.advanceTimersByTimeAsync(0)
    expect((s.options.value[0].item as { name: string }).name).toBe('Anabel')
  })

  it('discards an answer that arrives after the text was cleared, and a late error', async () => {
    const pending: { ok: (v: unknown) => void; no: (e: unknown) => void }[] = []
    api.get.mockImplementation(() => new Promise((ok, no) => pending.push({ ok, no })))
    const { s } = setup()
    await typed(s, 'ana')
    await vi.advanceTimersByTimeAsync(WAIT_MS)
    await typed(s, '')
    pending[0].ok(answer({ users: [{ id: 1, name: 'Ana', email: 'a@b.c' }] }))
    await vi.advanceTimersByTimeAsync(0)
    expect(s.options.value).toHaveLength(0)
    await typed(s, 'bea')
    await vi.advanceTimersByTimeAsync(WAIT_MS)
    await typed(s, 'beat')
    await vi.advanceTimersByTimeAsync(WAIT_MS)
    pending[1].no(new Error('late'))
    await vi.advanceTimersByTimeAsync(0)
    expect(s.status.value).toBe('loading')
  })

  it('numbers the options across groups and moves around with wrap', async () => {
    api.get.mockResolvedValue(answer({
      users: [{ id: 1, name: 'A', email: 'a' }],
      events: [{ id: 5, name: 'E', owner: 'o', startDate: null, status: 'draft' }, { id: 6, name: 'F', owner: null, startDate: null, status: 'draft' }],
    }))
    const { s } = setup()
    await typed(s, 'va')
    await vi.advanceTimersByTimeAsync(WAIT_MS)
    expect(s.options.value.map(o => [o.group, o.index])).toEqual([['users', 0], ['events', 1], ['events', 2]])
    s.move(-1)
    expect(s.active.value).toBe(2)
    s.move(1)
    expect(s.active.value).toBe(0)
    s.move(1)
    expect(s.active.value).toBe(1)
  })

  it('does not move without options', () => {
    const { s } = setup()
    s.move(1)
    expect(s.active.value).toBe(-1)
  })

  it('reports empty answers and a missing body', async () => {
    api.get.mockResolvedValue({ data: {} })
    const { s } = setup()
    await typed(s, 'zz')
    await vi.advanceTimersByTimeAsync(WAIT_MS)
    expect(s.status.value).toBe('ready')
    expect(s.options.value).toHaveLength(0)
    expect(s.active.value).toBe(-1)
  })

  it('tells a rate limit from another failure, and retries', async () => {
    api.get.mockRejectedValueOnce({ response: { status: 429 } })
    const { s } = setup()
    await typed(s, 'ana')
    await vi.advanceTimersByTimeAsync(WAIT_MS)
    expect(s.status.value).toBe('limited')
    api.get.mockRejectedValueOnce(new Error('x'))
    s.retry()
    await vi.advanceTimersByTimeAsync(0)
    expect(s.status.value).toBe('error')
    api.get.mockResolvedValueOnce(answer({}))
    s.retry()
    await vi.advanceTimersByTimeAsync(0)
    expect(s.status.value).toBe('ready')
  })

  it('retry does nothing for a short text, reset clears everything', async () => {
    const { s } = setup()
    s.retry()
    expect(api.get).not.toHaveBeenCalled()
    api.get.mockResolvedValue(answer({ users: [{ id: 1, name: 'A', email: 'a' }] }))
    await typed(s, 'ana')
    await vi.advanceTimersByTimeAsync(WAIT_MS)
    s.reset()
    expect(s.q.value).toBe('')
    expect(s.options.value).toHaveLength(0)
    expect(s.status.value).toBe('idle')
  })

  it('stops the timer when unmounted', async () => {
    const { s, w } = setup()
    await typed(s, 'ana')
    w.unmount()
    await vi.advanceTimersByTimeAsync(WAIT_MS * 2)
    expect(api.get).not.toHaveBeenCalled()
  })
})
