import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { useElementWidth } from './useElementWidth'

let callback: ResizeObserverCallback = () => {}
const disconnect = vi.fn()
afterEach(() => disconnect.mockReset())

const make = (clientWidth: number) => {
  globalThis.ResizeObserver = class { constructor(cb: ResizeObserverCallback) { callback = cb } observe() {} unobserve() {} disconnect = disconnect } as unknown as typeof ResizeObserver
  const show = ref(false)
  let width!: ReturnType<typeof useElementWidth>
  const el = ref<HTMLElement | null>(null)
  const C = defineComponent({
    setup() { width = useElementWidth(el, 500); return () => (show.value ? h('div', { ref: el }) : null) },
  })
  const w = mount(C, { attachTo: document.body })
  return { w, show, width: () => width.value, setClient: () => Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, value: clientWidth }) }
}

describe('useElementWidth', () => {
  it('keeps the fallback until the element exists, then follows it (blocks render after loading)', async () => {
    const t = make(321)
    t.setClient()
    expect(t.width()).toBe(500)
    t.show.value = true
    await nextTick(); await nextTick()
    expect(t.width()).toBe(321)
    callback([{ contentRect: { width: 400.7 } } as ResizeObserverEntry], {} as ResizeObserver)
    expect(t.width()).toBe(400)
    callback([{ contentRect: { width: 0 } } as ResizeObserverEntry], {} as ResizeObserver)
    expect(t.width()).toBe(400)
    t.show.value = false
    await nextTick(); await nextTick()
    expect(disconnect).toHaveBeenCalled()
    t.w.unmount()
  })
})
