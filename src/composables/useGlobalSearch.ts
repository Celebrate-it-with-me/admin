import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { API } from '@/services/axios'
import type { SearchResults } from '@/types'

export const MIN_CHARS = 2
export const MAX_CHARS = 100
export const WAIT_MS = 250

export type SearchStatus = 'idle' | 'loading' | 'ready' | 'error' | 'limited'
export type SearchGroupKey = 'users' | 'events' | 'purchases'

export interface SearchOption<K extends SearchGroupKey = SearchGroupKey> { group: K; item: NonNullable<SearchResults[K]>[number]; index: number }

/**
 * The global search (`GET search?q=`): waits 250 ms after the last key, asks, and throws away any answer that is no longer
 * the latest question. `active` is the highlighted option (arrow keys), numbered across the groups in the order shown.
 */
export function useGlobalSearch(wait = WAIT_MS) {
  const q = ref('')
  const status = ref<SearchStatus>('idle')
  const results = ref<SearchResults>({})
  const active = ref(-1)
  let timer: ReturnType<typeof setTimeout> | undefined
  let latest = 0

  const term = computed(() => q.value.trim())
  const options = computed<SearchOption[]>(() => {
    const out: SearchOption[] = []
    for (const group of ['users', 'events', 'purchases'] as const) {
      for (const item of results.value[group] ?? []) out.push({ group, item, index: out.length } as SearchOption)
    }
    return out
  })

  async function run() {
    const request = ++latest
    status.value = 'loading'
    try {
      const res = await API.get('search', { params: { q: term.value } })
      if (request !== latest) return // she kept typing: this answer is for an older question
      results.value = res.data?.data ?? {}
      status.value = 'ready'
      active.value = options.value.length ? 0 : -1
    } catch (e) {
      if (request !== latest) return
      status.value = (e as { response?: { status?: number } })?.response?.status === 429 ? 'limited' : 'error'
      active.value = -1
    }
  }

  watch(q, () => {
    clearTimeout(timer)
    if (term.value.length < MIN_CHARS) {
      latest++ // whatever is in flight no longer matters
      status.value = 'idle'
      results.value = {}
      active.value = -1
      return
    }
    status.value = 'loading'
    timer = setTimeout(run, wait)
  })

  function move(step: 1 | -1) {
    const n = options.value.length
    if (!n) return
    active.value = (active.value + step + n) % n
  }

  /** Ask again right now (the "Reintentar" button). */
  const retry = () => { clearTimeout(timer); if (term.value.length >= MIN_CHARS) void run() }

  function reset() {
    clearTimeout(timer)
    latest++
    q.value = ''
    status.value = 'idle'
    results.value = {}
    active.value = -1
  }

  onBeforeUnmount(() => clearTimeout(timer))
  return { q, term, status, results, options, active, move, retry, reset }
}
