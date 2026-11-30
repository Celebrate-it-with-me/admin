import { describe, expect, it } from 'vitest'
import { mountUi } from '@/test/mount'
import UsageCard from './UsageCard.vue'

const usage = { guests: 6420, attending: 3102, answered: 3724, answerRate: 58, upcoming: 38, upcomingDraft: 6, liveEvents: 74 }
const card = (props: Record<string, unknown> = {}) => mountUi(UsageCard, { props: { usage, state: 'ready', ...props } })
const NB = ' '

describe('UsageCard', () => {
  it('is the dark block with the real numbers', () => {
    const w = card()
    expect(w.classes()).toContain('block--dark')
    expect(w.text()).toContain('6,420')
    expect(w.text()).toContain(`58${NB}%`)
    expect(w.text()).toContain('3,724 respuestas · 3,102 asisten')
    expect(w.text()).toContain('74')
    expect(w.text()).toContain('en los próximos 30 días (6 sin publicar)')
  })
  it('exposes the answer rate as a progress bar, clamped to 0-100', () => {
    const bar = card().find('[role="progressbar"]')
    expect(bar.attributes('aria-valuenow')).toBe('58')
    expect(card({ usage: { ...usage, answerRate: 140 } }).find('[role="progressbar"]').attributes('aria-valuenow')).toBe('100')
  })
  it('uses the singular', () => {
    const w = card({ usage: { ...usage, answered: 1, attending: 1, liveEvents: 1, upcomingDraft: 0 } })
    expect(w.text()).toContain('1 respuesta · 1 asiste')
    expect(w.text()).toContain('publicado ahora')
    expect(w.text()).not.toContain('sin publicar')
  })
  it('explains itself when there is no real usage yet, or no data', () => {
    const idle = { guests: 0, attending: 0, answered: 0, answerRate: 0, upcoming: 0, upcomingDraft: 0, liveEvents: 0 }
    expect(card({ usage: idle }).text()).toContain('Todavía no hay uso real')
    expect(card({ usage: undefined }).text()).toContain('Todavía no hay uso real')
  })
  it('shows error and loading', async () => {
    expect(card({ state: 'loading' }).find('.skeleton').exists()).toBe(true)
    const w = card({ state: 'error' })
    await w.find('button').trigger('click')
    expect(w.emitted('retry')).toHaveLength(1)
  })
  it('treats a missing answer rate as zero', () => {
    expect(card({ usage: { ...usage, answerRate: undefined } }).find('[role="progressbar"]').attributes('aria-valuenow')).toBe('0')
  })
})
