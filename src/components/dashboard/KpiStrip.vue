<script setup lang="ts">
import { computed } from 'vue'
import type { DashboardKpis, DashboardCharts, SeriesKey } from '@/types'
import { formatMoney } from '@/composables/useMoney'
import DashboardBlock, { type BlockState } from './DashboardBlock.vue'
import KpiCard from './KpiCard.vue'

const props = defineProps<{ kpis?: DashboardKpis | null; series?: DashboardCharts['series'] | null; days: number; state: BlockState }>()
defineEmits<{ retry: [] }>()

type Item = { key: keyof DashboardKpis & SeriesKey; label: string; format?: (n: number) => string; inverse?: boolean }
const ITEMS: Item[] = [
  { key: 'signups', label: 'Cuentas nuevas' },
  { key: 'eventsCreated', label: 'Eventos creados' },
  { key: 'published', label: 'Publicados' },
  { key: 'paid', label: 'Pagados' },
  { key: 'revenueCents', label: 'Ingresos', format: formatMoney },
  { key: 'refundedCents', label: 'Reembolsos', format: formatMoney, inverse: true },
]

// The API leaves the money out for roles that cannot see it: four columns instead of six.
const cards = computed(() => ITEMS.filter(i => props.kpis?.[i.key]).map(i => ({ ...i, metric: props.kpis![i.key]!, trend: props.series?.metrics[i.key]?.current })))
const columns = computed(() => (props.state === 'ready' ? cards.value.length : 6))
</script>

<template>
  <div class="strip" :class="`strip--${columns <= 4 ? 4 : 6}`">
    <dashboard-block title="Indicadores" bare :state="state === 'ready' && !cards.length ? 'empty' : state" empty-title="Sin indicadores" empty-text="Todavía no llegan datos de este periodo." @retry="$emit('retry')">
      <div class="cells" role="list">
        <kpi-card v-for="c in cards" :key="c.key" role="listitem" :label="c.label" :metric="c.metric" :format="c.format" :inverse="c.inverse" :days="days" :trend="c.trend" />
      </div>
    </dashboard-block>
  </div>
</template>

<style scoped>
.strip { container-type: inline-size; }
/* 1 px gaps over the border colour make the dividers, however the cells wrap. */
.cells { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1px; background: var(--line); }
.strip--4 .cells { grid-template-columns: repeat(2, minmax(0, 1fr)); }
@container (min-width: 520px) { .cells { grid-template-columns: repeat(3, minmax(0, 1fr)); } .strip--4 .cells { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
@container (min-width: 920px) { .cells { grid-template-columns: repeat(6, minmax(0, 1fr)); } }
</style>
