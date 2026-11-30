import { describe, expect, it } from 'vitest'
import { mountUi } from '@/test/mount'
import AttentionCard from './AttentionCard.vue'

const RouterLink = { props: ['to'], template: '<a :data-to="JSON.stringify(to)"><slot /></a>' }
const NOW = new Date('2026-11-29T20:00:00Z').getTime()
const full = {
  supportNew: { count: 3, oldestAt: '2026-11-29T14:00:00Z' },
  draftsSoon: { count: 4, from: '2026-11-29', to: '2026-12-01' },
  paymentsFailed: { count: 3, failed: 2, needsReview: 1 },
  couponsEnding: { count: 2 },
  overFreeLimit: { count: 1 },
}
const health = (status: string, items: object[] = []) => ({ status, checkedAt: 'x', items }) as never
const card = (props: Record<string, unknown> = {}) => mountUi(AttentionCard, { props: { pending: full, state: 'ok', now: NOW, ...props }, global: { stubs: { RouterLink } } })
const dest = (w: ReturnType<typeof card>) => w.findAll('a.row').map(a => JSON.parse(a.attributes('data-to')!).name)

describe('AttentionCard', () => {
  it('lists every pending item as a whole clickable row with its counter, and sums them', () => {
    const w = card()
    expect(w.findAll('a.row')).toHaveLength(5)
    expect(dest(w)).toEqual(['Support', 'Events', 'Purchases', 'Coupons', 'Events'])
    expect(w.find('.count').text()).toBe('13 pendientes')
    const first = w.findAll('a.row')[0]
    expect(first.find('.badge').text()).toBe('3')
    expect(first.text()).toContain('Solicitudes de soporte sin responder')
    expect(first.text()).toContain('La más antigua, hace 6 h')
    expect(w.findAll('a.row')[2].text()).toContain('2 rechazados en 7 días · 1 por revisar')
  })

  it('uses the singular and a fallback line', () => {
    const w = card({ pending: { supportNew: { count: 1, oldestAt: null }, draftsSoon: { count: 1, from: '', to: '' }, paymentsFailed: { count: 1, failed: 0, needsReview: 0 }, couponsEnding: { count: 1 }, overFreeLimit: { count: 1 } } })
    const text = w.text()
    expect(text).toContain('Solicitud de soporte sin responder')
    expect(text).toContain('Esperan una primera respuesta')
    expect(text).toContain('Evento en 48 h sin publicar')
    expect(text).toContain('Pago fallido')
    expect(text).toContain('Revísalos en Compras')
    expect(text).toContain('Código por vencer o agotarse')
    expect(text).toContain('Evento pasó el tope gratis')
    expect(w.find('.count').text()).toBe('5 pendientes')
  })

  it('skips what is at zero or what the person cannot see', () => {
    const w = card({ pending: { supportNew: { count: 0, oldestAt: null }, draftsSoon: { count: 2, from: '', to: '' } } })
    expect(dest(w)).toEqual(['Events'])
  })

  it('says everything is in order when there is nothing', () => {
    const w = card({ pending: {} })
    expect(w.text()).toContain('Todo en orden')
    expect(w.find('.count').exists()).toBe(false)
  })

  it('shows loading (also before the first request) and an error with retry', async () => {
    expect(card({ state: 'loading' }).find('.skeleton').exists()).toBe(true)
    expect(card({ state: 'idle' }).find('.skeleton').exists()).toBe(true)
    const w = card({ state: 'error' })
    await w.find('button').trigger('click')
    expect(w.emitted('retry')).toHaveLength(1)
  })

  describe('status line (only with the permission)', () => {
    const line = (props: Record<string, unknown>) => card({ canHealth: true, healthState: 'ok', ...props }).find('[data-test="health-line"]')
    it('is absent without it', () => expect(card({ health: health('ok') }).find('[data-test="health-line"]').exists()).toBe(false))
    it('says all is operational and links to the health page', () => {
      const l = line({ health: health('ok') })
      expect(l.text()).toBe('Todos los servicios operativos')
      expect(l.attributes('data-to')).toBe(JSON.stringify({ name: 'Health' }))
      expect(l.find('.dot--ok').exists()).toBe(true)
    })
    it('names the services with a warning, with what they are running on', () => {
      const l = line({ health: health('warning', [{ key: 'payments', status: 'warning', detail: 'test' }, { key: 'whatsapp', status: 'warning', detail: 'fake' }, { key: 'mail', status: 'ok' }]) })
      expect(l.text()).toBe('Con aviso: Pagos (pruebas), WhatsApp (simulado)')
      expect(l.find('.dot--warning').exists()).toBe(true)
    })
    it('names the failing services', () => {
      const l = line({ health: health('error', [{ key: 'redis', status: 'error' }, { key: 'odd', status: 'error', detail: 'zzz' }]) })
      expect(l.text()).toBe('Con error: Redis, odd')
      expect(l.find('.dot--error').exists()).toBe(true)
    })
    it('admits when it cannot tell, without a link when the check failed', () => {
      expect(line({ health: health('unknown') }).text()).toContain('no se pudo confirmar')
      const failed = line({ health: null, healthState: 'error' })
      expect(failed.text()).toBe('No pudimos comprobar los servicios')
      expect(failed.attributes('data-to')).toBeUndefined()
      expect(line({ health: null, healthState: 'loading' }).text()).toContain('Comprobando')
    })
  })
  it('uses the plural for several events over the free limit', () => {
    expect(card({ pending: { overFreeLimit: { count: 2 } } }).text()).toContain('Eventos pasaron el tope gratis')
  })
})
