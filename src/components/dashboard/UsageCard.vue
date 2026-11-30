<script setup lang="ts">
import { computed } from 'vue'
import type { DashboardUsage } from '@/types'
import { formatCount, formatPercent } from '@/utils/dashboardFormat'
import DashboardBlock, { type BlockState } from './DashboardBlock.vue'

const props = defineProps<{ usage?: DashboardUsage | null; state: BlockState }>()
defineEmits<{ retry: [] }>()

const rate = computed(() => Math.min(100, Math.max(0, Math.round(props.usage?.answerRate ?? 0))))
const idle = computed(() => !!props.usage && !props.usage.guests && !props.usage.liveEvents && !props.usage.upcoming)
const blockState = computed<BlockState>(() => (props.state === 'ready' && (!props.usage || idle.value) ? 'empty' : props.state))
</script>

<template>
  <dashboard-block title="Uso real" dark :state="blockState" empty-icon="mdi-account-multiple-outline" empty-title="Todavía no hay uso real" empty-text="Aquí verás cuántos invitados se cargaron y cuántos ya respondieron cuando haya eventos activos." @retry="$emit('retry')">
    <template v-if="usage">
      <div class="stat">
        <span class="stat__big">{{ formatCount(usage.guests) }}</span>
        <span class="stat__label">invitados cargados</span>
      </div>

      <div class="stat">
        <div class="stat__line"><span class="stat__big">{{ formatPercent(rate) }}</span><span class="stat__label">ya respondió</span></div>
        <div class="meter" role="progressbar" aria-label="Invitados que ya respondieron" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="rate"><div class="meter__fill" :style="{ width: rate + '%' }" /></div>
        <span class="stat__small">{{ formatCount(usage.answered) }} {{ usage.answered === 1 ? 'respuesta' : 'respuestas' }} · {{ formatCount(usage.attending) }} {{ usage.attending === 1 ? 'asiste' : 'asisten' }}</span>
      </div>

      <div class="pair">
        <div class="pair__item">
          <span class="stat__mid">{{ formatCount(usage.liveEvents) }}</span>
          <span class="stat__small">{{ usage.liveEvents === 1 ? 'publicado ahora' : 'publicados ahora' }}</span>
        </div>
        <div class="pair__item">
          <span class="stat__mid">{{ formatCount(usage.upcoming) }}</span>
          <span class="stat__small">en los próximos 30 días<template v-if="usage.upcomingDraft"> ({{ formatCount(usage.upcomingDraft) }} sin publicar)</template></span>
        </div>
      </div>
    </template>
  </dashboard-block>
</template>

<style scoped>
.stat { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.stat__line { display: flex; align-items: baseline; flex-wrap: wrap; gap: 2px 8px; }
.stat__big { font-family: var(--font-heading); font-size: 1.875rem; line-height: 1.1; font-variant-numeric: tabular-nums; overflow-wrap: anywhere; }
.stat__mid { font-family: var(--font-heading); font-size: 1.375rem; line-height: 1.1; font-variant-numeric: tabular-nums; }
.stat__label { font-size: 0.8125rem; color: #d6ccc4; }
.stat__small { font-size: 0.75rem; line-height: 1.4; color: #d6ccc4; font-variant-numeric: tabular-nums; }
.meter { height: 8px; border-radius: 4px; background: #4a403c; margin: 4px 0 2px; overflow: hidden; }
.meter__fill { height: 100%; border-radius: 4px; background: #e7a3b3; transition: width 0.4s cubic-bezier(0.23, 1, 0.32, 1); }
.pair { display: flex; gap: 16px; border-top: 1px solid #4a403c; padding-top: 14px; margin-top: auto; }
.pair__item { display: flex; flex-direction: column; gap: 2px; flex: 1 1 0; min-width: 0; }
@media (prefers-reduced-motion: reduce) { .meter__fill { transition: none; } }
</style>
