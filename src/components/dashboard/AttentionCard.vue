<script setup lang="ts">
import { computed } from 'vue'
import type { HealthSummary, PendingData } from '@/types'
import type { PendingStatus } from '@/store/pending'
import { ago, formatCount, plural } from '@/utils/dashboardFormat'
import DashboardBlock, { type BlockState } from './DashboardBlock.vue'

const props = defineProps<{
  pending: PendingData
  state: PendingStatus
  /** The status line at the foot: only for people who can see the system health. */
  health?: HealthSummary | null
  healthState?: PendingStatus
  canHealth?: boolean
  now?: number
}>()
defineEmits<{ retry: [] }>()

type Key = keyof PendingData
interface Row { key: Key; route: string; tone: 'strong' | 'rose' | 'gold' | 'neutral'; title: string; sub: string; count: number }

// The destinations do not read filters from the URL yet (checked 2026-11-29): they open unfiltered.
// TODO: link Soporte with status=new, Eventos with the draftsSoon from/to and status=draft, Compras with the failed ones, once those pages read their filters.
const rows = computed<Row[]>(() => {
  const p = props.pending
  const out: (Row | null)[] = [
    p.supportNew?.count ? { key: 'supportNew', route: 'Support', tone: 'strong', count: p.supportNew.count,
      title: `${p.supportNew.count === 1 ? 'Solicitud' : 'Solicitudes'} de soporte sin responder`,
      sub: p.supportNew.oldestAt ? `La más antigua, hace ${ago(p.supportNew.oldestAt, props.now)}` : 'Esperan una primera respuesta' } : null,
    p.draftsSoon?.count ? { key: 'draftsSoon', route: 'Events', tone: 'gold', count: p.draftsSoon.count,
      title: `${p.draftsSoon.count === 1 ? 'Evento' : 'Eventos'} en 48 h sin publicar`, sub: 'Siguen en borrador' } : null,
    p.paymentsFailed?.count ? { key: 'paymentsFailed', route: 'Purchases', tone: 'rose', count: p.paymentsFailed.count,
      title: p.paymentsFailed.count === 1 ? 'Pago fallido' : 'Pagos fallidos',
      sub: [p.paymentsFailed.failed ? `${plural(p.paymentsFailed.failed, 'rechazado', 'rechazados')} en 7 días` : '', p.paymentsFailed.needsReview ? `${formatCount(p.paymentsFailed.needsReview)} por revisar` : ''].filter(Boolean).join(' · ') || 'Revísalos en Compras' } : null,
    p.couponsEnding?.count ? { key: 'couponsEnding', route: 'Coupons', tone: 'neutral', count: p.couponsEnding.count,
      title: `${p.couponsEnding.count === 1 ? 'Código por vencer o agotarse' : 'Códigos por vencer o agotarse'}`, sub: 'Vencen en 7 días o llevan el 80 % de sus usos' } : null,
    p.overFreeLimit?.count ? { key: 'overFreeLimit', route: 'Events', tone: 'neutral', count: p.overFreeLimit.count,
      title: `${p.overFreeLimit.count === 1 ? 'Evento pasó' : 'Eventos pasaron'} el tope gratis`, sub: 'Más de 30 invitados en el plan gratis' } : null,
  ]
  return out.filter((r): r is Row => r !== null)
})
const total = computed(() => rows.value.reduce((sum, r) => sum + r.count, 0))
const blockState = computed<BlockState>(() => (props.state === 'loading' || props.state === 'idle' ? 'loading' : props.state === 'error' ? 'error' : rows.value.length ? 'ready' : 'empty'))

const NAMES: Record<string, string> = { payments: 'Pagos', whatsapp: 'WhatsApp', mail: 'Correo', database: 'Base de datos', redis: 'Redis', storage: 'Archivos', queues: 'Colas' }
const DETAIL: Record<string, string> = { fake: 'simulado', test: 'pruebas', live: 'real', manual: 'manual', meta: 'Meta' }
const named = (i: { key: string; detail?: string }) => `${NAMES[i.key] ?? i.key}${i.detail && DETAIL[i.detail] ? ` (${DETAIL[i.detail]})` : ''}`

const line = computed(() => {
  if (props.healthState === 'loading' || props.healthState === 'idle') return { tone: 'unknown', text: 'Comprobando los servicios…', link: false }
  const h = props.health
  if (!h || props.healthState === 'error') return { tone: 'unknown', text: 'No pudimos comprobar los servicios', link: false }
  const of = (status: string) => h.items.filter(i => i.status === status).map(named).join(', ')
  if (h.status === 'error') return { tone: 'error', text: `Con error: ${of('error')}`, link: true }
  if (h.status === 'warning') return { tone: 'warning', text: `Con aviso: ${of('warning')}`, link: true }
  if (h.status === 'unknown') return { tone: 'unknown', text: 'El estado de los servicios no se pudo confirmar', link: true }
  return { tone: 'ok', text: 'Todos los servicios operativos', link: true }
})
</script>

<template>
  <dashboard-block title="Necesita atención" :state="blockState" empty-ok empty-icon="mdi-check-circle-outline" empty-title="Todo en orden" empty-text="No hay nada pendiente por revisar." @retry="$emit('retry')">
    <template #actions><span class="count">{{ plural(total, 'pendiente', 'pendientes') }}</span></template>

    <ul class="rows">
      <li v-for="r in rows" :key="r.key">
        <router-link :to="{ name: r.route }" class="row">
          <span class="badge" :class="`badge--${r.tone}`">{{ formatCount(r.count) }}</span>
          <span class="row__text"><span class="row__title">{{ r.title }}</span><span class="row__sub">{{ r.sub }}</span></span>
          <v-icon icon="mdi-chevron-right" size="20" class="row__go" aria-hidden="true" />
        </router-link>
      </li>
    </ul>

    <template v-if="canHealth" #foot>
      <component :is="line.link ? 'router-link' : 'div'" v-bind="line.link ? { to: { name: 'Health' } } : {}" class="status" data-test="health-line">
        <span class="dot" :class="`dot--${line.tone}`" aria-hidden="true" />{{ line.text }}
      </component>
    </template>
  </dashboard-block>
</template>

<style scoped>
.count { font-size: 0.75rem; font-weight: 700; color: var(--rose-700); background: var(--rose-100); border-radius: 10px; padding: 3px 9px; font-variant-numeric: tabular-nums; }
.rows { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.row { display: flex; align-items: center; gap: 12px; min-height: 56px; padding: 10px 12px; border-radius: 12px; background: var(--cream-100); color: var(--ink-900); text-decoration: none; transition: background-color 0.12s ease-out; }
.row:hover { background: var(--cream-200); }
.row:focus-visible { outline: 2px solid var(--rose-600); outline-offset: 2px; }
.row__text { display: flex; flex-direction: column; gap: 2px; min-width: 0; flex: 1 1 auto; }
.row__title { font-size: 0.875rem; font-weight: 600; line-height: 1.35; }
.row__sub { font-size: 0.75rem; color: var(--ink-500); line-height: 1.4; }
.row__go { flex: none; color: #8c807a; }
.badge { flex: none; display: inline-flex; align-items: center; justify-content: center; min-width: 36px; height: 36px; padding: 0 8px; box-sizing: border-box; border-radius: 10px; font-size: 0.9375rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.badge--strong { background: var(--rose-600); color: #fff; }
.badge--rose { background: var(--rose-100); color: var(--rose-700); }
.badge--gold { background: #f7e6c6; color: #7a4e12; }
.badge--neutral { background: var(--cream-200); color: var(--ink-700); }
.status { display: flex; align-items: center; gap: 8px; padding-top: 12px; border-top: 1px solid #f1eae2; font-size: 0.75rem; line-height: 1.4; color: var(--ink-500); text-decoration: none; }
a.status:hover { color: var(--ink-900); }
a.status:focus-visible { outline: 2px solid var(--rose-600); outline-offset: 2px; border-radius: 6px; }
.dot { width: 8px; height: 8px; border-radius: 50%; flex: none; }
.dot--ok { background: #2f7d4f; }
.dot--warning { background: #b7791f; }
.dot--error { background: #b3362e; }
.dot--unknown { background: #8c807a; }
</style>
