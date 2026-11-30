import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { API } from '@/services/axios'
import { useCurrentUserStore } from '@/store/currentUser'
import type { HealthSummary, PendingData } from '@/types'

/** At most one request per this long, however many places ask (the menu asks on every page). */
export const REFRESH_MS = 2 * 60 * 1000

export type PendingStatus = 'idle' | 'loading' | 'ok' | 'error'

/**
 * What needs the team's attention (`GET pending`) and the state of the services (`GET health/summary`), shared by the menu
 * (badge on Soporte, dot on Salud del sistema) and the dashboard. A failure shows nothing and never interrupts anyone.
 */
export const usePendingStore = defineStore('pending', () => {
  const pending = ref<PendingData>({})
  const health = ref<HealthSummary | null>(null)
  const status = ref<PendingStatus>('idle')
  const healthStatus = ref<PendingStatus>('idle')
  let fetchedAt = 0
  let loadedOnce = false
  let healthOnce = false
  let request = 0
  let timer: ReturnType<typeof setInterval> | undefined

  const supportNew = computed(() => pending.value.supportNew?.count ?? 0)
  /** The sum shown as "N pendientes" on the dashboard. */
  const total = computed(() => Object.values(pending.value).reduce((sum, item) => sum + (item?.count ?? 0), 0))

  async function load(force = false) {
    const user = useCurrentUserStore()
    if (!user.isLoaded) return
    if (!force && fetchedAt && Date.now() - fetchedAt < REFRESH_MS) return
    fetchedAt = Date.now()
    const mine = ++request

    // Only the first round (or a retry after a failure) shows a loading state; later refreshes happen quietly.
    if (!loadedOnce) status.value = 'loading'
    const wantsHealth = user.can('admin.system.health')
    if (wantsHealth && !healthOnce) healthStatus.value = 'loading'

    const [p, h] = await Promise.allSettled([
      API.get('pending'),
      wantsHealth ? API.get('health/summary') : Promise.resolve(null),
    ])
    if (mine !== request) return // a newer round is already on its way

    if (p.status === 'fulfilled') { pending.value = p.value?.data?.data ?? {}; status.value = 'ok'; loadedOnce = true } else if (!loadedOnce) status.value = 'error'
    if (wantsHealth) {
      if (h.status === 'fulfilled' && h.value?.data?.data) { health.value = h.value.data.data; healthStatus.value = 'ok'; healthOnce = true } else if (!healthOnce) healthStatus.value = 'error'
    }
  }

  const onVisible = () => { if (document.visibilityState === 'visible') void load() }

  /** Fetch now and keep fresh: when the tab comes back and every 2 minutes (only while it is visible). */
  function start() {
    stop()
    void load()
    document.addEventListener('visibilitychange', onVisible)
    timer = setInterval(onVisible, REFRESH_MS)
  }

  function stop() {
    document.removeEventListener('visibilitychange', onVisible)
    if (timer) clearInterval(timer)
    timer = undefined
  }

  function reset() {
    stop()
    pending.value = {}
    health.value = null
    status.value = 'idle'
    healthStatus.value = 'idle'
    fetchedAt = 0
    loadedOnce = false
    healthOnce = false
  }

  return { pending, health, status, healthStatus, supportNew, total, load, start, stop, reset }
})
