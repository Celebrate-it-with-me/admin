<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import type { UpcomingEvents, UpcomingStatus } from '@/types'
import { formatCount, formatDay, formatDayTime } from '@/utils/dashboardFormat'
import DashboardBlock, { type BlockState } from './DashboardBlock.vue'

const props = defineProps<{ upcoming?: UpcomingEvents | null; state: BlockState }>()
defineEmits<{ retry: [] }>()

const router = useRouter()

const STATUS: Record<UpcomingStatus, { label: string; tone: string }> = {
  published: { label: 'Publicado', tone: 'ok' },
  draft: { label: 'Borrador', tone: 'gold' },
  payment_pending: { label: 'Sin pagar', tone: 'rose' },
}

const rows = computed(() => (props.upcoming?.items ?? []).map(e => ({
  ...e,
  day: formatDay(e.startDate, e.timezone),
  dayTime: formatDayTime(e.startDate, e.timezone),
  plan: e.plan?.name ?? '—',
  status: STATUS[e.status] ?? STATUS.draft,
  replies: `${formatCount(e.answered)} / ${formatCount(e.guests)}`,
})))
const more = computed(() => Math.max(0, (props.upcoming?.total ?? 0) - rows.value.length))
const blockState = computed<BlockState>(() => (props.state === 'ready' && !rows.value.length ? 'empty' : props.state))
const open = (id: number) => router.push({ name: 'EventDetail', params: { id } })
</script>

<template>
  <dashboard-block title="Próximos eventos" subtitle="Los próximos 7 días: aquí se concentra el soporte." :state="blockState" empty-icon="mdi-calendar-check-outline" empty-title="Sin eventos en los próximos 7 días" empty-text="Cuando haya fiestas esta semana, aparecerán aquí con su estado y sus respuestas." @retry="$emit('retry')">
    <template #actions><router-link :to="{ name: 'Events' }" class="all">Ver todos</router-link></template>

    <div class="scroll" role="region" aria-label="Próximos eventos, desplázate para ver todas las columnas" tabindex="0">
      <table class="table">
        <thead>
          <tr><th scope="col">Evento</th><th scope="col">Fecha</th><th scope="col">Plan</th><th scope="col" class="num">Respuestas</th><th scope="col">Estado</th></tr>
        </thead>
        <tbody>
          <tr v-for="e in rows" :key="e.id" class="row" @click="open(e.id)">
            <td class="name"><router-link :to="{ name: 'EventDetail', params: { id: e.id } }" :title="e.name" @click.stop>{{ e.name }}</router-link></td>
            <td class="nowrap" :title="e.dayTime">{{ e.day }}</td>
            <td>{{ e.plan }}</td>
            <td class="num" :title="`${e.answered} de ${e.guests} invitados respondieron`">{{ e.replies }}</td>
            <td><span class="tag" :class="`tag--${e.status.tone}`">{{ e.status.label }}</span></td>
          </tr>
        </tbody>
      </table>
    </div>
    <p v-if="more" class="more">Y {{ formatCount(more) }} {{ more === 1 ? 'evento más' : 'eventos más' }} esta semana. <router-link :to="{ name: 'Events' }">Ver todos</router-link></p>
  </dashboard-block>
</template>

<style scoped>
.all { font-size: 0.875rem; font-weight: 600; color: var(--rose-700); text-decoration: none; padding: 6px 2px; border-radius: 6px; }
.all:hover { text-decoration: underline; }
.all:focus-visible, .more a:focus-visible, .name a:focus-visible { outline: 2px solid var(--rose-600); outline-offset: 2px; }
.scroll { overflow-x: auto; border-radius: 8px; }
.scroll:focus-visible { outline: 2px solid var(--rose-600); outline-offset: 2px; }
.table { width: 100%; min-width: 480px; border-collapse: collapse; font-size: 0.875rem; }
th { text-align: left; font-size: 0.75rem; font-weight: 600; color: var(--ink-500); padding: 8px 8px; border-bottom: 1px solid #f1eae2; white-space: nowrap; }
td { padding: 11px 8px; border-bottom: 1px solid #f6f0ea; color: var(--ink-700); }
tbody tr:last-child td { border-bottom: 0; }
th:first-child, td:first-child { padding-left: 0; }
th:last-child, td:last-child { padding-right: 0; }
.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.nowrap { white-space: nowrap; font-variant-numeric: tabular-nums; }
.row { cursor: pointer; transition: background-color 0.12s ease-out; }
.row:hover { background: var(--cream-100); }
.name { font-weight: 600; max-width: 220px; }
.name a { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ink-900); text-decoration: none; border-radius: 4px; }
.name a:hover { color: var(--rose-700); text-decoration: underline; }
.tag { display: inline-block; font-size: 0.75rem; font-weight: 700; padding: 3px 8px; border-radius: 6px; white-space: nowrap; }
.tag--ok { color: #22663f; background: #e3f1e8; }
.tag--gold { color: #7a4e12; background: #f7e6c6; }
.tag--rose { color: var(--rose-700); background: var(--rose-100); }
.more { margin: 0; font-size: 0.8125rem; color: var(--ink-500); }
.more a { color: var(--rose-700); font-weight: 600; }
</style>
