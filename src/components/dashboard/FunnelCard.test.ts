import { describe, expect, it } from 'vitest'
import { mountUi } from '@/test/mount'
import FunnelCard from './FunnelCard.vue'

const f = (...counts: number[]) => (['signups', 'event', 'guests', 'published', 'paid'] as const).map((key, i) => ({ key, count: counts[i] }))
const card = (funnel: ReturnType<typeof f> | undefined, state = 'ready') => mountUi(FunnelCard, { props: { funnel, days: 30, state: state as 'ready' } })
const NB = ' '

describe('FunnelCard', () => {
  it('shows each step with its count, the share of the previous step and a bar', () => {
    const w = card(f(248, 161, 112, 74, 41))
    const rows = w.findAll('.funnel__row')
    expect(rows).toHaveLength(5)
    expect(rows[0].text()).toContain('Se registraron')
    expect(rows[0].find('.funnel__rate').text()).toBe('')
    expect(rows[1].find('.funnel__rate').text()).toBe(`65${NB}%`)
    expect(rows[4].find('.funnel__rate').text()).toBe(`55${NB}%`)
    expect(rows[1].find('.funnel__bar').attributes('style')).toContain('width: 65%')
  })

  it('names the biggest drop', () => {
    expect(card(f(248, 161, 112, 74, 41)).find('.drop').text()).toBe(`La mayor caída está entre Publicaron y Pagaron (55${NB}% convierte).`)
  })

  it('has no sentence when nobody is lost or a step has no one before it', () => {
    expect(card(f(10, 10, 10, 10, 10)).find('.drop').exists()).toBe(false)
    expect(card(f(5, 0, 0, 0, 0)).find('.drop').text()).toContain(`Se registraron y Crearon un evento (0${NB}% convierte)`)
  })

  it('keeps a sliver of bar for a tiny count', () => {
    expect(card(f(1000, 1, 0, 0, 0)).findAll('.funnel__bar')[1].attributes('style')).toContain('width: 3%')
  })

  it('shows a message when nobody registered, and nothing when the block is missing', () => {
    expect(card(f(0, 0, 0, 0, 0)).text()).toContain('Nadie se registró en los últimos 30 días')
    expect(card(undefined).text()).toContain('Nadie se registró')
  })

  it('shows the loading and error states', async () => {
    expect(card(undefined, 'loading').find('.skeleton').exists()).toBe(true)
    const w = card(undefined, 'error')
    await w.find('button').trigger('click')
    expect(w.emitted('retry')).toHaveLength(1)
  })
  it('shows an unknown step by its key', () => {
    expect(card([{ key: 'mystery', count: 3 }, { key: 'paid', count: 1 }] as never).text()).toContain('mystery')
  })

  it('shows no share, no bar over 100 % and no drop for a step above the one before it (paid before publishing)', () => {
    const w = card(f(10, 8, 6, 2, 5))
    const paid = w.findAll('.funnel__row')[4]
    expect(paid.find('.funnel__rate').text()).toBe('')
    expect(paid.text()).not.toContain('250')
    expect(w.text()).not.toContain('250')
    const wide = card(f(10, 8, 6, 2, 50))
    expect(wide.findAll('.funnel__bar')[4].attributes('style')).toContain('width: 100%')
    // the biggest drop is the real one (Publicaron: 2 of 6), not the step that grew
    expect(w.find('.drop').text()).toContain('Cargaron invitados y Publicaron')
  })
})
