<script setup lang="ts">
import { computed, ref } from 'vue'
import type { DashboardCharts } from '@/types'
import { formatCount, formatPercent } from '@/utils/dashboardFormat'
import DashboardBlock, { type BlockState } from './DashboardBlock.vue'
import SegmentedControl from './SegmentedControl.vue'

const props = defineProps<{ mix?: DashboardCharts['mix'] | null; state: BlockState }>()
defineEmits<{ retry: [] }>()

type Grouping = 'type' | 'plan' | 'stage'

const NAMES: Record<string, string> = {
  quinceanera: 'Quinceañera', wedding: 'Boda', other: 'Otros',
  basic: 'Gratis', free: 'Gratis', premium: 'Completo', complete: 'Completo',
  draft: 'Borrador', save_the_date: 'Save the date', invitation: 'Invitación', archived: 'Archivado',
}
// Known keys keep their colour; any other gets one from the spare list.
const COLORS: Record<string, string> = {
  draft: '#bfb3a9', save_the_date: '#b8892f', invitation: '#b04a62', archived: '#6f6460',
  quinceanera: '#b04a62', wedding: '#b8892f', other: '#6f6460',
  basic: '#bfb3a9', free: '#bfb3a9', premium: '#b04a62', complete: '#b04a62',
}
const SPARE = ['#3c6e9e', '#3e7d5a', '#8e3b6e', '#2f6f73']

const OPTIONS: { value: Grouping; label: string }[] = [{ value: 'type', label: 'Tipo' }, { value: 'plan', label: 'Plan' }, { value: 'stage', label: 'Etapa' }]
const TITLES: Record<Grouping, string> = { type: 'tipo', plan: 'plan', stage: 'etapa' }
const grouping = ref<Grouping>('stage')

// Only the quinceañera and the wedding are on sale; any other type is hidden in the product, so it is one "Otros" row here.
const types = computed(() => {
  const all = props.mix?.type ?? []
  const main = all.filter(r => r.key === 'quinceanera' || r.key === 'wedding')
  const other = all.filter(r => r.key !== 'quinceanera' && r.key !== 'wedding').reduce((a, r) => a + r.count, 0)
  return other > 0 ? [...main, { key: 'other', count: other }] : main
})

const rows = computed(() => {
  const source = grouping.value === 'type' ? types.value : (props.mix?.[grouping.value] ?? [])
  const total = source.reduce((a, r) => a + r.count, 0)
  let spare = 0
  return {
    total,
    items: source.map(r => ({
      ...r,
      name: NAMES[r.key] ?? r.key.replace(/_/g, ' '),
      color: COLORS[r.key] ?? SPARE[spare++ % SPARE.length],
      share: total ? Math.round((r.count / total) * 100) : 0,
    })),
  }
})
const everything = computed(() => (['type', 'plan', 'stage'] as const).reduce((a, g) => a + (g === 'type' ? types.value : (props.mix?.[g] ?? [])).reduce((s, r) => s + r.count, 0), 0))
const blockState = computed<BlockState>(() => (props.state === 'ready' && everything.value === 0 ? 'empty' : props.state))
</script>

<template>
  <dashboard-block :title="`Eventos por ${TITLES[grouping]}`" :state="blockState" empty-icon="mdi-calendar-heart" empty-title="Todavía no hay eventos" empty-text="Cuando se creen eventos verás cómo se reparten por tipo, plan y etapa." @retry="$emit('retry')">
    <template #actions><segmented-control v-model="grouping" :options="OPTIONS" label="Agrupar por" size="sm" /></template>

    <p v-if="!rows.total" class="none">No hay eventos para agrupar por {{ TITLES[grouping] }}.</p>
    <template v-else>
      <div class="bar" role="img" :aria-label="`Reparto por ${TITLES[grouping]}: ${rows.items.map(r => `${r.name} ${r.count}`).join(', ')}`">
        <span v-for="r in rows.items" v-show="r.count" :key="r.key" class="bar__seg" :style="{ flex: r.count, background: r.color }" />
      </div>
      <ul class="legend">
        <li v-for="r in rows.items" :key="r.key" class="legend__row">
          <span class="legend__sw" :style="{ background: r.color }" />
          <span class="legend__name">{{ r.name }}</span>
          <span class="legend__n">{{ formatCount(r.count) }}</span>
          <span class="legend__pct">{{ formatPercent(r.share) }}</span>
        </li>
      </ul>
    </template>
  </dashboard-block>
</template>

<style scoped>
.bar { display: flex; gap: 2px; height: 14px; border-radius: 7px; overflow: hidden; }
.bar__seg { min-width: 3px; }
.legend { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 9px; }
.legend__row { display: flex; align-items: center; gap: 8px; font-size: 0.875rem; min-width: 0; }
.legend__sw { width: 10px; height: 10px; border-radius: 3px; flex: none; }
.legend__name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.legend__n { margin-left: auto; font-weight: 700; font-variant-numeric: tabular-nums; }
.legend__pct { width: 44px; text-align: right; font-size: 0.75rem; color: var(--ink-500); font-variant-numeric: tabular-nums; }
.none { margin: 0; font-size: 0.875rem; color: var(--ink-500); }
</style>
