import { describe, expect, it } from 'vitest'
import { mountUi } from '@/test/mount'
import DashboardBlock from './DashboardBlock.vue'

const block = (props: Record<string, unknown> = {}, slots: Record<string, string> = { default: '<p class="content">hi</p>' }) =>
  mountUi(DashboardBlock, { props: { title: 'Embudo', ...props }, slots })

describe('DashboardBlock', () => {
  it('shows the title, subtitle and content when ready, labelled by its heading', () => {
    const w = block({ subtitle: 'Sub' })
    expect(w.find('h2').text()).toBe('Embudo')
    expect(w.text()).toContain('Sub')
    expect(w.find('.content').exists()).toBe(true)
    expect(w.attributes('aria-labelledby')).toBe(w.find('h2').attributes('id'))
    expect(w.attributes('aria-busy')).toBe('false')
  })
  it('shows a skeleton while loading', () => {
    const w = block({ state: 'loading' })
    expect(w.find('.skeleton').exists()).toBe(true)
    expect(w.find('.content').exists()).toBe(false)
    expect(w.attributes('aria-busy')).toBe('true')
  })
  it('shows the error with "Reintentar" and asks to retry, without the subtitle', async () => {
    const w = block({ state: 'error', subtitle: 'Sub' })
    expect(w.find('[role="alert"]').text()).toContain('No pudimos cargar esto')
    expect(w.text()).not.toContain('Sub')
    await w.find('button').trigger('click')
    expect(w.emitted('retry')).toHaveLength(1)
  })
  it('shows the empty message, optionally good news, and the dark variant', () => {
    const w = block({ state: 'empty', emptyTitle: 'Todo en orden', emptyText: 'Nada', emptyOk: true, dark: true })
    expect(w.text()).toContain('Todo en orden')
    expect(w.text()).toContain('Nada')
    expect(w.find('.notice__icon--ok').exists()).toBe(true)
    expect(w.classes()).toContain('block--dark')
  })
  it('puts actions in the header only when ready, and the foot when ready or empty', () => {
    const slots = { default: 'x', actions: '<b class="act">a</b>', foot: '<i class="foot-c">f</i>' }
    expect(block({}, slots).find('.act').exists()).toBe(true)
    expect(block({ state: 'empty' }, slots).find('.act').exists()).toBe(false)
    expect(block({ state: 'empty' }, slots).find('.foot-c').exists()).toBe(true)
    expect(block({ state: 'error' }, slots).find('.foot-c').exists()).toBe(false)
  })
  it('bare: hides the header and drops the padding when ready, shows it otherwise', () => {
    expect(block({ bare: true }).find('header').classes()).toContain('sr-only')
    expect(block({ bare: true }).classes()).toContain('block--bare')
    expect(block({ bare: true, state: 'error' }).find('header').classes()).not.toContain('sr-only')
  })
})
