<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useDisplay } from 'vuetify'
import { useCurrentUserStore } from '@/store/currentUser'
import { useGlobalSearch, MAX_CHARS, MIN_CHARS, type SearchGroupKey, type SearchOption } from '@/composables/useGlobalSearch'
import { formatMoney } from '@/composables/useMoney'
import { formatDay } from '@/utils/dashboardFormat'
import type { SearchResults } from '@/types'

const router = useRouter()
const user = useCurrentUserStore()
const { xs } = useDisplay()

const open = ref(false)
const trigger = ref<HTMLElement | { $el: HTMLElement } | null>(null)
const focusTrigger = () => { const t = trigger.value; ((t && '$el' in t ? t.$el : t) as HTMLElement | null)?.focus() }
const field = ref<HTMLInputElement | null>(null)
const { q, term, status, options, active, move, retry, reset } = useGlobalSearch()
const uid = useId()
const listId = `${uid}-list`
const optionId = (i: number) => `${uid}-opt-${i}`

/** Only people who can open at least one kind of result get the search (the API drops the groups they cannot see). */
const allowed = computed(() => ['admin.users.view', 'admin.events.view', 'admin.purchases.manage'].some(p => user.can(p)))
const mac = typeof navigator !== 'undefined' && /mac|iphone|ipad/i.test(navigator.platform ?? '')

const GROUPS: { key: SearchGroupKey; title: string }[] = [
  { key: 'users', title: 'Cuentas' },
  { key: 'events', title: 'Eventos' },
  { key: 'purchases', title: 'Pagos' },
]
const grouped = computed(() => GROUPS.map(g => ({ ...g, options: options.value.filter(o => o.group === g.key) })).filter(g => g.options.length))

const STATUS: Record<string, string> = {
  draft: 'Borrador', published: 'Publicado', archived: 'Archivado',
  paid: 'Pagado', pending: 'Pendiente', failed: 'Fallido', refunded: 'Reembolsado', expired: 'Vencido', superseded: 'Reemplazado', needs_review: 'Por revisar',
}

interface Line { title: string; sub: string; tag?: string; internal: boolean }
const lineOf = (o: SearchOption): Line => {
  if (o.group === 'users') {
    const u = o.item as NonNullable<SearchResults['users']>[number]
    return { title: u.name || u.email, sub: u.name ? u.email : '', internal: !!u.internal }
  }
  if (o.group === 'events') {
    const e = o.item as NonNullable<SearchResults['events']>[number]
    return { title: e.name, sub: [e.owner, e.startDate ? formatDay(e.startDate) : ''].filter(Boolean).join(' · '), tag: STATUS[e.status] ?? e.status, internal: !!e.internal }
  }
  const p = o.item as NonNullable<SearchResults['purchases']>[number]
  return { title: `${formatMoney(p.amountCents, p.currency)} · ${p.event}`, sub: p.buyer ?? '', tag: STATUS[p.status] ?? p.status, internal: !!p.internal }
}

const target = (o: SearchOption) => {
  if (o.group === 'users') return { name: 'UserDetail', params: { id: (o.item as { id: number }).id } }
  if (o.group === 'events') return { name: 'EventDetail', params: { id: (o.item as { id: number }).id } }
  return { name: 'EventDetail', params: { id: (o.item as { eventId: number }).eventId } }
}

function go(o: SearchOption | undefined) {
  if (!o) return
  open.value = false
  void router.push(target(o))
}

function onKey(e: KeyboardEvent) {
  if (e.key === 'ArrowDown') { e.preventDefault(); move(1) }
  else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1) }
  else if (e.key === 'Enter') { e.preventDefault(); go(options.value[active.value]) }
}

// ⌘K / Ctrl+K opens it from anywhere (it also closes it when it is open).
function onGlobalKey(e: KeyboardEvent) {
  if (!allowed.value || !(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'k') return
  e.preventDefault()
  open.value = !open.value
}
onMounted(() => window.addEventListener('keydown', onGlobalKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onGlobalKey))

watch(open, async isOpen => {
  if (isOpen) { await nextTick(); field.value?.focus() } else { reset(); await nextTick(); focusTrigger() }
})
watch(active, async i => { if (i >= 0) { await nextTick(); document.getElementById(optionId(i))?.scrollIntoView?.({ block: 'nearest' }) } })

const announce = computed(() => {
  if (status.value === 'ready') return options.value.length ? `${options.value.length} resultados` : 'Sin resultados'
  if (status.value === 'loading') return 'Buscando…'
  return ''
})
</script>

<template>
  <template v-if="allowed">
    <button v-if="!xs" ref="trigger" type="button" class="trigger" aria-haspopup="dialog" @click="open = true">
      <v-icon icon="mdi-magnify" size="18" aria-hidden="true" />
      <span class="trigger__text">Buscar cuenta, evento o pago…</span>
      <kbd class="kbd">{{ mac ? '⌘K' : 'Ctrl K' }}</kbd>
    </button>
    <v-btn v-else ref="trigger" icon="mdi-magnify" variant="text" aria-label="Buscar" aria-haspopup="dialog" @click="open = true" />

    <v-dialog v-model="open" :fullscreen="xs" max-width="600" class="search-overlay" aria-label="Buscar">
      <div class="panel">
        <div class="bar">
          <v-icon icon="mdi-magnify" size="20" aria-hidden="true" />
          <input
            ref="field" v-model="q" class="bar__input" type="search" role="combobox" autocomplete="off" spellcheck="false" :maxlength="MAX_CHARS"
            placeholder="Buscar cuenta, evento o pago…" aria-label="Buscar cuenta, evento o pago"
            aria-autocomplete="list" :aria-expanded="options.length > 0" :aria-controls="listId" :aria-activedescendant="active >= 0 ? optionId(active) : undefined"
            @keydown="onKey"
          >
          <kbd class="kbd">Esc</kbd>
          <v-btn v-if="xs" icon="mdi-close" variant="text" size="small" aria-label="Cerrar la búsqueda" @click="open = false" />
        </div>

        <p class="sr-only" role="status" aria-live="polite">{{ announce }}</p>

        <div class="body">
          <p v-if="status === 'idle'" class="hint">{{ term.length === 0 ? 'Escribe un nombre, un correo o el nombre de un evento.' : `Escribe al menos ${MIN_CHARS} letras.` }}</p>

          <div v-else-if="status === 'loading' && !options.length" class="loading" aria-hidden="true"><span class="bone" /><span class="bone bone--short" /><span class="bone" /></div>

          <div v-else-if="status === 'error' || status === 'limited'" class="msg" role="alert">
            <p class="msg__title">{{ status === 'limited' ? 'Demasiadas búsquedas seguidas' : 'No pudimos buscar' }}</p>
            <p class="msg__text">{{ status === 'limited' ? 'Espera un momento y vuelve a intentarlo.' : 'Puede ser un fallo pasajero.' }}</p>
            <v-btn variant="tonal" size="small" class="retry" @click="retry">Reintentar</v-btn>
          </div>

          <p v-else-if="status === 'ready' && !options.length" class="hint">Sin resultados para «{{ term }}».</p>

          <div v-else :id="listId" role="listbox" aria-label="Resultados" class="list" :class="{ 'list--stale': status === 'loading' }">
            <div v-for="g in grouped" :key="g.key" role="group" :aria-labelledby="`${uid}-${g.key}`">
              <p :id="`${uid}-${g.key}`" class="group">{{ g.title }}</p>
              <div
                v-for="o in g.options" :id="optionId(o.index)" :key="o.index" role="option" class="opt" :class="{ 'opt--on': o.index === active }"
                :aria-selected="o.index === active" @click="go(o)" @mousemove="active = o.index"
              >
                <span class="opt__text"><span class="opt__title">{{ lineOf(o).title }}</span><span v-if="lineOf(o).sub" class="opt__sub">{{ lineOf(o).sub }}</span></span>
                <span v-if="lineOf(o).internal" class="chip chip--internal">Interna</span>
                <span v-if="lineOf(o).tag" class="chip">{{ lineOf(o).tag }}</span>
              </div>
            </div>
          </div>
        </div>

        <p class="foot" aria-hidden="true"><kbd class="kbd">↑</kbd><kbd class="kbd">↓</kbd> para moverte · <kbd class="kbd">Enter</kbd> para abrir</p>
      </div>
    </v-dialog>
  </template>
</template>

<style>
/* Unscoped: the dialog lives in the overlay container, outside this component. */
.search-overlay.v-overlay--active { align-items: flex-start; }
.search-overlay > .v-overlay__content { margin-top: 10vh; }
.search-overlay.v-dialog--fullscreen > .v-overlay__content { margin-top: 0; }
</style>

<style scoped>
.trigger { display: flex; align-items: center; gap: 8px; width: 340px; max-width: 100%; height: 40px; box-sizing: border-box; padding: 0 10px 0 12px; border: 1px solid #e4dad0; border-radius: 10px; background: var(--cream-100); color: var(--ink-500); font: inherit; font-size: 0.875rem; cursor: pointer; transition: border-color 0.12s ease-out, background-color 0.12s ease-out; }
.trigger:hover { border-color: #cfc3b8; background: #fff; }
.trigger:focus-visible { outline: 2px solid var(--rose-600); outline-offset: 2px; }
.trigger__text { flex: 1; text-align: left; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.kbd { font-family: inherit; font-size: 0.75rem; line-height: 1.4; border: 1px solid #e4dad0; border-radius: 5px; padding: 1px 5px; color: var(--ink-500); background: #fff; }
.panel { display: flex; flex-direction: column; background: #fff; border-radius: 16px; overflow: hidden; max-height: min(640px, 80vh); }
.v-dialog--fullscreen .panel { max-height: none; height: 100%; border-radius: 0; }
.bar { display: flex; align-items: center; gap: 10px; padding: 12px 16px; border-bottom: 1px solid var(--line); }
.bar__input { flex: 1; min-width: 0; height: 40px; border: 0; background: transparent; outline: none; font: inherit; font-size: 1rem; color: var(--ink-900); }
.bar__input::placeholder { color: var(--ink-500); }
.bar:focus-within { box-shadow: inset 0 -2px 0 var(--rose-600); }
.body { overflow-y: auto; padding: 8px; min-height: 120px; flex: 1 1 auto; }
.hint { margin: 0; padding: 28px 12px; text-align: center; font-size: 0.875rem; color: var(--ink-500); }
.loading { display: flex; flex-direction: column; gap: 12px; padding: 16px 12px; }
.bone { display: block; height: 14px; width: 80%; border-radius: 7px; background: var(--cream-200); animation: pulse 1.4s ease-out infinite alternate; }
.bone--short { width: 50%; }
@keyframes pulse { from { opacity: 1; } to { opacity: 0.45; } }
@media (prefers-reduced-motion: reduce) { .bone { animation: none; } }
.msg { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 24px 12px; text-align: center; }
.msg__title { margin: 0; font-weight: 600; font-size: 0.9375rem; }
.retry { color: var(--rose-700); }
.msg__text { margin: 0 0 8px; font-size: 0.8125rem; color: var(--ink-500); }
.list--stale { opacity: 0.6; }
.group { margin: 0; padding: 10px 12px 4px; font-size: 0.75rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--ink-500); }
.opt { display: flex; align-items: center; gap: 8px; min-height: 48px; padding: 8px 12px; border-radius: 10px; cursor: pointer; }
.opt--on { background: var(--rose-50); box-shadow: inset 3px 0 0 var(--rose-600); }
.opt__text { display: flex; flex-direction: column; min-width: 0; flex: 1; }
.opt__title { font-size: 0.9375rem; font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.opt__sub { font-size: 0.8125rem; color: var(--ink-500); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.chip { flex: none; font-size: 0.6875rem; font-weight: 700; padding: 2px 7px; border-radius: 6px; background: var(--cream-200); color: var(--ink-700); }
.chip--internal { background: #f7e6c6; color: #7a4e12; }
.foot { margin: 0; padding: 8px 16px; border-top: 1px solid var(--line); font-size: 0.75rem; color: var(--ink-500); display: flex; align-items: center; gap: 4px; }
.sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; border: 0; }
</style>
