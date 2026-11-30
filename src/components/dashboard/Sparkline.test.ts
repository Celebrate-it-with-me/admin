import { describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import Sparkline from './Sparkline.vue'

describe('Sparkline', () => {
  it('draws a line from the lowest to the highest value and hides from screen readers', () => {
    const w = mount(Sparkline, { props: { values: [0, 5, 10] } })
    expect(w.attributes('aria-hidden')).toBe('true')
    const pts = w.find('polyline').attributes('points')!.split(' ').map(p => p.split(',').map(Number))
    expect(pts).toHaveLength(3)
    expect(pts[0][1]).toBeGreaterThan(pts[2][1]) // SVG y grows downwards
    expect(w.find('polyline').classes()).not.toContain('spark__line--flat')
  })
  it('draws a dashed flat line for a series that does not move (all zeros) or has too few points', () => {
    expect(mount(Sparkline, { props: { values: [0, 0, 0] } }).find('polyline').classes()).toContain('spark__line--flat')
    expect(mount(Sparkline, { props: { values: [] } }).find('line').classes()).toContain('spark__line--flat')
    expect(mount(Sparkline, { props: { values: [4] } }).find('line').exists()).toBe(true)
  })
  it('can be muted', () => {
    expect(mount(Sparkline, { props: { values: [1, 2], muted: true } }).find('polyline').classes()).toContain('spark__line--muted')
  })
})
