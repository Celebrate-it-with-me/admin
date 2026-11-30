<script setup lang="ts">
import { computed } from 'vue'
import type { DashboardData } from '@/types'
import { formatCount, formatPercent } from '@/utils/dashboardFormat'
import DashboardBlock, { type BlockState } from './DashboardBlock.vue'

const props = defineProps<{ funnel?: DashboardData['funnel']; days: number; state: BlockState }>()
defineEmits<{ retry: [] }>()

const LABELS: Record<string, string> = {
  signups: 'Se registraron',
  event: 'Crearon un evento',
  guests: 'Cargaron invitados',
  published: 'Publicaron',
  paid: 'Pagaron',
}

const funnel = computed(() => props.funnel ?? [])
const top = computed(() => funnel.value[0]?.count ?? 0)
const steps = computed(() =>
  funnel.value.map((step, i) => {
    const previous = i === 0 ? step.count : funnel.value[i - 1].count
    return {
      ...step,
      label: LABELS[step.key] ?? step.key,
      width: Math.min(100, Math.max(step.count > 0 ? 3 : 0, Math.round((step.count / Math.max(top.value, 1)) * 100))),
      /** Share of the step before (the first step has none). A step above the one before it (paid before publishing) has no share: it is not a drop. */
      rate: i > 0 && previous > 0 && step.count <= previous ? Math.round((step.count / previous) * 100) : null,
      lost: Math.max(0, previous - step.count),
      opacity: 1 - i * 0.1,
    }
  })
)

/** The step that loses the biggest share of the people who reached the one before. */
const biggestDrop = computed(() => {
  let worst: { from: string; to: string; rate: number; lost: number } | null = null
  steps.value.forEach((s, i) => {
    if (s.rate === null || s.rate >= 100) return
    if (!worst || s.rate < worst.rate) worst = { from: steps.value[i - 1].label, to: s.label, rate: s.rate, lost: s.lost }
  })
  return worst as { from: string; to: string; rate: number; lost: number } | null
})
const blockState = computed<BlockState>(() => (props.state === 'ready' && top.value === 0 ? 'empty' : props.state))
</script>

<template>
  <dashboard-block title="Embudo de activación" :subtitle="`Cuentas registradas en los últimos ${days} días y hasta dónde llegaron.`" :state="blockState" empty-icon="mdi-filter-variant" :empty-title="`Nadie se registró en los últimos ${days} días`" empty-text="Cuando entren cuentas nuevas verás cuántas crean un evento, cargan invitados, publican y pagan." @retry="$emit('retry')">
    <ol class="funnel">
      <li v-for="step in steps" :key="step.key" class="funnel__row">
        <div class="funnel__head">
          <span class="funnel__label">{{ step.label }}</span>
          <span class="funnel__count">{{ formatCount(step.count) }}</span>
          <span class="funnel__rate" :title="step.rate === null ? undefined : `${formatPercent(step.rate)} de quienes llegaron al paso anterior`">{{ step.rate === null ? '' : formatPercent(step.rate) }}</span>
        </div>
        <div class="funnel__track" role="presentation"><div class="funnel__bar" :style="{ width: step.width + '%', opacity: step.opacity }" /></div>
      </li>
    </ol>
    <p v-if="biggestDrop" class="drop">La mayor caída está entre <strong>{{ biggestDrop.from }}</strong> y <strong>{{ biggestDrop.to }}</strong> ({{ formatPercent(biggestDrop.rate) }} convierte).</p>
  </dashboard-block>
</template>

<style scoped>
.funnel { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 14px; }
.funnel__head { display: flex; align-items: baseline; gap: 8px; margin-bottom: 6px; font-size: 0.875rem; }
.funnel__label { font-weight: 500; min-width: 0; }
.funnel__count { margin-left: auto; font-weight: 700; font-variant-numeric: tabular-nums; }
.funnel__rate { width: 48px; text-align: right; font-size: 0.75rem; color: var(--ink-500); font-variant-numeric: tabular-nums; }
.funnel__track { height: 10px; border-radius: 5px; background: var(--cream-200); overflow: hidden; }
.funnel__bar { height: 100%; border-radius: 5px; background: var(--rose-600); transition: width 0.4s cubic-bezier(0.23, 1, 0.32, 1); }
.drop { margin: 0; font-size: 0.8125rem; line-height: 1.5; color: var(--ink-700); background: var(--cream-100); border-radius: 10px; padding: 10px 12px; }
@media (prefers-reduced-motion: reduce) { .funnel__bar { transition: none; } }
</style>
