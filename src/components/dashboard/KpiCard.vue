<script setup lang="ts">
import { computed } from 'vue'
import type { MetricPair } from '@/types'
import { deltaOf, formatCount } from '@/utils/dashboardFormat'
import Sparkline from './Sparkline.vue'

const props = defineProps<{
  label: string
  metric: MetricPair
  /** Format the number (money); a plain count by default. */
  format?: (n: number) => string
  /** More is worse (refunds): the colour of the change flips. */
  inverse?: boolean
  days: number
  /** Daily values of the period, for the little line. */
  trend?: number[]
}>()

const show = (n: number) => (props.format ? props.format(n) : formatCount(n))
const value = computed(() => show(props.metric.value))
const delta = computed(() => deltaOf(props.metric, props.inverse))
/** Long numbers ($123,456.78) step down so they stay on one line in a narrow column. */
const size = computed(() => (value.value.length > 8 ? 'xs' : value.value.length > 5 ? 'sm' : 'md'))
const summary = computed(() => {
  const { value: now, previous } = props.metric
  if (!delta.value) return `Sin datos ni en este periodo ni en los ${props.days} días anteriores`
  if (!previous) return `Nuevo: no había datos en los ${props.days} días anteriores`
  if (now === previous) return `Igual que los ${props.days} días anteriores (${show(previous)})`
  return `${now > previous ? 'Subió' : 'Bajó'} ${show(Math.abs(now - previous))} frente a los ${props.days} días anteriores (${show(previous)})`
})
</script>

<template>
  <div class="kpi">
    <p class="kpi__label" :title="label">{{ label }}</p>
    <div class="kpi__row">
      <p class="kpi__value" :class="`kpi__value--${size}`">{{ value }}</p>
      <p v-if="delta" class="kpi__delta" :class="`kpi__delta--${delta.tone}`" :title="summary">
        <span aria-hidden="true">{{ delta.text }}</span>
      </p>
    </div>
    <span class="sr-only">{{ summary }}</span>
    <sparkline :values="trend ?? []" :muted="inverse" />
  </div>
</template>

<style scoped>
.kpi { display: flex; flex-direction: column; gap: 6px; padding: 18px 16px 16px; min-width: 0; background: #fff; }
.kpi__label { margin: 0; font-size: 0.8125rem; font-weight: 500; color: var(--ink-500); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.kpi__row { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 8px; min-width: 0; }
.kpi__value { margin: 0; font-family: var(--font-heading); font-weight: 500; line-height: 1.1; color: var(--ink-900); font-variant-numeric: tabular-nums; }
.kpi__value--md { font-size: 1.875rem; }
.kpi__value--sm { font-size: 1.5rem; }
.kpi__value--xs { font-size: 1.25rem; }
.kpi__delta { display: inline-flex; align-items: center; gap: 2px; margin: 0; font-size: 0.75rem; font-weight: 700; border-radius: 6px; padding: 2px 6px; font-variant-numeric: tabular-nums; white-space: nowrap; }
.kpi__delta--good { color: #22663f; background: #e3f1e8; }
.kpi__delta--bad { color: #8a2922; background: #fbedec; }
.kpi__delta--neutral { color: var(--ink-700); background: var(--cream-200); }
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
</style>
