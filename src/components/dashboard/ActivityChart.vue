<script setup lang="ts">
import { computed, ref } from 'vue'
import type { DashboardCharts, SeriesKey } from '@/types'
import { niceScale, shortDate, compact } from '@/composables/useChartScale'
import { formatMoney } from '@/composables/useMoney'
import { useElementWidth } from '@/composables/useElementWidth'
import { formatCount } from '@/utils/dashboardFormat'
import DashboardBlock, { type BlockState } from './DashboardBlock.vue'

const props = defineProps<{ series?: DashboardCharts['series'] | null; days: number; state: BlockState }>()
defineEmits<{ retry: [] }>()

// `short` is the chip (they must fit in one row beside the title); `label` names the metric everywhere else.
const ALL_METRICS: { key: SeriesKey; label: string; short: string }[] = [
  { key: 'signups', label: 'Cuentas nuevas', short: 'Cuentas' },
  { key: 'eventsCreated', label: 'Eventos creados', short: 'Eventos' },
  { key: 'published', label: 'Publicados', short: 'Publicados' },
  { key: 'paid', label: 'Pagados', short: 'Pagados' },
  { key: 'revenueCents', label: 'Ingresos', short: 'Ingresos' },
]

// Only the metrics the API sent (support gets no revenue).
const METRICS = computed(() => ALL_METRICS.filter(m => props.series?.metrics[m.key]))
const metric = ref<SeriesKey>('signups')
const view = ref<'chart' | 'table'>('chart')
const hover = ref<number | null>(null)

const box = ref<HTMLElement | null>(null)
const width = useElementWidth(box, 640)
const HEIGHT = 260
const M = { top: 16, right: 56, bottom: 28, left: 44 }

const money = computed(() => metric.value === 'revenueCents')
const fmt = (n: number) => (money.value ? formatMoney(n) : formatCount(n))
const axisFmt = (n: number) => (money.value ? '$' + compact(n / 100) : compact(n))

const data = computed(() => props.series?.metrics[metric.value] ?? { current: [], previous: [] })
const dates = computed(() => props.series?.dates ?? [])
/** Nothing happened in any metric, in either period: no chart, a message instead. */
const quiet = computed(() => Object.values(props.series?.metrics ?? {}).every(m => !m || [...m.current, ...m.previous].every(v => !v)))
const blockState = computed<BlockState>(() => (props.state === 'ready' && (dates.value.length < 2 || quiet.value) ? 'empty' : props.state))
// Counts get whole-number ticks; money is scaled in whole dollars (the values are cents).
const scale = computed(() => {
  const max = Math.max(0, ...data.value.current, ...data.value.previous)
  const unit = money.value ? 100 : 1
  const s = niceScale(max / unit, 4, true)
  return { top: s.top * unit, values: s.values.map(v => v * unit) }
})
const inner = computed(() => ({ w: Math.max(80, width.value - M.left - M.right), h: HEIGHT - M.top - M.bottom }))

const x = (i: number) => M.left + (i / (dates.value.length - 1)) * inner.value.w
const y = (v: number) => M.top + inner.value.h - (v / scale.value.top) * inner.value.h
const line = (values: number[]) => values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
const area = computed(() => `${line(data.value.current)} L${x(dates.value.length - 1)},${y(0)} L${x(0)},${y(0)} Z`)

const xTicks = computed(() => {
  const n = dates.value.length
  const count = width.value < 480 ? 3 : 5
  return Array.from({ length: count }, (_, k) => Math.round((k / (count - 1)) * (n - 1)))
})

const total = computed(() => data.value.current.reduce((a, b) => a + b, 0))
const prevTotal = computed(() => data.value.previous.reduce((a, b) => a + b, 0))
const last = computed(() => data.value.current.length - 1)
const lastValue = computed(() => data.value.current[last.value] ?? 0)

function move(e: PointerEvent) {
  const svg = (e.currentTarget as SVGElement).getBoundingClientRect()
  const ratio = (e.clientX - svg.left - M.left) / inner.value.w
  hover.value = Math.min(dates.value.length - 1, Math.max(0, Math.round(ratio * (dates.value.length - 1))))
}
function key(e: KeyboardEvent) {
  const n = dates.value.length
  if (e.key === 'ArrowRight') hover.value = Math.min(n - 1, (hover.value ?? -1) + 1)
  else if (e.key === 'ArrowLeft') hover.value = Math.max(0, (hover.value ?? n) - 1)
  else if (e.key === 'Escape') hover.value = null
  else return
  e.preventDefault()
}

const tip = computed(() => {
  if (hover.value === null) return null
  const i = hover.value
  const left = x(i)
  return { i, left, flip: left > width.value * 0.6, cur: data.value.current[i], prev: data.value.previous[i], date: shortDate(dates.value[i]), prevDate: shortDate(prevDate(i)) }
})
function prevDate(i: number) {
  const [yy, mm, dd] = dates.value[i].split('-').map(Number)
  const d = new Date(yy, mm - 1, dd - props.days)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const label = computed(() => ALL_METRICS.find(m => m.key === metric.value)!.label)
const noun = computed(() => label.value.toLowerCase())
</script>

<template>
  <dashboard-block title="Actividad por día" :state="blockState" empty-icon="mdi-chart-line" :empty-title="`Todavía no hay actividad en estos ${days} días`" empty-text="Cuando entren cuentas, eventos o pagos, verás aquí cada día frente al periodo anterior." @retry="$emit('retry')">
    <template #actions>
      <div class="chips" role="group" aria-label="Métrica">
        <button v-for="m in METRICS" :key="m.key" type="button" class="chip" :class="{ 'chip--on': metric === m.key }" :aria-pressed="metric === m.key" :title="m.label" @click="metric = m.key">{{ m.short }}</button>
      </div>
    </template>

    <p class="headline"><span class="headline__num">{{ fmt(total) }}</span><span class="headline__text">{{ noun }} en {{ days }} días · {{ fmt(prevTotal) }} en los {{ days }} anteriores</span></p>

    <div v-show="view === 'chart'" ref="box" class="chart">
      <svg
        :width="width" :height="HEIGHT" :viewBox="`0 0 ${width} ${HEIGHT}`" role="img" tabindex="0"
        :aria-label="`${label} por día, últimos ${days} días frente a los ${days} anteriores. ${fmt(total)} en el periodo. Usa las flechas para recorrer los días.`"
        @pointermove="move" @pointerleave="hover = null" @keydown="key" @blur="hover = null"
      >
        <g class="grid">
          <g v-for="t in scale.values" :key="t">
            <line :x1="M.left" :x2="M.left + inner.w" :y1="y(t)" :y2="y(t)" />
            <text :x="M.left - 8" :y="y(t) + 4" text-anchor="end">{{ axisFmt(t) }}</text>
          </g>
        </g>
        <text v-for="i in xTicks" :key="i" class="xlabel" :x="x(i)" :y="HEIGHT - 8" :text-anchor="i === 0 ? 'start' : i === dates.length - 1 ? 'end' : 'middle'">{{ shortDate(dates[i]) }}</text>

        <path class="area" :d="area" />
        <path class="prev" :d="line(data.previous)" />
        <path class="cur" :d="line(data.current)" />

        <!-- End of the line: the latest value, labelled directly. -->
        <circle class="dot" :cx="x(last)" :cy="y(lastValue)" r="4" />
        <text class="endlabel" :x="x(last) + 10" :y="y(lastValue) + 4">{{ money ? axisFmt(lastValue) : lastValue }}</text>

        <g v-if="tip">
          <line class="cross" :x1="tip.left" :x2="tip.left" :y1="M.top" :y2="M.top + inner.h" />
          <circle class="dot" :cx="tip.left" :cy="y(tip.cur)" r="4" />
          <circle class="dot dot--prev" :cx="tip.left" :cy="y(tip.prev)" r="4" />
        </g>
      </svg>

      <div v-if="tip" class="tip" :class="{ 'tip--flip': tip.flip }" :style="{ left: tip.left + 'px' }" role="status">
        <p class="tip__date">{{ tip.date }}</p>
        <p class="tip__row"><span class="key key--cur" /><strong>{{ fmt(tip.cur) }}</strong></p>
        <p class="tip__row tip__row--prev"><span class="key key--prev" /><strong>{{ fmt(tip.prev) }}</strong> <span>{{ tip.prevDate }}</span></p>
      </div>
    </div>

    <v-table v-if="view === 'table'" density="compact" class="table" height="260" fixed-header>
      <thead><tr><th scope="col">Día</th><th scope="col" class="text-right">{{ label }}</th><th scope="col" class="text-right">Mismo día, periodo anterior</th></tr></thead>
      <tbody>
        <tr v-for="(d, i) in dates" :key="d"><td>{{ shortDate(d) }}</td><td class="text-right">{{ fmt(data.current[i]) }}</td><td class="text-right">{{ fmt(data.previous[i]) }}</td></tr>
      </tbody>
    </v-table>

    <div class="foot">
      <ul v-show="view === 'chart'" class="legend">
        <li><span class="key key--cur" /> Últimos {{ days }} días</li>
        <li><span class="key key--prev" /> {{ days }} días anteriores</li>
      </ul>
      <button type="button" class="link" @click="view = view === 'chart' ? 'table' : 'chart'">{{ view === 'chart' ? 'Ver tabla' : 'Ver gráfica' }}</button>
    </div>
  </dashboard-block>
</template>

<style scoped>
.chips { display: flex; flex-wrap: wrap; gap: 6px; }
.chip { min-height: 30px; padding: 0 11px; border: 1px solid #e4dad0; border-radius: 15px; background: #fff; color: var(--ink-700); font: inherit; font-size: 0.8125rem; cursor: pointer; transition: background-color 0.12s ease-out, border-color 0.12s ease-out; }
.chip:hover { border-color: var(--rose-600); }
.chip:focus-visible { outline: 2px solid var(--rose-600); outline-offset: 2px; }
.chip--on { background: var(--rose-100); border-color: var(--rose-600); color: var(--rose-700); font-weight: 600; }
@media (pointer: coarse) { .chip { min-height: 44px; padding: 0 16px; } }
.headline { display: flex; flex-wrap: wrap; align-items: baseline; gap: 2px 10px; margin: 0; }
.headline__num { font-family: var(--font-heading); font-size: 1.625rem; font-weight: 500; font-variant-numeric: tabular-nums; }
.headline__text { font-size: 0.8125rem; color: var(--ink-500); }
.chart { position: relative; width: 100%; }
svg { display: block; outline-offset: 2px; touch-action: pan-y; }
svg:focus-visible { outline: 2px solid var(--rose-600); border-radius: 8px; }
.grid line { stroke: #f1eae2; stroke-width: 1; }
.grid text, .xlabel { font-size: 12px; fill: var(--ink-500); font-family: var(--font-body); }
.cur { fill: none; stroke: var(--rose-600); stroke-width: 2.2; stroke-linejoin: round; stroke-linecap: round; }
.area { fill: var(--rose-600); opacity: 0.08; stroke: none; }
.prev { fill: none; stroke: #8c807a; stroke-width: 1.6; stroke-dasharray: 4 4; stroke-linejoin: round; }
.dot { fill: var(--rose-600); stroke: #fff; stroke-width: 2; }
.dot--prev { fill: #8c807a; }
.cross { stroke: #c2b8b1; stroke-width: 1; }
.endlabel { font-size: 12px; font-weight: 700; fill: var(--ink-900); font-family: var(--font-body); }
.tip { position: absolute; top: 8px; transform: translateX(12px); background: #fff; border: 1px solid var(--line); border-radius: 10px; padding: 8px 12px; box-shadow: 0 8px 24px -12px rgba(43,36,32,.3); pointer-events: none; min-width: 130px; z-index: 1; }
.tip--flip { transform: translateX(calc(-100% - 12px)); }
.tip p { margin: 0; }
.tip__date { font-size: 0.75rem; color: var(--ink-500); margin-bottom: 4px !important; }
.tip__row { display: flex; align-items: center; gap: 8px; font-size: 1rem; }
.tip__row--prev { font-size: 0.8125rem; color: var(--ink-500); margin-top: 2px !important; }
.tip__row--prev span:last-child { font-size: 0.75rem; }
.key { display: inline-block; width: 16px; height: 0; border-top: 2px solid; flex: none; }
.key--cur { border-color: var(--rose-600); }
.key--prev { border-color: #8c807a; border-top-style: dashed; }
.foot { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 18px; }
.legend { list-style: none; display: flex; flex-wrap: wrap; gap: 6px 18px; padding: 0; margin: 0; font-size: 0.8125rem; color: var(--ink-700); }
.legend li { display: inline-flex; align-items: center; gap: 8px; }
.link { margin-left: auto; min-height: 32px; padding: 0 4px; border: 0; background: none; color: var(--rose-700); font: inherit; font-size: 0.875rem; font-weight: 600; cursor: pointer; border-radius: 6px; }
.link:hover { text-decoration: underline; }
.link:focus-visible { outline: 2px solid var(--rose-600); outline-offset: 2px; }
@media (pointer: coarse) { .link { min-height: 44px; } }
.table { margin-top: 2px; }
</style>
