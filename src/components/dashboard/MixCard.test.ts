import { describe, expect, it } from 'vitest'
import { mountUi } from '@/test/mount'
import MixCard from './MixCard.vue'

const mix = {
  type: [{ key: 'quinceanera', count: 120 }, { key: 'wedding', count: 80 }, { key: 'birthday', count: 4 }, { key: 'baby', count: 2 }],
  plan: [{ key: 'basic', count: 110 }, { key: 'premium', count: 96 }, { key: 'gold_tier', count: 2 }],
  stage: [{ key: 'draft', count: 87 }, { key: 'save_the_date', count: 23 }, { key: 'invitation', count: 64 }, { key: 'archived', count: 31 }],
}
const card = (props: Record<string, unknown> = {}) => mountUi(MixCard, { props: { mix, state: 'ready', ...props } })
const NB = ' '

describe('MixCard', () => {
  it('starts on the stage with counts and shares', () => {
    const w = card()
    expect(w.find('h2').text()).toBe('Eventos por etapa')
    const rows = w.findAll('.legend__row')
    expect(rows.map(r => r.find('.legend__name').text())).toEqual(['Borrador', 'Save the date', 'Invitación', 'Archivado'])
    expect(rows[0].find('.legend__n').text()).toBe('87')
    expect(rows[0].find('.legend__pct').text()).toBe(`42${NB}%`)
    expect(w.find('.bar').attributes('aria-label')).toContain('Borrador 87')
  })

  it('switches to the plan and to the type, folding the types that are not on sale into "Otros"', async () => {
    const w = card()
    await w.findAll('.seg__btn')[1].trigger('click')
    expect(w.find('h2').text()).toBe('Eventos por plan')
    expect(w.findAll('.legend__name').map(n => n.text())).toEqual(['Gratis', 'Completo', 'gold tier'])
    await w.findAll('.seg__btn')[0].trigger('click')
    expect(w.findAll('.legend__name').map(n => n.text())).toEqual(['Quinceañera', 'Boda', 'Otros'])
    expect(w.findAll('.legend__n')[2].text()).toBe('6')
  })

  it('shows the type rows without "Otros" when there is no other type', async () => {
    const w = card({ mix: { ...mix, type: [{ key: 'wedding', count: 3 }] } })
    await w.findAll('.seg__btn')[0].trigger('click')
    expect(w.findAll('.legend__name').map(n => n.text())).toEqual(['Boda'])
  })

  it('says so when the chosen grouping has no events, and shows the empty block when there are none at all', async () => {
    const w = card({ mix: { ...mix, plan: [] } })
    await w.findAll('.seg__btn')[1].trigger('click')
    expect(w.text()).toContain('No hay eventos para agrupar por plan')
    expect(card({ mix: { type: [], plan: [], stage: [] } }).text()).toContain('Todavía no hay eventos')
    expect(card({ mix: undefined }).text()).toContain('Todavía no hay eventos')
  })

  it('shows the error and loading states', async () => {
    expect(card({ state: 'loading' }).find('.skeleton').exists()).toBe(true)
    const w = card({ state: 'error' })
    await w.find('button').trigger('click')
    expect(w.emitted('retry')).toHaveLength(1)
  })
  it('copes with a grouping the API left out and with rows at zero', async () => {
    const w = card({ mix: { type: [{ key: 'wedding', count: 0 }], stage: [{ key: 'draft', count: 1 }] } })
    await w.findAll('.seg__btn')[0].trigger('click')
    expect(w.text()).toContain('No hay eventos para agrupar por tipo')
    await w.findAll('.seg__btn')[1].trigger('click')
    expect(w.text()).toContain('No hay eventos para agrupar por plan')
  })
})
