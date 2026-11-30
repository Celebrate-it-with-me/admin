<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useCurrentUserStore } from '@/store/currentUser'
import { usePendingStore } from '@/store/pending'
import { API } from '@/services/axios'
import type { DashboardBlockKey, DashboardData, UpcomingEvents } from '@/types'
import { canIncludeInternal } from '@/utils/internalAccounts'
import { formatClock } from '@/utils/dashboardFormat'
import type { BlockState } from '@/components/dashboard/DashboardBlock.vue'
import SegmentedControl from '@/components/dashboard/SegmentedControl.vue'
import KpiStrip from '@/components/dashboard/KpiStrip.vue'
import FunnelCard from '@/components/dashboard/FunnelCard.vue'
import AttentionCard from '@/components/dashboard/AttentionCard.vue'
import ActivityChart from '@/components/dashboard/ActivityChart.vue'
import MixCard from '@/components/dashboard/MixCard.vue'
import UpcomingWeeks from '@/components/dashboard/UpcomingWeeks.vue'
import UpcomingEventsTable from '@/components/dashboard/UpcomingEventsTable.vue'
import UsageCard from '@/components/dashboard/UsageCard.vue'

const currentUser = useCurrentUserStore()
const pending = usePendingStore()

const days = ref(30)
const includeInternal = ref(false)
const showInternal = canIncludeInternal()
const PERIODS = [{ value: 7, label: '7 días' }, { value: 30, label: '30 días' }, { value: 90, label: '90 días' }]
const params = () => ({ internal: showInternal && includeInternal.value ? 1 : 0 })

// The dashboard itself (one request, blocks that fail come back as `errors`).
const data = ref<DashboardData | null>(null)
const loading = ref(true)
const failed = ref(false)
let latest = 0

const load = async () => {
  const request = ++latest
  loading.value = true
  failed.value = false
  try {
    const res = await API.get('dashboard', { params: { days: days.value, ...params() } })
    if (request !== latest) return // a newer choice is already on its way
    data.value = res.data.data
  } catch {
    if (request === latest) failed.value = true
  } finally {
    if (request === latest) loading.value = false
  }
}

// The next seven days: its own request and its own permission.
const canEvents = computed(() => currentUser.can('admin.events.view'))
const upcoming = ref<UpcomingEvents | null>(null)
const upcomingState = ref<BlockState>('loading')
let latestUpcoming = 0

const loadUpcoming = async () => {
  if (!canEvents.value) return
  const request = ++latestUpcoming
  upcomingState.value = 'loading'
  try {
    const res = await API.get('dashboard/upcoming', { params: params() })
    if (request !== latestUpcoming) return
    upcoming.value = res.data.data
    upcomingState.value = 'ready'
  } catch {
    if (request === latestUpcoming) upcomingState.value = 'error'
  }
}

onMounted(() => { void load(); void loadUpcoming(); void pending.load() })
watch([days, includeInternal], load)
watch(includeInternal, loadUpcoming)

/** What a block shows: skeleton while there is nothing yet, error when the request or that block failed, else its content. */
const stateOf = (key: DashboardBlockKey): BlockState => {
  if (!data.value) return failed.value ? 'error' : 'loading'
  if (data.value[key] === null || data.value.errors?.[key]) return 'error'
  return 'ready'
}

const updated = computed(() => (data.value ? formatClock(data.value.generatedAt) : ''))
</script>

<template>
  <section class="dash">
    <header class="head">
      <div class="head__text">
        <h1 class="greeting">Hola{{ currentUser.user.name ? `, ${currentUser.user.name}` : '' }}</h1>
        <p class="lead">Así va Quinvite<span v-if="updated"> · actualizado a las {{ updated }}</span> · comparado con los {{ days }} días anteriores</p>
      </div>
      <div class="controls">
        <v-switch v-if="showInternal" v-model="includeInternal" color="primary" density="compact" hide-details label="Incluir cuentas internas" class="internal" />
        <segmented-control v-model="days" :options="PERIODS" label="Periodo" />
      </div>
    </header>

    <div class="stack" :class="{ 'is-loading': loading && data }">
      <kpi-strip :kpis="data?.kpis" :series="data?.series" :days="days" :state="stateOf('kpis')" @retry="load" />

      <div class="row row--a">
        <activity-chart :series="data?.series" :days="days" :state="stateOf('series')" @retry="load" />
        <attention-card :pending="pending.pending" :state="pending.status" :health="pending.health" :health-state="pending.healthStatus" :can-health="currentUser.can('admin.system.health')" @retry="pending.load(true)" />
      </div>

      <div class="row row--b" :class="{ 'row--solo': !canEvents }">
        <funnel-card :funnel="data?.funnel" :days="days" :state="stateOf('funnel')" @retry="load" />
        <upcoming-events-table v-if="canEvents" :upcoming="upcoming" :state="upcomingState" @retry="loadUpcoming" />
      </div>

      <div class="row row--c">
        <upcoming-weeks :weeks="data?.upcomingWeeks" :state="stateOf('upcomingWeeks')" @retry="load" />
        <mix-card :mix="data?.mix" :state="stateOf('mix')" @retry="load" />
        <usage-card :usage="data?.usage" :state="stateOf('usage')" @retry="load" />
      </div>
    </div>
  </section>
</template>

<style scoped>
.dash { container-type: inline-size; }
.head { display: flex; flex-wrap: wrap; align-items: flex-end; gap: 16px; margin-bottom: 20px; }
.head__text { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.greeting { margin: 0; font-size: 1.625rem; line-height: 1.2; font-weight: 500; overflow-wrap: anywhere; }
.lead { margin: 0; font-size: 0.875rem; line-height: 1.5; color: var(--ink-500); }
.controls { margin-left: auto; display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
.internal { flex: none; }
.internal :deep(.v-label) { font-size: 0.875rem; opacity: 1; color: var(--ink-700); margin-inline-start: 4px; }
/* A rail you can see (>= 3:1 against white) and a switch that starts at the edge of its column. */
.internal :deep(.v-selection-control) { min-height: 40px; }
.internal :deep(.v-switch__track) { opacity: 1; background: #8c807a; }
.internal :deep(.v-switch__thumb) { background: #fff; }
.internal :deep(.v-selection-control--dirty .v-switch__track) { background: var(--rose-600); }
.internal :deep(.v-selection-control__wrapper) { margin-inline-start: 0; }
.internal :deep(.v-input__control) { margin-inline-start: 0; }
.stack { display: flex; flex-direction: column; gap: 20px; transition: opacity 0.15s ease-out; }
.is-loading { opacity: 0.55; pointer-events: none; }
.row { display: grid; grid-template-columns: minmax(0, 1fr); gap: 20px; }
@container (min-width: 900px) {
  .greeting { font-size: 1.875rem; }
  .row--a { grid-template-columns: minmax(0, 2fr) minmax(0, 1fr); }
  .row--b { grid-template-columns: minmax(0, 5fr) minmax(0, 7fr); }
  .row--b.row--solo { grid-template-columns: minmax(0, 1fr); }
  .row--c { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}
@container (min-width: 600px) and (max-width: 899px) {
  .row--c { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .row--c > :last-child { grid-column: 1 / -1; }
}
</style>
